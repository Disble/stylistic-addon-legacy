import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Flow, FlowState } from '../flow.types'
import type { Item } from '../domain/item.types'
import type { Hub } from '../hub.types'
import { createLocalPreferences } from '../domain/preferences'
import { mountApp } from './app'
import type { AppEnv } from './app.types'

/** Builds a card item for the tests. */
function item(id: string, status: Item['status'], extra: Partial<Item> = {}, type = 'track-change'): Item {
  return {
    suggestion: { id: id, context: 'c', anchor: 'ancla ' + id, justification: 'por qué ' + id, category: 'Estilo', severity: 'high', type: type as Item['suggestion']['type'], suggestedText: 'nuevo ' + id },
    status: status,
    tag: 'stylistic:track-change:' + id,
    ...extra
  }
}

/** The mounted pane and what it recorded. */
interface Harness {
  root: HTMLElement
  push(state: FlowState): void
  calls: string[]
  store: { [key: string]: string }
  restored: { value: boolean }
  settle(): Promise<void>
}

/** Mounts the pane with fake ports. */
function mount(options: { restored?: boolean; resolveFails?: boolean; selection?: string } = {}): Harness {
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
    watchSelection: function (cb) { cb(options.selection || '') }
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

/** The texts of the elements the selector finds. */
function text(root: HTMLElement, selector: string): string[] {
  const out: string[] = []
  const nodes = root.querySelectorAll(selector)
  for (let i = 0; i < nodes.length; i++) out.push((nodes[i] as HTMLElement).textContent || '')
  return out
}

/** Clicks the n-th element the selector finds. */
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
      const box = h.root.querySelector('.textarea-compact') as HTMLTextAreaElement
      box.value = '  demasiado seco  '
      box.dispatchEvent(new Event('input'))
      click(h.root, '[data-suggestion-id="m"] .btn-primary')
      return h.settle()
    }).then(function () {
      expect(h.calls).toEqual(['resolve m accept demasiado seco'])
      expect(h.root.querySelector('.textarea-compact')).toBeNull()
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
      // The main add-in makes "Seguir esperando" the primary action and "Sí, cancelar" the secondary one.
      expect(text(h.root, '.cancel-row .btn-primary .btn-label')).toEqual(['Seguir esperando'])
      click(h.root, '.cancel-row .btn', 1)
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
        // The second switch is "Insertar comentarios en Word": the main add-in lists the apply-failure switch first.
        const off = h.root.querySelectorAll('.switch-input')[1] as HTMLInputElement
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
        expect(text(h.root, '.memory-confirm .memory-text')[0]).toBe('¿Borrar la memoria de revisión de este documento?')
        expect(text(h.root, '.memory-confirm .memory-text').length).toBe(2)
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

  describe('parity with the main add-in screens', () => {
    function classesOf(nodes: NodeListOf<Element>): string[] {
      const out: string[] = []
      for (let i = 0; i < nodes.length; i++) out.push((nodes[i] as HTMLElement).className)
      return out
    }
    const writing: FlowState = { phase: 'analyzing', items: [], progress: { pass: 'correction', section: 'writing' } }

    it('idle: illustration, copy, then the full-width analyze button and the selection chip at the bottom', () => {
      const h = mount({ selection: 'hola mundo' })
      return h.settle().then(function () {
        expect(classesOf(h.root.querySelectorAll('.hero > *'))).toEqual(['hero-main', 'hero-actions'])
        expect(classesOf(h.root.querySelectorAll('.hero-main > *'))).toEqual(['hero-art', 'hero-copy'])
        expect(classesOf(h.root.querySelectorAll('.hero-actions > *'))).toEqual(['btn btn-primary btn-block', 'selection-preview'])
        expect(text(h.root, '.selection-preview')).toEqual(['Selección activa · 10 caracteres'])
        expect(text(h.root, '.hero-copy .hero-title')).toEqual(['Listo para revisar tu texto'])
        // The sparkles are html elements: Trident cannot run a css animation on an svg child.
        expect(h.root.querySelectorAll('.hero-art > .spark').length).toBe(3)
      })
    })

    it('error: the alert badge is an html element that pulses, the guidance sits under the message', () => {
      const h = mount()
      return h.settle().then(function () {
        h.push({ phase: 'error', message: 'La consulta falló', retry: 'query', items: [] })
        expect(classesOf(h.root.querySelectorAll('.hero-copy > *'))).toEqual(['hero-title hero-title-error', 'hero-text', 'hero-guidance'])
        expect(h.root.querySelectorAll('.hero-art > .alert-badge').length).toBe(1)
        expect(classesOf(h.root.querySelectorAll('.hero-actions > *'))).toEqual(['btn btn-primary btn-block'])
      })
    })

    it('analysing: the elements come in the main add-in order, and the optional ones only when due', () => {
      const h = mount()
      return h.settle().then(function () {
        h.push(writing)
        expect(classesOf(h.root.querySelectorAll('.wait > *'))).toEqual(['wait-header', 'sr-only', 'stage stage-writing', 'journey', 'wait-now', 'pills', 'cat-pills', 'wait-spacer', 'cancel-row'])
        h.push({ phase: 'analyzing', items: [], progress: { pass: 'static-check', section: 'reading' } })
        expect(classesOf(h.root.querySelectorAll('.wait > *'))).toEqual(['wait-header', 'sr-only', 'stage stage-reading', 'journey', 'wait-now', 'wait-spacer', 'cancel-row'])
        expect(text(h.root, '.wait-headline')).toEqual(['Revisión rápida'])
        expect(text(h.root, '.wait-detail')).toEqual(['Ortografía, frases gastadas y hábitos de estilo. Sin IA.'])
      })
    })

    it('analysing: six circles with an icon each; only the active step shows its name; the track fills', () => {
      const h = mount()
      return h.settle().then(function () {
        h.push(writing)
        const nodes = h.root.querySelectorAll('.journey-node')
        expect(nodes.length).toBe(6)
        for (let i = 0; i < 6; i++) expect(nodes[i]?.querySelectorAll('.journey-circle svg').length).toBe(1)
        const labels = h.root.querySelectorAll('.journey-node > span:last-child')
        expect(classesOf(labels)).toEqual(['sr-only', 'sr-only', 'sr-only', 'journey-label', 'sr-only', 'sr-only'])
        expect(labels[3]?.textContent).toBe('En curso: Corrección')
        expect(labels[0]?.textContent).toBe('Completado: Texto')
        expect(labels[2]?.textContent).toBe('Omitido: Instrucciones')
        expect((h.root.querySelector('.journey-track-fill') as HTMLElement).style.width).toBe('60%')
        expect(h.root.querySelectorAll('.journey-active .journey-ring').length).toBe(1)
      })
    })

    it('analysing: the screen is updated in place, so its css animations are not restarted', () => {
      const h = mount()
      return h.settle().then(function () {
        h.push({ phase: 'analyzing', items: [], progress: { pass: 'static-check', section: 'reading' } })
        const wait = h.root.querySelector('.wait')
        const stage = h.root.querySelector('.stage')
        const fill = h.root.querySelector('.journey-track-fill') as HTMLElement
        expect(fill.style.width).toBe('20%')
        h.push(writing)
        expect(h.root.querySelector('.wait')).toBe(wait)
        expect(h.root.querySelector('.stage')).toBe(stage)
        expect(h.root.querySelector('.journey-track-fill')).toBe(fill)
        expect(fill.style.width).toBe('60%')
        expect(text(h.root, '.wait-headline')).toEqual(['Corrigiendo tu estilo'])
      })
    })

    it('analysing: the stage class follows the section, and the quill is html with its own small svg', () => {
      const h = mount()
      return h.settle().then(function () {
        h.push({ phase: 'analyzing', items: [], progress: { pass: 'correction', section: 'reading' } })
        expect((h.root.querySelector('.stage') as HTMLElement).className).toBe('stage stage-reading')
        expect(h.root.querySelectorAll('.stage .stage-ink').length).toBe(4)
        expect(h.root.querySelectorAll('.stage .quill .quill-sway svg').length).toBe(2)
        h.push({ phase: 'analyzing', items: [], progress: { pass: 'correction', section: 'checking' } })
        expect((h.root.querySelector('.stage') as HTMLElement).className).toBe('stage stage-checking')
      })
    })

    it('marking: the stage shrinks, the page shows the count and the card with its tally replaces the pills', () => {
      const h = mount()
      return h.settle().then(function () {
        const current = item('m', 'marked').suggestion
        h.push({ phase: 'marking', items: [], marking: { current: current, total: 3 } } as unknown as FlowState)
        expect((h.root.querySelector('.stage') as HTMLElement).className).toBe('stage stage-marking')
        expect((h.root.querySelector('.stage') as HTMLElement).style.height).toBe('165.2px')
        expect(text(h.root, '.stage-badge')).toEqual(['0/3'])
        expect(text(h.root, '.wait-headline')).toEqual(['Marcando cambios en Word'])
        expect(text(h.root, '.mark-category')).toEqual(['Estilo'])
        expect(text(h.root, '.mark-kind')).toEqual(['Cambio con control de cambios'])
        expect(text(h.root, '.mark-tally')).toEqual(['Llevando cada sugerencia a su lugar…'])
        expect(h.root.querySelectorAll('.stage-mark').length).toBe(3)
        expect(text(h.root, '.cancel-hint')).toEqual(['Si cancelas ahora, se conservan los cambios ya marcados.'])
      })
    })

    it('result: the analyze button is full width at the top, the status bar goes after the results', () => {
      const h = mount()
      return h.settle().then(function () {
        h.push({ phase: 'done', items: [item('m', 'marked')], fresh: true })
        const top = h.root.querySelector('.view > *') as HTMLElement
        expect(top.className).toBe('btn btn-primary btn-block')
        const kids = classesOf(h.root.querySelectorAll('.view > *'))
        expect(kids[kids.length - 1]).toContain('statusbar')
        expect(text(h.root, '.strip-note')).toEqual(['Revísalos aquí o con el control de cambios de Word.'])
      })
    })

    it('result: the analyze button, selection chip and chips stay pinned above the scrolling list, by structure', () => {
      const h = mount({ selection: 'Una frase elegida' })
      return h.settle().then(function () {
        h.push({ phase: 'done', items: [item('a', 'marked'), item('b', 'marked')], fresh: true, profile: 'pending' })
        const top = classesOf(h.root.querySelectorAll('.view > *'))
        expect(top[0]).toBe('btn btn-primary btn-block')
        expect(top[1]).toContain('selection-preview')
        const kids = classesOf(h.root.querySelectorAll('.results > *'))
        expect(kids).toEqual(['chips', 'results-scroll'])
        const scroll = h.root.querySelector('.results-scroll') as HTMLElement
        expect(scroll.querySelector('.chips')).toBeNull()
        expect(scroll.querySelector('.btn-block')).toBeNull()
        expect(scroll.querySelector('.strip')).not.toBeNull()
        expect(scroll.querySelectorAll('.card').length).toBe(2)
        expect((h.root.querySelector('.app-body') as HTMLElement).className).toBe('app-body app-body-split')
        expect(text(h.root, '.strip-title')).toEqual(['2 cambios marcados en tu documento'])
        expect(text(h.root, '.strip-note')).toEqual(['Revísalos aquí o con el control de cambios de Word. Tu perfil de estilo se actualiza en segundo plano.'])
        click(h.root, '.chip', 1)
        expect((h.root.querySelector('.strip') as HTMLElement).className).toBe('strip strip-still')
      })
    })

    it('result: the list, not the body, gets the explicit height: what is left under the fixed top part and the status bar', () => {
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 455 })
      const h = mount()
      return h.settle().then(function () {
        h.push({ phase: 'done', items: [item('a', 'marked')], fresh: true })
        const list = h.root.querySelector('.results-scroll') as HTMLElement
        // 455 minus the 8 px margin of the status bar after the list (its measured height is 0 in jsdom).
        expect(list.style.height).toBe('447px')
        delete (HTMLElement.prototype as unknown as { clientHeight?: number }).clientHeight
      })
    })

    it('fits the scrolling body to the inner height of the app container minus the footer, which Trident does not work out by itself', () => {
      Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, value: 455 })
      const h = mount()
      return h.settle().then(function () {
        const body = h.root.querySelector('.app-body') as HTMLElement
        expect(body.style.height).toBe('455px')
        delete (HTMLElement.prototype as unknown as { clientHeight?: number }).clientHeight
      })
    })

    it('settings: the header stays in view; a scroll of the fixed body (Trident does it to reveal a focused field) is undone', () => {
      const h = mount()
      return h.settle().then(function () {
        click(h.root, '.footer .btn-icon')
        const body = h.root.querySelector('.app-body') as HTMLElement
        body.scrollTop = 70
        body.dispatchEvent(new Event('scroll'))
        expect(body.scrollTop).toBe(0)
        const field = h.root.querySelector('.field textarea') as HTMLTextAreaElement
        expect(field.getAttribute('placeholder')).toContain('Vigila subordinadas')
      })
    })

    it('settings: the sections come in the main add-in order, under a header with the back button and the title', () => {
      const h = mount()
      return h.settle().then(function () {
        click(h.root, '.footer .btn-icon')
        expect(text(h.root, '.settings .field-label, .settings .switch-label')).toEqual([
          'Perfil de análisis',
          'Instrucciones globales de corrección',
          'Enviar al hub las sugerencias que no se pudieron aplicar',
          'Insertar comentarios en Word',
          'Memoria de revisión'
        ])
        expect(classesOf(h.root.querySelectorAll('.settings-head > *'))).toEqual(['btn btn-subtle btn-icon', 'settings-title'])
      })
    })
  })
})
