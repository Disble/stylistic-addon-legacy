# Parity with the main add-in (T8, L14)

Requirement (L14, verbatim): "busca la máxima paridad posible entre addon legacy y addon en features y UI/UX. Sé que
pueden hacer algunos trucos con IE11 entre css y js."

Reference: `D:\dev\eln\stylistic\stylistic-addon` (React, Fluent UI v9, theme `webLightTheme`, no overrides). Read-only.
The "main" column cites its files under `src/`. Spanish strings are quoted from it.

Legend for the last column: `to do`; `done <hash>`; `written, needs Word <hash>` (code is in place and unit tested,
but it calls Office.js and has never run in a Word 2016: do not count it as proven); `impossible: <reason>`;
`blocked: <reason>`; `n/a: <reason>` (the main add-in does it for a reason that does not exist here).

Rules this table follows (anti-overengineering gate): only what the main add-in has is built. Cut before work
started, because the main add-in does not have it: the mockup-only extras in `odd/tasks/analysis-waiting-ux.mockup.html`
(elapsed clock, success burst, "Tu texto no necesita cambios" and "Análisis cancelado" screens), its dead CSS
(`taskpane.css` `.suggestion-card` family), hub endpoints it does not call (documents, profile proposals, pipeline,
modules, fast mode), and its console telemetry.

## Work order (features before polish)

1. P01 occurrences guard, P02 failure texts and messages, P03 token-missing text, P04 chunk error text.
2. P10 comment-only Entendido/Ignorar, P11 feedback comment.
3. P20 selection-scoped analysis.
4. P30-P36 settings: preferences, word-comments switch, apply-failure diagnostics, settings view.
5. P40-P47 review memory (ledger, reconcile, restore, clear, close review).
6. P50-P59 results: filters, sections, order, queue, discard and undo, strip, status bar, toast, footer.
7. P60-P69 card anatomy and states.
8. P70-P79 progress view (stages, journey, pills, marking card, cancel confirmation, retry query).
9. P80-P89 hero, error, skeleton, dialog, selection preview.
10. P90-P99 type scale, colours, focus, keyboard, IE11 animation tricks.

## A. Analysis flow

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P01 | Occurrences guard (`ParagraphTargetLocator`): at apply time the n-th hit of the target is used only when Word's hit count in the paragraph equals the count at analysis time; otherwise `ambiguous` "El texto aparece varias veces en el párrafo." | `Placement.occurrences` is computed, `apply` ignores it and takes `hits[occurrence]` | to do |
| P02 | Failure card shows `No encontrado: "{anchor}"` (not-found) or `No se pudo aplicar: "{anchor}"` plus a detail line: the fixed text per reason, else the adapter's own message verbatim | the reason is only the error's `name`; unknown reasons show no detail | to do |
| P03 | Token missing: "Este panel no recibió el token de Stylistic Hub. Ábrelo desde el hub para analizar." (`taskpane.constants.ts`) | own wording "Este panel no fue abierto desde Stylistic Hub: falta el token…" | to do |
| P04 | Failed analysis: "El análisis falló: {chunk errors joined by ' · '}"; with several chunks each reads "Fragmento N: {cause}"; default cause "el backend no informó la causa" | takes the last chunk's error only | to do |
| P05 | `GET /status` before reading the document; not ready shows the hub's reason, default "El hub no puede analizar en este momento."; unreachable "No se pudo conectar con el hub: {detail}" | yes (default reason text missing) | to do (with P04) |
| P06 | Analysis text: paragraphs joined by `\n\n`, indent tab, chunks 100,000 chars, ids = index | yes | done (T5) |
| P07 | Title sent only to hub >= 1.3.0, <= 255 chars | yes | done (T5) |
| P08 | Start and poll retried 3 times (1, 2, 4 s), 4xx final except 408/429; poll every 1 s | yes | done (T5) |
| P09 | Poll failure keeps the analysis id: "La consulta del análisis falló localmente: {message}. Reintentá la consulta." and a retry-query button that re-polls the same run without resending the text; a second failure "La consulta volvió a fallar localmente: {message}. Puedes reintentar otra vez." Start failure "No se pudo iniciar el análisis: {message}" | any failure ends in a generic error with "Reintentar análisis" | to do |
| P09b | No suggestions: results stay visible with "No hay sugerencias para mostrar." (no error screen); partial success still marks the suggestions of the chunks that worked | partial is marked; zero suggestions shows "0 cambios marcados" | to do (with P52) |
| P09c | Office errors mapped to Spanish: AccessDenied "El documento está protegido o es de solo lectura.", InvalidArgument "Argumento inválido al comunicarse con Word.", ItemNotFound "No se encontró el elemento solicitado en el documento." (`toTaskpaneUserMessage`) | raw `error.message` | to do |
| P09d | Document id in Office setting `stylistic.document.uuid.v1`; title from the file name | yes | done (T5) |
| P09e | Click on analyze while queued card resolutions run waits for them (`whenResultsPanelResolutionsIdle`) | no queue exists | to do (with P55) |

## B. Placing suggestions in Word

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P10b | Addressing: context then anchor, exact then whitespace-insensitive, ambiguous/not-found/conflict/unsupported-paragraph-edit | ported (`domain/address.ts`) | done (T5) |
| P12 | Replace, delete, bold, italic as tracked changes; comment-only as a hidden control | yes (OOXML with Track Changes off, Word's own tracking with it on, L9/L10) | done (T1-T4b) |
| P13 | Comment text `[category]\njustification` | yes | done (T5) |
| P14 | Preference "Insertar comentarios en Word" off: no comments are added (`queuePendingComments` returns early) | always comments | to do (P33) |
| P15 | `ensureTrackChangesActive` sets `changeTrackingMode = trackAll` before the first track change | n/a | impossible: `Document.changeTrackingMode` is WordApi 1.4. The legacy writes the revisions itself (Track Changes off) or lets Word track them (on, L10) |
| P16 | Target longer than 255 characters: searched as head and tail pieces, joined with `expandTo`, text must equal the target | `search` throws `SearchStringInvalidOrTooLong`, shown as a failed card | impossible: `Range.expandTo` is WordApi 1.3. Fails with a stated reason (P02) |
| P17 | Anchor inside an existing Stylistic control: `covered-by-existing-cc` | `UnsupportedContent` from the library | partial: message shown with P02 |
| P18 | Text inside an existing tracked insertion | `UnsupportedContent` | blocked: separate task T4c (L9 e), recorded, not attempted |
| P19 | Wrapper control `stylistic-operational-wrapper:{id}` with identity JSON in the title, fail-closed resolver | one control `stylistic:track-change:{id}` or `stylistic:comment-only:{id}`, title = anchor | n/a: different marking design (L8); cross-add-in resolution unproven |
| P19b | Feedback never undoes a resolved change | yes | done (T5) |
| P19c | Paragraph must still read as in the snapshot, else `paragraph-changed` "El párrafo cambió. Vuelve a analizarlo." | yes | done (T5) |

## C. Resolving a card

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P20 | Selection-scoped analysis: `getSelection()`, non-blank selection means the whole paragraphs it touches, else the body; scope word "selección"; status suffix " (selección)" | whole body only | to do |
| P10 | Comment-only card: "Entendido" (aria "Marcar comentario como entendido") and "Ignorar" (aria "Ignorar comentario"); both remove the control (text kept) and delete the comment; feedback accept/reject sent | no buttons on comment cards | to do |
| P11 | Feedback toggle (comment icon, aria "Dejar feedback"/"Cerrar feedback", `aria-expanded`), textarea "Comentario opcional..." (aria "Comentario de feedback"), trimmed, sent with accept/reject, not stored | none | to do |
| P21 | Accept/Reject on track-change cards with tracked changes API | yes with Track Changes off via OOXML (L9 c) | done (T4) |
| P22 | Accept/Reject with Track Changes on | pane refuses, notice points to Revisar | impossible: `getTrackedChanges`/`TrackedChange.accept` are WordApi 1.4 and the revisions cannot be found by tag (L10) |
| P23 | Optimistic move: the card goes to "Revisadas" with "Confirmando en Word…" while a serial queue runs Word tasks one at a time; click order kept | the click waits; no queue, no intermediate state | to do |
| P24 | Outcomes: accepted/rejected final; `cc-not-found` "(aplicación falló)"; identity-lost / ambiguous "(metadata inconsistente; reanalizá la sugerencia)" / "(resolución ambigua; reanalizá la sugerencia)"; unobservable "(Word no confirmó la resolución; reintentá)"; error "(no se pudo resolver; reintentá)" returns the card to where it was, with actions | a rejected promise shows a banner | to do |
| P25 | Click on a card selects its text in Word; failure note "(no se pudo ubicar la sugerencia de forma segura)" | selects, no note | to do |
| P26 | Discard one or all failed cards ("Descartar", "Descartar todas"), toast "1 sugerencia descartada"/"N sugerencias descartadas" with "Deshacer" for 6 s | none | to do |
| P27 | "Limpiar comentarios resueltos" deletes Stylistic comments that overlap no Stylistic control; status "{deleted} comentario(s) eliminado(s), {kept} conservado(s)." | none | impossible: listing and deleting comments is `Body.getComments`/`Comment.delete`, WordApi 1.4. Here a comment leaves with its control on accept/reject (L9 c); with Track Changes on there is no control to pair it with |
| P28 | "Desactivar control de cambios" button when nothing is pending and tracking is on | none | impossible: `Document.changeTrackingMode` is WordApi 1.4 |
| P29 | Hub feedback `POST /feedback` `{suggestionId, action, comment?}` | without comment | to do (P11) |

## D. Settings and preferences

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P30 | Settings view: gear in the footer (aria-label/tooltip "Settings"), back arrow aria "Volver", title "Settings", draft-and-save, nothing saved until "Guardar" | none | to do |
| P31 | Profile selector lives in settings ("Perfil de análisis": Literatura de ficción, General, Ensayo académico, Periodismo cultural), default `narrativa-literaria`, persisted | dropdown on the start screen, not persisted | to do |
| P32 | Correction instructions: `GET`/`PUT /preferences` `{correctionInstructions}` (<= 4000, hub echoes `correctionInstructionsMaxLength`), counter "{n} / {max}", placeholder and description texts, load failure silent, errors "Las instrucciones no cumplen el formato esperado." / "Stylistic Hub rechazó el token de este panel. Ábrelo de nuevo desde el hub." / "No pudimos conectar con el servidor. Verificá tu conexión." / "No se pudo guardar la configuración." | none | to do. Hub scope `preferences` |
| P33 | Switch "Insertar comentarios en Word" (default on) | none | to do |
| P34 | Switch "Enviar al hub las sugerencias que no se pudieron aplicar" (default on) | none | to do |
| P35 | Local preferences stored per user in `OfficeRuntime.storage` keys `stylistic.preferences.{analysis-profile,apply-failure-reporting,word-comments}.v1` | none | partial when done: `OfficeRuntime.storage` needs the shared runtime (not in Word 2016), so `localStorage` of the pane's origin, falling back to Office document settings |
| P36 | Save bar: dirty check, "Guardar"/"Guardando...", inline error `role=alert`, success status "Configuración guardada." | none | to do |
| P37 | Apply-failure diagnostics: `POST /diagnostics/apply-failures` `{suggestionId, documentId, reason, stage, message, appliedBefore?, addinVersion, host{platform, version}}`, reasons not-found/ambiguous/paragraph-changed map to `not-found`, `covered-by-existing-cc`, `command-error`; conflict and unsupported-paragraph-edit not sent; message <= 500; gated by the switch on every report; errors swallowed | none | to do. Hub scope `diagnostics` |

## E. Review memory

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P40 | Ledger of the review persisted in the document (custom XML part `urn:stylistic:review-ledger:v1`, schema 1, entries with full suggestion and `review` state pending / apply-failed / resolution-requested / resolved / closed), written best effort, never overwrites an unreadable or newer part | none: reopening the pane loses the review | to do. Stored in Office document settings (`Office.context.document.settings`), not a custom XML part, so the format differs by design |
| P41 | On open: skeleton "Cargando la revisión guardada en el documento", reconcile against the controls in Word (pending without control becomes closed `resolved-outside-stylistic` "Resuelta fuera de Stylistic."; resolution-requested with control becomes pending, without becomes resolved), rebuild cards, filter "all", no strip or toast | none | to do |
| P42 | A new analysis keeps still-open entries of earlier runs, drops settled ones, toast "Empezó una revisión nueva. La anterior se cerró y su historial ya no se guarda." | none | to do |
| P43 | Settings "Memoria de revisión": "Borrar la memoria de revisión", pending check "Comprobando...", confirm `role=alert` "¿Borrar la memoria de revisión de este documento?" with the pending warning, "Borrar"/"Borrando...", "Cancelar", "Memoria borrada." / "No se pudo borrar la memoria. Inténtalo de nuevo." | none | to do |
| P44 | "Revisión terminada" + "Cerrar revisión" in the footer when every card is settled; dialog "¿Cerrar la revisión?"; clears memory, resets the panel, hero says "Revisión cerrada." | none | to do |
| P45 | Restored cards from the ledger (apply-failed becomes failed, resolved becomes processed) and summary model from it | none | to do |
| P46 | Ledger entries leave only by new analysis, discard, clear (no time expiry) | none | to do |
| P47 | Reconcile and track changes mode | main reconciles by controls | partial: with Track Changes on no control exists (L10), so those entries are kept as marked and never reconciled |

## F. Results screen

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P50 | Summary strip: green box, check icon, "{n} cambio marcado en tu documento"/"cambios marcados", note "Revísalos aquí o con el control de cambios de Word." plus the profile sentence ("Tu perfil de estilo se actualiza en segundo plano." / "Tu perfil de estilo ya está al día."), visible 5 s, folds 0.5 s | static text, no fold | to do |
| P51 | Filter chips (single select): Todas, Alta, Media, Baja, Aceptadas, Rechazadas, No aplicadas, each with count, aria "Mostrar ... (n)", `aria-pressed`, sticky bar; empty buckets disappear; filter resets only on new data | none | to do |
| P52 | Sections "Por revisar", "Revisadas", "No aplicadas" with counts, empty texts "No hay sugerencias para mostrar." / "Sin sugerencias en este filtro." | flat list | to do |
| P53 | Order: active, processed, failed; inside a group the analysis order | analysis order | to do |
| P54 | Chips aria-label carries the progress sentence ("Te faltan {r} de {a} sugerencias aplicadas por revisar. …", plurals and the extra parts) | none | to do |
| P55 | Resolution queue (see P23) and "Word sigue trabajando; las siguientes acciones esperan su turno." after 10 s | none | to do |
| P56 | Status bar (MessageBar success/error, 4 s): "{n} sugerencia(s) insertada(s) como Track Changes{ (selección)}.", "{n} aplicada(s), X no encontrada(s), Y fallida(s){ (selección)}.", "Ninguna sugerencia pudo aplicarse al documento actual.", cancel and cleanup messages | none | to do |
| P57 | Toast (fixed, bottom 64px, 6 s, optional "Deshacer") | none | to do |
| P58 | Footer toolbar, border-top, "Revisión terminada" + "Cerrar revisión", gear | none | to do |
| P59 | Analyze button stays above the results ("Analizar y sugerir", wand icon, "Analizando..." with spinner) | at the bottom | to do |

## G. Card anatomy and states

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P60 | Card: white, radius 4, shadow4, 4 px left stripe by state, padding 12/12/12/16, margin-bottom 12 | border-left 4px, border 1px | to do |
| P61 | Category pill (height 20, 12/16 w600) with accent by prefix: gramatic/grammar (#2c3c85 on #c8d1fa, border #4f6bed), ortograf/spelling (#3f3682, #d2ccf8, #7160e8), puntuac/punctuation (#00666d, #a6e9ed, #00b7c3), estilo/style (#8f4e00, #ffddb3, #ff8c00), else neutral (#343231, #cecccb, #5d5a58); shows the backend's raw category | grey pill, capitalized | to do |
| P62 | Severity: dot 6 px (high #d13438, medium #eaa300, low #d1d1d1) + lowercase label, aria "Severidad alta|media|baja"; hidden on failed cards | text "Severidad alta" | to do |
| P63 | Badge "comentario" (comment icon) on comment-only cards | none | to do |
| P64 | Diff: original Body1 #bc2f32 no strikethrough, suggested Body1Strong #0e700e, `overflow-wrap:anywhere`; deletion shows an empty green line; bold/italic show the markdown text verbatim (`*x*`); justification Body2 16/22 #424242 | strikethrough anchor, arrow, typography shown | to do (legacy L12 decided to show formatting in its typography; the main add-in does not, parity wins) |
| P65 | Status icon right of the badges: accepted CheckmarkCircleFilled #0e700e "Sugerencia aceptada"; rejected DismissCircleFilled #616161 "Sugerencia rechazada"; failed ErrorCircleFilled #bc2f32 "Sugerencia fallida"; not-found SearchInfoFilled #c43501 "Sugerencia no encontrada en el documento" | text line | to do |
| P66 | State looks: accepted bg #9fd89f opacity .78 stripe #107c10; rejected bg #f5f5f5 opacity .7 stripe #d1d1d1; failed bg #f1bbbc stripe #d13438; not-found bg #f4bfab stripe #da3b01; others white, stripe #0f6cbd | border colours only | to do |
| P67 | Buttons: Aceptar (primary, check icon), Rechazar (secondary, dismiss icon), feedback toggle (subtle, icon only); failed cards only "Descartar" | small text buttons | to do |
| P68 | Resolving card: spinner "Confirmando en Word…", no actions | none | to do |
| P69 | Notes in italic caption: navigation and resolution notes (P24, P25) | none | to do |

## H. Progress view (analysing)

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P70 | Header "Analizando tu texto" + document name (ellipsis) | none | to do |
| P71 | Headline/detail per stage: no progress "Preparando tu texto" / "Abriendo el manuscrito en Stylistic Hub…"; static-check "Revisión rápida" / "Ortografía, frases gastadas y hábitos de estilo. Sin IA."; instructions "Aplicando tus instrucciones" with reading/writing/checking lines; correction "Corrigiendo tu estilo" with the rotating focus line (every 2600 ms over estilo, puntuación, léxico, gramática, tipografía, ortografía), "Anotando sugerencias al margen…", "Una última lectura antes de entregártelas…"; locating "Sugerencias validadas" / "Ubicándolas en tu documento."; marking "Marcando cambios en Word" / "{marked} de {total}" | partial: same table without the rotation, locating and marking counts | to do |
| P72 | Journey of six nodes (Texto, Revisión, Instrucciones, Corrección, Ubicación, Marcado), done/active/pending/skipped, track fill, ripple on the active node, sr-only prefixes | none | to do |
| P73 | Section pills Leyendo / Anotando / Repasando (done, active, pending) during instructions and correction | none | to do |
| P74 | Category pills with the "+1 {categoría}" beat schedule during correction | none | to do |
| P75 | Marking card (category chip, kind "Cambio con control de cambios"/"Comentario al margen", anchor and suggestion, justification) and tally "En tu documento: Estilo 2 · …" | count only | to do |
| P76 | Instructions excerpt "Tus instrucciones de corrección" «…» (280 chars, 2 lines) when an instructions pass runs | none | to do |
| P77 | Profile note "Aprendiendo tu estilo" while the profile is pending | none | to do |
| P78 | Cancel: "Cancelar" then "Seguir esperando" / "Sí, cancelar" with stage hints ("Se pierde lo que ya llevamos corregido." before marking; "Si cancelas ahora, se conservan los cambios ya marcados." / "Se conservan los cambios ya marcados." while marking); status "Análisis cancelado en backend." / "No se pudo cancelar el análisis: {e}" | button without confirmation | to do |
| P79 | Quill stage SVG (page, ink lines, reading band, checking sweep, quill path animation, star twinkle, page marks, badge) | none | to do. IE11 cannot animate SVG with CSS `transform`: positions and rotations are driven from script on the `transform` attribute (requestAnimationFrame); CSS keyframes only where they act on HTML |
| P79b | `role=status` live region with "{headline}. {section}" | none | to do |

## I. Idle, error, restoring

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P80 | Idle hero: document illustration with wand and three sparkles (pulse 2200/2600/1800 ms), "Listo para revisar tu texto", "Analiza el documento completo o selecciona un fragmento para empezar.", button, selection preview | plain title and select | to do |
| P81 | Error hero: document with red alert badge (pulse 2400 ms); title "No pudimos recuperar el resultado" (retry-query) or "El análisis no pudo completarse"; message; guidance; button "Reintentar consulta"/"Reintentar análisis" | notice and button | to do |
| P82 | Restoring skeleton (wave, bars 16/12/20/12 px, three cards, two 72x24 buttons) | none | to do |
| P83 | Selection preview: "Selección activa · {n} caracteres" with the text in a tooltip, on `DocumentSelectionChanged` | none | to do (Common API event, not WordApi) |
| P84 | Dialog "¿Cerrar la revisión?" (modal, Esc and backdrop close, focus trapped) | none | to do |
| P85 | Pane opened outside the hub shows the token message | yes | done (T5) |

## J. Visual system

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P90 | Page: `#app-body` flex column, padding 20px 16px 0, scroll area `.workflow` with the footer outside it; background white (FluentProvider) | padding 16 | to do |
| P91 | Font 'Segoe UI' stack; sizes 12/16, 14/20, 16/22, 20/28; weights 400/600 | similar | to do |
| P92 | Colours (webLightTheme): fg1 #242424, fg2 #424242, fg3 #616161, fg4 #707070, stroke1 #d1d1d1, stroke2 #e0e0e0, brand #0f6cbd (hover #115ea3, pressed #0c3b5e), brand bg2 #ebf3fc, fg2 brand #115ea3, success bg #f1faf1 / fg #0e700e, danger fg #bc2f32, orange fg #c43501 | own palette (#1f2328 ...) | to do |
| P93 | Buttons: 32 px high, padding 5/12, radius 4, 14/20 w600, hover/pressed colours, disabled colours; small 3/8 12/16 w400; icon-only 32x32 | square 1px buttons | to do |
| P94 | Fluent Dropdown, Textarea (bottom border #616161 and brand focus bar), Switch (40x20 track), MessageBar, Tooltip | native select | to do: native controls re-styled for IE11 (no `:focus-within`, no CSS variables) |
| P95 | Focus ring: black 1 px border and inset ring on buttons (keyboard only) | browser default | partial: IE11 has no `:focus-visible`, the ring shows on every focus |
| P96 | Keyboard: native buttons, Enter/Space, chips `aria-pressed`, dialog Esc and trap | partial | to do |
| P97 | `prefers-reduced-motion: reduce` switches animations off | n/a | impossible: IE11 does not know the media query; animations are short and the user can turn Windows animations off, which IE11 honours for its own transitions only |
| P98 | CSS grid (Field, MessageBar, journey, settings header) | n/a | to do as flex or table; no `gap`, no `inset`, no custom properties |
| P99 | `taskpane.html` hides the app on Trident ("Esta versión de Stylistic requiere un webview moderno…") | n/a | n/a: this module exists for Trident |

## Style reference (resolved `webLightTheme` values, from the main add-in)

Spacing 2/4/6/8/10/12/16/24. Radius 2/4/6/8. Card shadow `0 0 2px rgba(0,0,0,.12), 0 2px 4px rgba(0,0,0,.14)`; toast
shadow `0 0 2px rgba(0,0,0,.12), 0 8px 16px rgba(0,0,0,.14)`; dialog shadow `0 0 8px rgba(0,0,0,.12), 0 32px 64px
rgba(0,0,0,.14)`. Backdrop rgba(0,0,0,.4). Easing: enter `cubic-bezier(.22,1,.36,1)` 400 ms; hero in
`cubic-bezier(0,0,0,1)` 250 ms; button 100 ms `cubic-bezier(.33,0,.67,1)`.

## Notes

(Filled in as the work goes: surprises, decisions, each new Office.js call.)
