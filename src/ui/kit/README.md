# UI kit

The generic widgets of the pane. Screens use the kit; add a widget here before building one inline.
Every widget is `createX(options)`: one options object in, the element's real type out (no casts). Looks are named
options, never class strings. The kit imports nothing from `flow`, `hub`, `word`, `domain` or the screens (a fallow
boundary). Styles are `kit/<widget>.css`; the names of colours, sizes, radii and spacing are in `kit/tokens.css`
and the build resolves them to plain values (Internet Explorer 11 has no CSS variables).

| Widget | Options | Returns | Use |
| --- | --- | --- | --- |
| `createButton` | `label?`, `ariaLabel?`, `icon?`, `variant?: 'primary' \| 'subtle'`, `size?: 'small' \| 'large'`, `block?`, `iconOnly?`, `disabled?`, `onClick` | `HTMLButtonElement` | `createButton({ label: 'Guardar', variant: 'primary', onClick: save })` |
| `createChip` | `label`, `count`, `ariaLabel`, `active`, `onClick` | `HTMLButtonElement` | `createChip({ label: 'Todas', count: 4, ariaLabel: '4 sugerencias', active: true, onClick: pick })` |
| `createNotice` | `kind: 'bar' \| 'toast'`, `text`, `tone?: 'success' \| 'error'`, `role?`, `action?: { label, run }` | `HTMLDivElement` | `createNotice({ kind: 'toast', text: 'Listo', action: { label: 'Deshacer', run: undo } })` |
| `createSwitch` | `label`, `checked`, `onChange(on)` | `HTMLDivElement` | `createSwitch({ label: 'Comentarios', checked: true, onChange: set })` |
| `createSelect` | `id?`, `ariaLabel`, `choices: { value, label }[]`, `value`, `onChange(value)` | `HTMLSelectElement` | `createSelect({ ariaLabel: 'Perfil', choices: profiles, value: 'general', onChange: set })` |
| `createTextArea` | `id?`, `ariaLabel`, `placeholder`, `rows`, `maxLength?`, `value`, `compact?`, `onInput(value)` | `HTMLTextAreaElement` | `createTextArea({ ariaLabel: 'Notas', placeholder: '', rows: 5, value: '', onInput: set })` |
| `createSpinner` | `size?: 'small'` | `HTMLSpanElement` | `createSpinner({ size: 'small' })` |
| `createIcon` | `name`, `size?` (20) | `SVGElement` | `createIcon({ name: 'check', size: 20 })` |
| `createDialog`, `createBackdrop` | `title`, `paragraphs`, `actions` / `onClick` | `HTMLDivElement` | `createDialog({ title, paragraphs, actions: [cancel, ok] })` |

`dom.ts` holds the helpers the widgets and the drawn illustrations share: `el`, `svgEl`, `clear`, `setClass`.
