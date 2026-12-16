import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Flow, FlowState, Item } from '../flow'
import type { Hub } from '../hub'
import { createLocalPreferences } from '../domain/preferences'
import { mountApp } from './app'
import type { AppEnv } from './app'

function item(id: string, status: Item['status'], extra: Partial<Item> = {}, type = 'track-change'): Item {
  return {
    suggestion: { id: id, context: 'c', anchor: 'ancla ' + id, justification: 'por qué ' + id, category: 'Estilo', severity: 'high', type: type as Item['suggestion']['type'], suggestedText: 'nuevo ' + id },
    status: status,
    tag: 'stylistic:track-change:' + id,
    ...extra
  }
}

interface Harness {
  root: HTMLElement
  push(state: FlowState): void
  calls: string[]
  store: { [key: string]: string }
  restored: { value: boolean }
  settle(): Promise<void>
}

function mount(options: { restored?: boolean; resolveFails?: boolean } = {}): Harness {
  const root = document.createElement('div')
  document.body.appendChild(root)
  const calls: string[] = []
  const store: { [key: string]: string } = {}
  let push: (state: FlowState) => void = function () {}
  const restored = { value: !!options.restored }
  const flow: Flow = {
    analyze: function (genre) { calls.push('analyze ' + genre); return Promise.resolve() },
    restore: function () { return Promise.resolve(restored.value) },
    clearLedger: function () { calls.push('clear'); push({ phase: 'idle', items: [] }); return Promise.resolve() },
    discardFailed: function (ids) { calls.push('discard ' + ids.join(',')); return function () { calls.push('undo') } },
    retryQuery: function () { calls.push('retry'); return Promise.resolve() },
    cancel: function () { calls.push('cancel'); return Promise.resolve() },
    resolve: function (id, action, comment) {
      calls.push('resolve ' + id + ' ' + action + (comment ? ' ' + comment : ''))
      return options.resolveFails ? Promise.reject(new Error('Word dijo no')) : Promise.resolve()
    },
    reveal: function (id) { calls.push('reveal ' + id); return Promise.resolve() }
  }
  const hub = {
    preferences: function () { return Promise.resolve({ correctionInstructions: 'vigila', correctionInstructionsMaxLength: 4000 }) },
    savePreferences: function (text: string | null) { calls.push('save ' + text); return Promise.resolve({ correctionInstructions: text, correctionInstructionsMaxLength: 4000 }) }
  } as unknown as Hub
  const env: AppEnv = {
    createFlow: function (onState) { push = onState; return flow },
    hub: function () { return hub },
    prefs: createLocalPreferences({ get: function (k) { return store[k] }, set: function (k, v) { store[k] = v } }),
    documentTitle: function () { return 'Mi novela.docx' },
    watchSelection: function (cb) { cb('') }
  }
  mountApp(root, env)
  return {
    root: root,
    push: function (state) { push(state) },
    calls: calls,
    store: store,
    restored: restored,
    settle: function () { return new Promise<void>(function (r) { setTimeout(r, 0) }) }
  }
}

function text(root: HTMLElement, selector: string): string[] {
  const out: string[] = []
  const nodes = root.querySelectorAll(selector)
  for (let i = 0; i < nodes.length; i++) out.push((nodes[i] as HTMLElement).textContent || '')
  return out
}

function click(root: HTMLElement, selector: string, index = 0): void {
  ;(root.querySelectorAll(selector)[index] as HTMLElement).click()
}

beforeEach(function () {
  ;(window as unknown as { requestAnimationFrame: unknown }).requestAnimationFrame = function () { return 0 }
})

afterEach(function () {
  document.body.innerHTML = ''
})

describe('the task pane', () => {
  it('shows the restoring skeleton, then the idle hero', () => {
    const h = mount()
    expect(h.root.textContent).toContain('Cargando la revisión guardada en el documento')
    return h.settle().then(function () {
      expect(text(h.root, '.hero-title')).toEqual(['Listo para revisar tu texto'])
      expect(h.root.textContent).toContain('Analiza el documento completo o selecciona un fragmento para empezar.')
    })
  })

  it('analyses with the profile saved in the preferences', () => {
    const h = mount()
    h.store['stylistic.preferences.analysis-profile.v1'] = 'ensayo-academico'
    return h.settle().then(function () {
      click(h.root, '.hero .btn-primary')
      return h.settle()
    }).then(function () {
      expect(h.calls).toContain('analyze ensayo-academico')
    })
  })

  it('draws the results in sections with chips, in the order active, reviewed, not applied', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({
        phase: 'done',
        items: [item('f', 'failed', { reason: 'not-found' }), item('a', 'accepted'), item('m', 'marked')],
        fresh: true
      })
      expect(text(h.root, '.section-title')).toEqual(['Por revisar1', 'Revisadas1', 'No aplicadas1'])
      expect(text(h.root, '.chip-label')).toEqual(['Todas', 'Alta', 'Aceptadas', 'No aplicadas'])
      expect(text(h.root, '.strip-title')).toEqual(['2 cambios marcados en tu documento'])
      expect(text(h.root, '.statusbar')).toEqual(['2 aplicada(s), 1 no encontrada(s).'])
      expect(text(h.root, '.failure-label')).toEqual(['No encontrado: "ancla f"'])
      expect(text(h.root, '.diff-original')).toEqual(['ancla m', 'ancla a'])
    })
  })

  it('filters by chip and says so when a filter is empty after a change', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({ phase: 'done', items: [item('m', 'marked'), item('a', 'accepted')] })
      click(h.root, '.chip', 2)
      expect(text(h.root, '.section-title')).toEqual(['Revisadas1'])
      expect(h.root.querySelectorAll('.chip-active').length).toBe(1)
      expect((h.root.querySelectorAll('.chip')[2] as HTMLElement).getAttribute('aria-pressed')).toBe('true')
    })
  })

  it('accepts a card: it moves at once to the reviewed section confirming, and Word is asked in order', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({ phase: 'done', items: [item('m1', 'marked'), item('m2', 'marked')] })
      click(h.root, '[data-suggestion-id="m1"] .btn-primary')
      expect(text(h.root, '.card-confirming')).toEqual(['Confirmando en Word…'])
      expect(text(h.root, '.section-title')).toEqual(['Por revisar1', 'Revisadas1'])
      click(h.root, '[data-suggestion-id="m2"] .btn:not(.btn-primary)')
      return h.settle()
    }).then(function () {
      expect(h.calls).toEqual(['resolve m1 accept', 'resolve m2 reject'])
      expect(h.root.querySelectorAll('.card-confirming').length).toBe(0)
    })
  })

  it('sends the trimmed feedback comment with the decision and never keeps it', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({ phase: 'done', items: [item('m', 'marked')] })
      click(h.root, '[data-suggestion-id="m"] .btn-icon')
      const box = h.root.querySelector('.feedback-box') as HTMLTextAreaElement
      box.value = '  demasiado seco  '
      box.dispatchEvent(new Event('input'))
      click(h.root, '[data-suggestion-id="m"] .btn-primary')
      return h.settle()
    }).then(function () {
      expect(h.calls).toEqual(['resolve m accept demasiado seco'])
      expect(h.root.querySelector('.feedback-box')).toBeNull()
    })
  })

  it('puts a card back with a note when Word does not confirm', () => {
    const h = mount({ resolveFails: true })
    return h.settle().then(function () {
      h.push({ phase: 'done', items: [item('m', 'marked')] })
      click(h.root, '[data-suggestion-id="m"] .btn-primary')
      return h.settle()
    }).then(function () {
      expect(text(h.root, '.card-note')).toEqual(['(no se pudo resolver; reintentá)'])
      expect(text(h.root, '.section-title')).toEqual(['Por revisar1'])
      expect(text(h.root, '.statusbar')).toEqual(['Word dijo no'])
    })
  })

  it('names the comment-only buttons Entendido and Ignorar, with the comment badge', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({ phase: 'done', items: [item('c', 'marked', {}, 'comment-only')] })
      expect(text(h.root, '.card-actions .btn-label')).toEqual(['Entendido', 'Ignorar'])
      expect(text(h.root, '.badge-comment')).toEqual(['comentario'])
      expect(h.root.querySelector('.diff-original')).toBeNull()
    })
  })

  it('discards failed cards with an undoable toast', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({ phase: 'done', items: [item('f1', 'failed', { reason: 'ambiguous' }), item('f2', 'failed', { reason: 'not-found' })] })
      click(h.root, '.section-head .btn')
      expect(h.calls).toEqual(['discard f1,f2'])
      expect(text(h.root, '.toast')).toEqual(['2 sugerencias descartadasDeshacer'])
      click(h.root, '.toast .btn')
      expect(h.calls).toEqual(['discard f1,f2', 'undo'])
      expect(h.root.querySelector('.toast')).toBeNull()
    })
  })

  it('offers to close a finished review, after a confirmation, and says so on the hero', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({ phase: 'done', items: [item('a', 'accepted')] })
      expect(text(h.root, '.footer-finished')).toEqual(['Revisión terminada'])
      click(h.root, '.footer .btn-small')
      expect(text(h.root, '.dialog-title')).toEqual(['¿Cerrar la revisión?'])
      click(h.root, '.dialog .btn-primary')
      return h.settle()
    }).then(function () {
      expect(h.calls).toEqual(['clear'])
      expect(h.root.querySelector('.dialog')).toBeNull()
      expect(text(h.root, '.hero-note')).toEqual(['Revisión cerrada.'])
    })
  })

  it('shows the waiting view with the journey and a cancel confirmation', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({ phase: 'analyzing', items: [], progress: { pass: 'correction', section: 'writing' } })
      expect(text(h.root, '.wait-headline')).toEqual(['Corrigiendo tu estilo'])
      expect(text(h.root, '.wait-doc')).toEqual(['Mi novela.docx'])
      expect(h.root.querySelectorAll('.journey-node').length).toBe(6)
      click(h.root, '.cancel-row .btn')
      expect(text(h.root, '.cancel-row .btn-label')).toEqual(['Seguir esperando', 'Sí, cancelar'])
      expect(text(h.root, '.cancel-hint')).toEqual(['Se pierde lo que ya llevamos corregido.'])
      click(h.root, '.cancel-row .btn-primary')
      return h.settle()
    }).then(function () {
      expect(h.calls).toEqual(['cancel'])
    })
  })

  it('shows the error hero with the retry that fits', () => {
    const h = mount()
    return h.settle().then(function () {
      h.push({ phase: 'error', message: 'La consulta falló', retry: 'query', items: [] })
      expect(text(h.root, '.hero-title')).toEqual(['No pudimos recuperar el resultado'])
      click(h.root, '.hero .btn-primary')
      expect(h.calls).toEqual(['retry'])
      h.push({ phase: 'error', message: 'El análisis falló: x', items: [] })
      expect(text(h.root, '.hero-title')).toEqual(['El análisis no pudo completarse'])
    })
  })

  it('shows a restored review without the strip', () => {
    const h = mount({ restored: true })
    return h.settle().then(function () {
      h.push({ phase: 'done', items: [item('m', 'marked')] })
      expect(h.root.querySelector('.strip')).toBeNull()
    })
  })

  describe('settings', () => {
    function open(h: Harness): Promise<void> {
      return h.settle().then(function () {
        click(h.root, '.footer .btn-icon')
        return h.settle()
      })
    }

    it('opens from the gear with the profile, the instructions and both switches', () => {
      const h = mount()
      return open(h).then(function () {
        expect(text(h.root, '.settings-title')).toEqual(['Settings'])
        expect((h.root.querySelector('#instructions-box') as HTMLTextAreaElement).value).toBe('vigila')
        expect(text(h.root, '.counter')).toEqual(['6 / 4000'])
        expect(h.root.querySelectorAll('.switch-input').length).toBe(2)
        expect((h.root.querySelector('.save-bar .btn') as HTMLButtonElement).disabled).toBe(true)
        expect(h.root.querySelector('.footer')).toBeNull()
      })
    })

    it('saves the draft: instructions to the hub, the rest to the local preferences', () => {
      const h = mount()
      return open(h).then(function () {
        const box = h.root.querySelector('#instructions-box') as HTMLTextAreaElement
        box.value = '  vigila los -mente  '
        box.dispatchEvent(new Event('input'))
        const off = h.root.querySelectorAll('.switch-input')[0] as HTMLInputElement
        off.checked = false
        off.dispatchEvent(new Event('change'))
        const select = h.root.querySelector('#profile-select') as HTMLSelectElement
        select.value = 'general'
        select.dispatchEvent(new Event('change'))
        const saveButton = h.root.querySelector('.save-bar .btn') as HTMLButtonElement
        expect(saveButton.disabled).toBe(false)
        saveButton.click()
        return h.settle()
      }).then(function () {
        expect(h.calls).toEqual(['save vigila los -mente'])
        expect(h.store).toEqual({
          'stylistic.preferences.analysis-profile.v1': 'general',
          'stylistic.preferences.apply-failure-reporting.v1': 'on',
          'stylistic.preferences.word-comments.v1': 'off'
        })
        expect(text(h.root, '.statusbar')).toEqual(['Configuración guardada.'])
      })
    })

    it('clears the review memory after a confirmation that warns about pending suggestions', () => {
      const h = mount()
      return h.settle().then(function () {
        h.push({ phase: 'done', items: [item('m', 'marked')] })
        click(h.root, '.footer .btn-icon')
        click(h.root, '.field .btn')
        expect(text(h.root, '.memory-confirm .dialog-text')[0]).toBe('¿Borrar la memoria de revisión de este documento?')
        expect(text(h.root, '.memory-confirm .dialog-text').length).toBe(2)
        click(h.root, '.memory-confirm .btn-primary')
        return h.settle()
      }).then(function () {
        expect(h.calls).toContain('clear')
        expect(text(h.root, '.memory-done')).toEqual(['Memoria borrada.'])
      })
    })

    it('goes back to the main view', () => {
      const h = mount()
      return open(h).then(function () {
        click(h.root, '.settings-head .btn')
        expect(h.root.querySelector('.hero')).not.toBeNull()
      })
    })
  })
})
