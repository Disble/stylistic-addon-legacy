// The settings view: profile, correction instructions, the two switches, review memory and the save bar.
import { el } from './kit/dom'
import { createButton } from './kit/button'
import { createIcon } from './kit/icon'
import { createSelect } from './kit/select'
import { createSpinner } from './kit/spinner'
import { createTextArea } from './kit/textarea'
import { PROFILES } from '../domain/preferences.constants'
import { isSettingsDirty } from '../domain/preferences'
import type { AnalysisProfileId } from '../domain/hubWire.types'
import type { SettingsProps } from './settings.types'
import { fieldWithLabel, switchField } from './settings.helpers'
import { MEMORY_COPY } from './settings.constants'

/** The settings screen. */
export function renderSettings(props: SettingsProps): HTMLElement {
  const root = el('section', 'settings')
  const head = el('div', 'settings-head')
  head.appendChild(createButton({ ariaLabel: 'Volver', variant: 'subtle', iconOnly: true, icon: createIcon({ name: 'back', size: 20 }), onClick: props.onBack }))
  head.appendChild(el('h2', 'settings-title', 'Settings'))
  root.appendChild(head)
  const body = el('div', 'settings-body')
  root.appendChild(body)

  const profile = fieldWithLabel('Perfil de análisis', 'profile-select', false)
  const select = createSelect({
    id: 'profile-select',
    ariaLabel: 'Perfil de análisis',
    choices: PROFILES.map(function (p) { return { value: p.id, label: p.label } }),
    value: props.draft.profile,
    onChange: function (value) {
      props.draft.profile = value as AnalysisProfileId
      refresh()
    }
  })
  profile.appendChild(select)
  body.appendChild(profile)

  const instructions = fieldWithLabel('Instrucciones globales de corrección', 'instructions-box', true)
  const box = createTextArea({
    id: 'instructions-box',
    ariaLabel: 'Instrucciones globales de corrección',
    placeholder: 'Vigila subordinadas demasiado largas, muletillas y adverbios -mente cuando no aporten precisión.',
    rows: 5,
    maxLength: props.maxLength,
    value: props.draft.correctionInstructions || '',
    onInput: function (value) {
      props.draft.correctionInstructions = value
      refresh()
    }
  })
  const counter = el('div', 'counter')
  instructions.appendChild(el('p', 'field-hint', 'Reglas que quieres que el corrector vigile en todos tus documentos. Por ejemplo: subordinadas demasiado largas, muletillas o adverbios en -mente.'))
  instructions.appendChild(box)
  instructions.appendChild(counter)
  body.appendChild(instructions)

  body.appendChild(
    switchField(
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
    switchField('Insertar comentarios en Word', 'Si lo desactivas, las sugerencias no añaden comentarios en Word.', props.draft.insertWordComments, function (on) {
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
    confirm.appendChild(el('p', 'memory-text', MEMORY_COPY.question))
    if (props.memory.hasPending) confirm.appendChild(el('p', 'memory-text', MEMORY_COPY.pending))
    confirm.appendChild(createButton({ label: step === 'clearing' ? MEMORY_COPY.clearing : MEMORY_COPY.confirm, variant: 'primary', disabled: step === 'clearing', onClick: props.onClearConfirm }))
    confirm.appendChild(createButton({ label: MEMORY_COPY.cancel, disabled: step === 'clearing', onClick: props.onClearCancel }))
    memory.appendChild(confirm)
  } else {
    const ask = createButton({ label: MEMORY_COPY.clear, disabled: !props.memory.hasReview, onClick: props.onClearAsk })
    ask.style.marginTop = '8px'
    memory.appendChild(ask)
    if (step === 'cleared') memory.appendChild(el('p', 'memory-done', MEMORY_COPY.success))
    if (step === 'failed') memory.appendChild(el('p', 'save-error', MEMORY_COPY.failure))
  }
  body.appendChild(memory)

  const bar = el('div', 'save-bar')
  const error = el('p', 'save-error')
  error.setAttribute('role', 'alert')
  const save = createButton({ label: props.saving ? 'Guardando...' : 'Guardar', ariaLabel: 'Guardar configuración', variant: 'primary', onClick: props.onSave })
  if (props.saving) save.insertBefore(createSpinner({ size: 'small' }), save.firstChild)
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