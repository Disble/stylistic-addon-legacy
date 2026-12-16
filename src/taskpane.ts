// The task pane: plain DOM, redrawn from the flow's state on every change. Hub text is only ever set with
// textContent.
import 'promise-polyfill/src/polyfill'
import { canResolve, createFlow } from './flow'
import type { Flow, FlowState, Item } from './flow'
import { failureDetail, failureHeadline } from './domain/failure'
import { resolveSubtype } from './domain/subtype'
import { createHub, readToken } from './hub'
import type { AnalysisProfileId } from './hub'
import { createLocalPreferences } from './domain/preferences'
import { ADDIN_VERSION } from './version'
import { apply, documentId, documentTitle, hostInfo, isTrackingOn, listControlTags, loadLedger, preferenceStorage, saveLedger, readDocument, readSelection, resolveChange, reveal } from './word'

// Strings below come from the main add-in's components, except those marked "own".
const PROFILES: { id: AnalysisProfileId; label: string }[] = [
  { id: 'narrativa-literaria', label: 'Literatura de ficción' },
  { id: 'general', label: 'General' },
  { id: 'ensayo-academico', label: 'Ensayo académico' },
  { id: 'periodismo-cultural', label: 'Periodismo cultural' }
]
const SEVERITY: { [severity: string]: string } = { high: 'alta', medium: 'media', low: 'baja' }
const FOCUS_LINE = 'Afinando el ritmo de tus frases…'
// Own: the main add-in has no equivalent.
const TRACKED_NOTICE =
  'Este documento tiene activado el control de cambios, así que los cambios quedan como tuyos en Word. Acéptalos o recházalos desde la pestaña Revisar.'
const MISPLACED_SUMMARY = ['sugerencia no se pudo aplicar', 'sugerencias no se pudieron aplicar']
const STATUS_TEXT: { [status: string]: string } = {
  accepted: 'Sugerencia aceptada',
  rejected: 'Sugerencia rechazada'
}

const root = document.getElementById('app') as HTMLElement
let genre: AnalysisProfileId = 'narrativa-literaria'
let flow: Flow | undefined
let current: FlowState = { phase: 'idle', items: [] }
let banner = ''

function el(tag: string, className?: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

function button(label: string, className: string, onClick: () => void): HTMLElement {
  const node = el('button', 'button ' + className, label)
  node.setAttribute('type', 'button')
  node.addEventListener('click', function (event) {
    event.stopPropagation()
    onClick()
  })
  return node
}

function show(error: unknown): void {
  banner = (error ? (error as Error).message : '') || 'Error desconocido'
  render(current)
}

/** The flow is built on first use; a pane not opened from the hub has no token and says so. */
function ensureFlow(): Flow {
  if (flow) return flow
  const hub = createHub({ baseUrl: location.protocol + '//' + location.host + '/api/v1', token: readToken(document) })
  flow = createFlow({
    hub: hub,
    readDocument: readDocument,
    readSelection: readSelection,
    ledger: { load: loadLedger, save: saveLedger, tags: listControlTags },
    settings: function () {
      const prefs = createLocalPreferences(preferenceStorage())
      return { insertWordComments: prefs.insertWordComments(), reportApplyFailures: prefs.reportApplyFailures() }
    },
    diagnostics: function () {
      const host = hostInfo()
      return { addinVersion: ADDIN_VERSION, platform: host.platform, version: host.version }
    },
    documentId: documentId,
    documentTitle: documentTitle,
    isTrackingOn: isTrackingOn,
    apply: apply,
    resolveChange: resolveChange,
    reveal: reveal,
    wait: function (ms) {
      return new Promise<void>(function (resolve) {
        setTimeout(resolve, ms)
      })
    },
    now: function () {
      return new Date()
    },
    onState: function (state) {
      current = state
      render(state)
    }
  })
  return flow
}

function analyze(): void {
  banner = ''
  try {
    void ensureFlow().analyze(genre)
  } catch (error) {
    current = { phase: 'error', message: (error as Error).message, items: [] }
    render(current)
  }
}

function startScreen(): HTMLElement {
  const box = el('div')
  box.appendChild(el('h1', undefined, 'Stylistic'))
  const field = el('div', 'field')
  const label = el('label', undefined, 'Perfil de análisis')
  label.setAttribute('for', 'genre')
  const select = el('select') as HTMLSelectElement
  select.id = 'genre'
  for (let i = 0; i < PROFILES.length; i++) {
    const profile = PROFILES[i] as { id: AnalysisProfileId; label: string }
    const option = el('option', undefined, profile.label) as HTMLOptionElement
    option.value = profile.id
    option.selected = profile.id === genre
    select.appendChild(option)
  }
  select.addEventListener('change', function () {
    genre = select.value as AnalysisProfileId
  })
  field.appendChild(label)
  field.appendChild(select)
  box.appendChild(field)
  box.appendChild(button('Analizar y sugerir', '', analyze))
  return box
}

function waitingCopy(state: FlowState): { headline: string; detail: string } {
  const progress = state.progress
  if (state.phase === 'marking') return { headline: 'Marcando cambios en Word', detail: 'Llevando cada sugerencia a su lugar…' }
  if (!progress) return { headline: 'Preparando tu texto', detail: 'Abriendo el manuscrito en Stylistic Hub…' }
  if (progress.pass === 'static-check') return { headline: 'Revisión rápida', detail: 'Ortografía, frases gastadas y hábitos de estilo. Sin IA.' }
  if (progress.pass === 'instructions') {
    const detail: { [section: string]: string } = {
      reading: 'Leyendo tus instrucciones con calma…',
      writing: 'Tomando nota de cómo quieres tu texto…',
      checking: 'Asegurándonos de no olvidar ninguna…'
    }
    return { headline: 'Aplicando tus instrucciones', detail: detail[progress.section] || '' }
  }
  const correction: { [section: string]: string } = {
    reading: FOCUS_LINE,
    writing: 'Anotando sugerencias al margen…',
    checking: 'Una última lectura antes de entregártelas…'
  }
  return { headline: 'Corrigiendo tu estilo', detail: correction[progress.section] || '' }
}

function waitingScreen(state: FlowState): HTMLElement {
  const box = el('div')
  const copy = waitingCopy(state)
  box.appendChild(el('p', 'headline', copy.headline))
  box.appendChild(el('p', 'detail', copy.detail))
  if (state.phase === 'analyzing') {
    box.appendChild(button('Cancelar', 'secondary', function () {
      ensureFlow().cancel().then(undefined, show)
    }))
    box.appendChild(el('p', 'hint', 'Se pierde lo que ya llevamos corregido.'))
  } else if (state.phase === 'marking') {
    box.appendChild(el('p', 'hint', 'En tu documento: ' + countMarked(state.items)))
  }
  return box
}

function countMarked(items: Item[]): number {
  let n = 0
  for (let i = 0; i < items.length; i++) if ((items[i] as Item).status !== 'failed' && (items[i] as Item).status !== 'pending') n++
  return n
}

function card(state: FlowState, item: Item): HTMLElement {
  const suggestion = item.suggestion
  const node = el('div', 'card ' + item.status)
  node.addEventListener('click', function () {
    ensureFlow().reveal(suggestion.id).then(undefined, show)
  })
  const meta = el('div', 'meta')
  meta.appendChild(el('span', 'category', suggestion.category))
  meta.appendChild(el('span', 'severity', 'Severidad ' + (SEVERITY[suggestion.severity] || suggestion.severity)))
  node.appendChild(meta)
  node.appendChild(el('div', 'justification', suggestion.justification))
  const diff = el('div')
  // The card shows what happens to the anchor: struck through only when it goes away, and in the
  // new typography, without the markdown asterisks, when the change is bold or italic.
  const subtype = resolveSubtype(suggestion)
  if (subtype.kind === 'replace') {
    diff.appendChild(el('span', 'anchor', suggestion.anchor))
    if (subtype.text) {
      diff.appendChild(document.createTextNode(' → '))
      diff.appendChild(el('span', 'suggested', subtype.text))
    }
  } else if (subtype.kind === 'comment') {
    diff.appendChild(el('span', 'plain', suggestion.anchor))
  } else {
    diff.appendChild(el('span', 'plain', suggestion.anchor))
    diff.appendChild(document.createTextNode(' → '))
    diff.appendChild(el('span', 'suggested ' + subtype.kind, suggestion.anchor))
  }
  node.appendChild(diff)
  if (item.status === 'failed') {
    node.appendChild(el('div', 'status', failureHeadline(suggestion, item.reason)))
    const detail = failureDetail(item.reason, item.message)
    if (detail) node.appendChild(el('div', 'status', detail))
  } else if (STATUS_TEXT[item.status]) {
    node.appendChild(el('div', 'status', STATUS_TEXT[item.status]))
  }
  if (canResolve(state, item)) {
    node.appendChild(button(suggestion.type === 'comment-only' ? 'Entendido' : 'Aceptar', 'small', function () {
      ensureFlow().resolve(suggestion.id, 'accept').then(undefined, show)
    }))
    node.appendChild(button(suggestion.type === 'comment-only' ? 'Ignorar' : 'Rechazar', 'small secondary', function () {
      ensureFlow().resolve(suggestion.id, 'reject').then(undefined, show)
    }))
  }
  return node
}

function resultsScreen(state: FlowState): HTMLElement {
  const box = el('div')
  const marked = countMarked(state.items)
  const failed = state.items.length - marked - countPending(state.items)
  box.appendChild(el('p', 'summary', marked + ' ' + (marked === 1 ? 'cambio marcado' : 'cambios marcados') + ' en tu documento'))
  if (failed > 0) box.appendChild(el('p', 'detail', failed + ' ' + MISPLACED_SUMMARY[failed === 1 ? 0 : 1]))
  if (state.tracked) box.appendChild(el('div', 'notice', TRACKED_NOTICE))
  else box.appendChild(el('p', 'detail', 'Revísalos aquí o con el control de cambios de Word.'))
  for (let i = 0; i < state.items.length; i++) box.appendChild(card(state, state.items[i] as Item))
  box.appendChild(button('Analizar y sugerir', 'secondary', analyze))
  return box
}

function countPending(items: Item[]): number {
  let n = 0
  for (let i = 0; i < items.length; i++) if ((items[i] as Item).status === 'pending') n++
  return n
}

function render(state: FlowState): void {
  while (root.firstChild) root.removeChild(root.firstChild)
  if (banner) root.appendChild(el('div', 'notice warn', banner))
  if (state.phase === 'idle') root.appendChild(startScreen())
  else if (state.phase === 'checking' || state.phase === 'analyzing' || state.phase === 'marking') root.appendChild(waitingScreen(state))
  else if (state.phase === 'not-ready') {
    root.appendChild(el('div', 'notice warn', state.message || 'Stylistic Hub no está listo.'))
    root.appendChild(button('Reintentar consulta', '', analyze))
  } else if (state.phase === 'error') {
    root.appendChild(el('div', 'notice warn', state.message || 'Error desconocido'))
    if (state.retry === 'query') {
      root.appendChild(button('Reintentar consulta', '', function () {
        banner = ''
        ensureFlow().retryQuery().then(undefined, show)
      }))
    } else root.appendChild(button('Reintentar análisis', '', analyze))
  } else root.appendChild(resultsScreen(state))
}

Office.initialize = function () {
  render(current)
}
