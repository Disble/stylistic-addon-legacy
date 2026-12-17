// The settings view: profile, correction instructions, the two switches, review memory and the save bar.
import { PROFILES, isSettingsDirty } from '../domain/preferences'
import type { SettingsValues } from '../domain/preferences'
import type { AnalysisProfileId } from '../hub'
import { button, el, spinner } from './dom'
import { icon } from './icons'

export type MemoryStep = 'idle' | 'confirming' | 'clearing' | 'cleared' | 'failed'

export interface SettingsProps {
  /** Mutated as the user types. */
  draft: SettingsValues
  saved: SettingsValues
  maxLength: number
  saving: boolean
  error: string
  memory: { step: MemoryStep; hasPending: boolean; hasReview: boolean }
  onBack(): void
  onSave(): void
  onClearAsk(): void
  onClearCancel(): void
  onClearConfirm(): void
}

export const MEMORY_COPY = {
  title: 'Memoria de revisión',
  description: 'Este documento guarda las sugerencias de tus análisis para que puedas retomar la revisión donde la dejaste.',
  clear: 'Borrar la memoria de revisión',
  question: '¿Borrar la memoria de revisión de este documento?',
  pending: 'Quedan sugerencias pendientes: sus tarjetas no volverán al abrir el panel. Sus cambios seguirán en Word y podrás resolverlos desde Revisar.',
  confirm: 'Borrar',
  clearing: 'Borrando...',
  cancel: 'Cancelar',
  success: 'Memoria borrada.',
  failure: 'No se pudo borrar la memoria. Inténtalo de nuevo.'
}

let switchCounter = 0

function switchRow(label: string, hint: string, checked: boolean, onChange: (on: boolean) => void): HTMLElement {
  const id = 'switch-' + ++switchCounter
  const field = el('div', 'field')
  const row = el('div', 'switch-row')
  const input = el('input', 'switch-input') as HTMLInputElement
  input.type = 'checkbox'
  input.id = id
  input.checked = checked
  input.addEventListener('change', function () { onChange(input.checked) })
  row.appendChild(input)
  const track = el('label', 'switch-track') as HTMLLabelElement
  track.setAttribute('for', id)
  track.setAttribute('aria-hidden', 'true')
  row.appendChild(track)
  const text = el('label', 'switch-label', label) as HTMLLabelElement
  text.setAttribute('for', id)
  row.appendChild(text)
  field.appendChild(row)
  field.appendChild(el('p', 'field-hint', hint))
  return field
}

export function renderSettings(props: SettingsProps): HTMLElement {
  const root = el('section', 'settings')
  const head = el('div', 'settings-head')
  head.appendChild(button({ ariaLabel: 'Volver', className: 'btn-subtle btn-icon', icon: icon('back', 20), onClick: props.onBack }))
  head.appendChild(el('h2', 'settings-title', 'Settings'))
  root.appendChild(head)
  const body = el('div', 'settings-body')
  root.appendChild(body)

  const profile = el('div', 'field')
  const profileLabel = el('label', 'field-label', 'Perfil de análisis') as HTMLLabelElement
  profileLabel.setAttribute('for', 'profile-select')
  const select = el('select') as HTMLSelectElement
  select.id = 'profile-select'
  select.setAttribute('aria-label', 'Perfil de análisis')
  for (let i = 0; i < PROFILES.length; i++) {
    const p = PROFILES[i] as (typeof PROFILES)[number]
    const option = el('option', undefined, p.label) as HTMLOptionElement
    option.value = p.id
    option.selected = p.id === props.draft.profile
    select.appendChild(option)
  }
  select.addEventListener('change', function () {
    props.draft.profile = select.value as AnalysisProfileId
    refresh()
  })
  profile.appendChild(profileLabel)
  profile.appendChild(select)
  body.appendChild(profile)

  const instructions = el('div', 'field')
  const instructionsLabel = el('label', 'field-label field-title', 'Instrucciones globales de corrección') as HTMLLabelElement
  instructionsLabel.setAttribute('for', 'instructions-box')
  const box = el('textarea') as HTMLTextAreaElement
  box.id = 'instructions-box'
  box.setAttribute('rows', '5')
  box.setAttribute('maxlength', String(props.maxLength))
  box.setAttribute('aria-label', 'Instrucciones globales de corrección')
  box.setAttribute('placeholder', 'Vigila subordinadas demasiado largas, muletillas y adverbios -mente cuando no aporten precisión.')
  box.value = props.draft.correctionInstructions || ''
  const counter = el('div', 'counter')
  box.addEventListener('input', function () {
    props.draft.correctionInstructions = box.value
    refresh()
  })
  instructions.appendChild(instructionsLabel)
  instructions.appendChild(el('p', 'field-hint', 'Reglas que quieres que el corrector vigile en todos tus documentos. Por ejemplo: subordinadas demasiado largas, muletillas o adverbios en -mente.'))
  instructions.appendChild(box)
  instructions.appendChild(counter)
  body.appendChild(instructions)

  body.appendChild(
    switchRow(
      'Enviar al hub las sugerencias que no se pudieron aplicar',
      'Cuando Word no puede aplicar una sugerencia, Stylistic envía al hub de este equipo la sugerencia y fragmentos de tu documento cercanos a donde falló, y el hub los guarda en su registro para poder corregir el fallo. El registro se queda en este equipo y solo sale de él si lo exportas desde el hub.',
      props.draft.reportApplyFailures,
      function (on) {
        props.draft.reportApplyFailures = on
        refresh()
      }
    )
  )

  body.appendChild(
    switchRow('Insertar comentarios en Word', 'Si lo desactivas, las sugerencias no añaden comentarios en Word.', props.draft.insertWordComments, function (on) {
      props.draft.insertWordComments = on
      refresh()
    })
  )

  const memory = el('div', 'field')
  memory.appendChild(el('span', 'field-label field-title', MEMORY_COPY.title))
  memory.appendChild(el('p', 'field-hint', MEMORY_COPY.description))
  const step = props.memory.step
  if (step === 'confirming' || step === 'clearing') {
    const confirm = el('div', 'memory-confirm')
    confirm.setAttribute('role', 'alert')
    confirm.appendChild(el('p', 'dialog-text', MEMORY_COPY.question))
    if (props.memory.hasPending) confirm.appendChild(el('p', 'dialog-text', MEMORY_COPY.pending))
    confirm.appendChild(button({ label: step === 'clearing' ? MEMORY_COPY.clearing : MEMORY_COPY.confirm, className: 'btn-primary', disabled: step === 'clearing', onClick: props.onClearConfirm }))
    confirm.appendChild(button({ label: MEMORY_COPY.cancel, disabled: step === 'clearing', onClick: props.onClearCancel }))
    memory.appendChild(confirm)
  } else {
    const ask = button({ label: MEMORY_COPY.clear, disabled: !props.memory.hasReview, onClick: props.onClearAsk })
    ask.style.marginTop = '8px'
    memory.appendChild(ask)
    if (step === 'cleared') memory.appendChild(el('p', 'memory-done', MEMORY_COPY.success))
    if (step === 'failed') memory.appendChild(el('p', 'save-error', MEMORY_COPY.failure))
  }
  body.appendChild(memory)

  const bar = el('div', 'save-bar')
  const error = el('p', 'save-error')
  error.setAttribute('role', 'alert')
  const save = button({ label: props.saving ? 'Guardando...' : 'Guardar', ariaLabel: 'Guardar configuración', className: 'btn-primary', onClick: props.onSave })
  if (props.saving) save.insertBefore(spinner(true), save.firstChild)
  bar.appendChild(error)
  bar.appendChild(save)
  body.appendChild(bar)

  function refresh(): void {
    const used = (props.draft.correctionInstructions || '').length
    counter.textContent = used + ' / ' + props.maxLength
    save.disabled = props.saving || !isSettingsDirty(props.draft, props.saved)
    error.textContent = props.error
    error.style.display = props.error ? 'block' : 'none'
  }
  refresh()
  return root
}

