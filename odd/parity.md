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
| P01 | Occurrences guard (`ParagraphTargetLocator`): at apply time the n-th hit of the target is used only when Word's hit count in the paragraph equals the count at analysis time; otherwise `ambiguous` "El texto aparece varias veces en el párrafo." | guard in `word.ts` `apply` (`domain/occurrences.ts`) | written, needs Word 5a0bde3 |
| P02 | Failure card shows `No encontrado: "{anchor}"` (not-found) or `No se pudo aplicar: "{anchor}"` plus a detail line: the fixed text per reason, else the adapter's own message verbatim | texts in `domain/failure.ts` | done 193119a |
| P03 | Token missing: "Este panel no recibió el token de Stylistic Hub. Ábrelo desde el hub para analizar." (`taskpane.constants.ts`) | yes | done 8db3a28 |
| P04 | Failed analysis: "El análisis falló: {chunk errors joined by ' · '}"; with several chunks each reads "Fragmento N: {cause}"; default cause "el backend no informó la causa" | yes | done 8db3a28 |
| P05 | `GET /status` before reading the document; not ready shows the hub's reason, default "El hub no puede analizar en este momento."; unreachable "No se pudo conectar con el hub: {detail}" | yes | done 8db3a28 |
| P06 | Analysis text: paragraphs joined by `\n\n`, indent tab, chunks 100,000 chars, ids = index | yes | done (T5) |
| P07 | Title sent only to hub >= 1.3.0, <= 255 chars | yes | done (T5) |
| P08 | Start and poll retried 3 times (1, 2, 4 s), 4xx final except 408/429; poll every 1 s | yes | done (T5) |
| P09 | Poll failure keeps the analysis id: "La consulta del análisis falló localmente: {message}. Reintentá la consulta." and a retry-query button that re-polls the same run without resending the text; a second failure "La consulta volvió a fallar localmente: {message}. Puedes reintentar otra vez." Start failure "No se pudo iniciar el análisis: {message}" | yes | done 7aed93e |
| P09b | No suggestions: results stay visible with "No hay sugerencias para mostrar." (no error screen); partial success still marks the suggestions of the chunks that worked | yes | done fdfa79c |
| P09c | Office errors mapped to Spanish: AccessDenied "El documento está protegido o es de solo lectura.", InvalidArgument "Argumento inválido al comunicarse con Word.", ItemNotFound "No se encontró el elemento solicitado en el documento." (`toTaskpaneUserMessage`) | yes | done 8db3a28 |
| P09d | Document id in Office setting `stylistic.document.uuid.v1`; title from the file name | yes | done (T5) |
| P09e | Click on analyze while queued card resolutions run waits for them (`whenResultsPanelResolutionsIdle`) | analyze waits for the resolution queue (`ui/app.ts`) | done cc9aca9 |

## B. Placing suggestions in Word

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P10b | Addressing: context then anchor, exact then whitespace-insensitive, ambiguous/not-found/conflict/unsupported-paragraph-edit | ported (`domain/address.ts`) | done (T5) |
| P12 | Replace, delete, bold, italic as tracked changes; comment-only as a hidden control | yes (OOXML with Track Changes off, Word's own tracking with it on, L9/L10) | done (T1-T4b) |
| P13 | Comment text `[category]\njustification` | yes | done (T5) |
| P14 | Preference "Insertar comentarios en Word" off: no comments are added (`queuePendingComments` returns early) | switch in settings; `commentOn` without a comment writes the control alone | written, needs Word 91e4114 (control-only OOXML), switch done cc9aca9 |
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
| P20 | Selection-scoped analysis: `getSelection()`, non-blank selection means the whole paragraphs it touches, else the body; scope word "selección"; status suffix " (selección)" | `readSelection` in `word.ts` | written, needs Word db558fa |
| P10 | Comment-only card: "Entendido" (aria "Marcar comentario como entendido") and "Ignorar" (aria "Ignorar comentario"); both remove the control (text kept) and delete the comment; feedback accept/reject sent | Entendido / Ignorar | done 7ca5e1e |
| P11 | Feedback toggle (comment icon, aria "Dejar feedback"/"Cerrar feedback", `aria-expanded`), textarea "Comentario opcional..." (aria "Comentario de feedback"), trimmed, sent with accept/reject, not stored | feedback toggle and textarea | done 3cc1b6b (hub), cc9aca9 (card) |
| P21 | Accept/Reject on track-change cards with tracked changes API | yes with Track Changes off via OOXML (L9 c) | done (T4) |
| P22 | Accept/Reject with Track Changes on | pane refuses, notice points to Revisar | impossible: `getTrackedChanges`/`TrackedChange.accept` are WordApi 1.4 and the revisions cannot be found by tag (L10) |
| P23 | Optimistic move: the card goes to "Revisadas" with "Confirmando en Word…" while a serial queue runs Word tasks one at a time; click order kept | optimistic move and serial queue in `ui/app.ts` | done cc9aca9 |
| P24 | Outcomes: accepted/rejected final; `cc-not-found` "(aplicación falló)"; identity-lost / ambiguous "(metadata inconsistente; reanalizá la sugerencia)" / "(resolución ambigua; reanalizá la sugerencia)"; unobservable "(Word no confirmó la resolución; reintentá)"; error "(no se pudo resolver; reintentá)" returns the card to where it was, with actions | "(aplicación falló)" and "(no se pudo resolver; reintentá)" | done cc9aca9 for the outcomes that exist here; identity-lost, ambiguous-location, mixed-group and unobservable have no equivalent without the wrapper metadata (P19) |
| P25 | Click on a card selects its text in Word; failure note "(no se pudo ubicar la sugerencia de forma segura)" | note on a failed reveal | done cc9aca9 |
| P26 | Discard one or all failed cards ("Descartar", "Descartar todas"), toast "1 sugerencia descartada"/"N sugerencias descartadas" with "Deshacer" for 6 s | "Descartar", "Descartar todas", toast with "Deshacer" | done 78df3fa (ledger), cc9aca9 (UI) |
| P27 | "Limpiar comentarios resueltos" deletes Stylistic comments that overlap no Stylistic control; status "{deleted} comentario(s) eliminado(s), {kept} conservado(s)." | none | impossible: listing and deleting comments is `Body.getComments`/`Comment.delete`, WordApi 1.4. Here a comment leaves with its control on accept/reject (L9 c); with Track Changes on there is no control to pair it with |
| P28 | "Desactivar control de cambios" button when nothing is pending and tracking is on | none | impossible: `Document.changeTrackingMode` is WordApi 1.4 |
| P29 | Hub feedback `POST /feedback` `{suggestionId, action, comment?}` | comment sent | done 3cc1b6b |

## D. Settings and preferences

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P30 | Settings view: gear in the footer (aria-label/tooltip "Settings"), back arrow aria "Volver", title "Settings", draft-and-save, nothing saved until "Guardar" | gear in the footer, back arrow, "Settings", draft and save | done cc9aca9 |
| P31 | Profile selector lives in settings ("Perfil de análisis": Literatura de ficción, General, Ensayo académico, Periodismo cultural), default `narrativa-literaria`, persisted | selector in settings, saved | done cc9aca9 |
| P32 | Correction instructions: `GET`/`PUT /preferences` `{correctionInstructions}` (<= 4000, hub echoes `correctionInstructionsMaxLength`), counter "{n} / {max}", placeholder and description texts, load failure silent, errors "Las instrucciones no cumplen el formato esperado." / "Stylistic Hub rechazó el token de este panel. Ábrelo de nuevo desde el hub." / "No pudimos conectar con el servidor. Verificá tu conexión." / "No se pudo guardar la configuración." | `Hub.preferences/savePreferences`, textarea, counter, error texts | done 91e4114, cc9aca9 (scope `preferences`) |
| P33 | Switch "Insertar comentarios en Word" (default on) | switch, read on each use | done 91e4114, cc9aca9 |
| P34 | Switch "Enviar al hub las sugerencias que no se pudieron aplicar" (default on) | switch, read on each use | done 91e4114, cc9aca9 |
| P35 | Local preferences stored per user in `OfficeRuntime.storage` keys `stylistic.preferences.{analysis-profile,apply-failure-reporting,word-comments}.v1` | same keys and values, kept in `localStorage` (document settings when it is blocked) | partial 91e4114: `OfficeRuntime.storage` needs the shared runtime Word 2016 lacks |
| P36 | Save bar: dirty check, "Guardar"/"Guardando...", inline error `role=alert`, success status "Configuración guardada." | save bar, dirty check, inline error | done cc9aca9 |
| P37 | Apply-failure diagnostics: `POST /diagnostics/apply-failures` `{suggestionId, documentId, reason, stage, message, appliedBefore?, addinVersion, host{platform, version}}`, reasons not-found/ambiguous/paragraph-changed map to `not-found`, `covered-by-existing-cc`, `command-error`; conflict and unsupported-paragraph-edit not sent; message <= 500; gated by the switch on every report; errors swallowed | `Hub.reportApplyFailure` from the flow, gated by the switch | done 91e4114 (scope `diagnostics`) |

## E. Review memory

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P40 | Ledger of the review persisted in the document (custom XML part `urn:stylistic:review-ledger:v1`, schema 1, entries with full suggestion and `review` state pending / apply-failed / resolution-requested / resolved / closed), written best effort, never overwrites an unreadable or newer part | JSON in the document settings (`stylistic.review-ledger.v1`), schema 1; the custom XML part is WordApi 1.4 | written, needs Word 4405530, 78df3fa |
| P41 | On open: skeleton "Cargando la revisión guardada en el documento", reconcile against the controls in Word (pending without control becomes closed `resolved-outside-stylistic` "Resuelta fuera de Stylistic."; resolution-requested with control becomes pending, without becomes resolved), rebuild cards, filter "all", no strip or toast | skeleton, `listControlTags`, reconcile | written, needs Word 78df3fa, cc9aca9 |
| P42 | A new analysis keeps still-open entries of earlier runs, drops settled ones, toast "Empezó una revisión nueva. La anterior se cerró y su historial ya no se guarda." | toast on a new analysis over an existing review | done cc9aca9 |
| P43 | Settings "Memoria de revisión": "Borrar la memoria de revisión", pending check "Comprobando...", confirm `role=alert` "¿Borrar la memoria de revisión de este documento?" with the pending warning, "Borrar"/"Borrando...", "Cancelar", "Memoria borrada." / "No se pudo borrar la memoria. Inténtalo de nuevo." | "Memoria de revisión" section with confirmation | done cc9aca9 |
| P44 | "Revisión terminada" + "Cerrar revisión" in the footer when every card is settled; dialog "¿Cerrar la revisión?"; clears memory, resets the panel, hero says "Revisión cerrada." | footer "Revisión terminada" and "Cerrar revisión", dialog, hero note | done cc9aca9 |
| P45 | Restored cards from the ledger (apply-failed becomes failed, resolved becomes processed) and summary model from it | cards rebuilt from the ledger | written, needs Word 78df3fa |
| P46 | Ledger entries leave only by new analysis, discard, clear (no time expiry) | same: new analysis, discard, clear | done 78df3fa |
| P47 | Reconcile and track changes mode | main reconciles by controls | partial: with Track Changes on no control exists (L10), so those entries are kept as marked and never reconciled |

## F. Results screen

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P50 | Summary strip: green box, check icon, "{n} cambio marcado en tu documento"/"cambios marcados", note "Revísalos aquí o con el control de cambios de Word." plus the profile sentence ("Tu perfil de estilo se actualiza en segundo plano." / "Tu perfil de estilo ya está al día."), visible 5 s, folds 0.5 s | strip, 5 s then 0.5 s fold | done cc9aca9 |
| P51 | Filter chips (single select): Todas, Alta, Media, Baja, Aceptadas, Rechazadas, No aplicadas, each with count, aria "Mostrar ... (n)", `aria-pressed`, pinned bar (outside the scrolling list); empty buckets disappear; filter resets only on new data | chips; the bar is held by script because IE11 has no `position: sticky` | done f88284f, cc9aca9 (the pinning needs a look in IE11) |
| P52 | Sections "Por revisar", "Revisadas", "No aplicadas" with counts, empty texts "No hay sugerencias para mostrar." / "Sin sugerencias en este filtro." | three sections with counts | done f88284f, cc9aca9 |
| P53 | Order: active, processed, failed; inside a group the analysis order | groups in order | done f88284f |
| P54 | Chips aria-label carries the progress sentence ("Te faltan {r} de {a} sugerencias aplicadas por revisar. …", plurals and the extra parts) | label of the "Todas" chip | done f88284f |
| P55 | Resolution queue (see P23) and "Word sigue trabajando; las siguientes acciones esperan su turno." after 10 s | serial queue, 10 s note | done cc9aca9 |
| P56 | Status bar (MessageBar success/error, 4 s): "{n} sugerencia(s) insertada(s) como Track Changes{ (selección)}.", "{n} aplicada(s), X no encontrada(s), Y fallida(s){ (selección)}.", "Ninguna sugerencia pudo aplicarse al documento actual.", cancel and cleanup messages | status bar, 4 s | done f88284f, cc9aca9 (cancel message too; cleanup messages are impossible, P27) |
| P57 | Toast (fixed, bottom 64px, 6 s, optional "Deshacer") | toast, 6 s | done cc9aca9 |
| P58 | Footer toolbar, border-top, "Revisión terminada" + "Cerrar revisión", gear | footer | done cc9aca9 |
| P59 | Analyze button stays above the results ("Analizar y sugerir", wand icon, "Analizando..." with spinner) | button above the results, spinner while checking | done cc9aca9 |

## G. Card anatomy and states

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P60 | Card: white, radius 4, shadow4, 4 px left stripe by state, padding 12/12/12/16, margin-bottom 12 | card | done cc9aca9 |
| P61 | Category pill (height 20, 12/16 w600) with accent by prefix: gramatic/grammar (#2c3c85 on #c8d1fa, border #4f6bed), ortograf/spelling (#3f3682, #d2ccf8, #7160e8), puntuac/punctuation (#00666d, #a6e9ed, #00b7c3), estilo/style (#8f4e00, #ffddb3, #ff8c00), else neutral (#343231, #cecccb, #5d5a58); shows the backend's raw category | pill accents | done cc9aca9 |
| P62 | Severity: dot 6 px (high #d13438, medium #eaa300, low #d1d1d1) + lowercase label, aria "Severidad alta|media|baja"; hidden on failed cards | dot and label | done cc9aca9 |
| P63 | Badge "comentario" (comment icon) on comment-only cards | badge | done cc9aca9 |
| P64 | Diff: original Body1 #bc2f32 no strikethrough, suggested Body1Strong #0e700e, `overflow-wrap:anywhere`; deletion shows an empty green line; bold/italic show the markdown text verbatim (`*x*`); justification Body2 16/22 #424242 | diff, verbatim text | done cc9aca9 |
| P65 | Status icon right of the badges: accepted CheckmarkCircleFilled #0e700e "Sugerencia aceptada"; rejected DismissCircleFilled #616161 "Sugerencia rechazada"; failed ErrorCircleFilled #bc2f32 "Sugerencia fallida"; not-found SearchInfoFilled #c43501 "Sugerencia no encontrada en el documento" | status icons | done cc9aca9 |
| P66 | State looks: accepted bg #9fd89f opacity .78 stripe #107c10; rejected bg #f5f5f5 opacity .7 stripe #d1d1d1; failed bg #f1bbbc stripe #d13438; not-found bg #f4bfab stripe #da3b01; others white, stripe #0f6cbd | state looks | done cc9aca9 |
| P67 | Buttons: Aceptar (primary, check icon), Rechazar (secondary, dismiss icon), feedback toggle (subtle, icon only); failed cards only "Descartar" | buttons with icons | done cc9aca9 |
| P68 | Resolving card: spinner "Confirmando en Word…", no actions | spinner | done cc9aca9 |
| P69 | Notes in italic caption: navigation and resolution notes (P24, P25) | notes | done cc9aca9 |

## H. Progress view (analysing)

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P70 | Header "Analizando tu texto" + document name (ellipsis) | header: title 16/22, document name 12/16 with ellipsis | written, needs Word 2016 side by side (T9) |
| P71 | Headline/detail per stage: no progress "Preparando tu texto" / "Abriendo el manuscrito en Stylistic Hub…"; static-check "Revisión rápida" / "Ortografía, frases gastadas y hábitos de estilo. Sin IA."; instructions "Aplicando tus instrucciones" with reading/writing/checking lines; correction "Corrigiendo tu estilo" with the rotating focus line (every 2600 ms over estilo, puntuación, léxico, gramática, tipografía, ortografía), "Anotando sugerencias al margen…", "Una última lectura antes de entregártelas…"; locating "Sugerencias validadas" / "Ubicándolas en tu documento."; marking "Marcando cambios en Word" / "{marked} de {total}" | `domain/waiting.ts` | done b55c970 |
| P72 | Journey of six nodes (Texto, Revisión, Instrucciones, Corrección, Ubicación, Marcado), done/active/pending/skipped, track fill, ripple on the active node, sr-only prefixes | six 32 px circles with an icon each, track whose fill grows (600 ms), only the active step named (the others sr-only), halo ring (ripple, html element) on the active circle, circle colour fades (400 ms) | written, needs Word 2016 side by side (T9) |
| P73 | Section pills Leyendo / Anotando / Repasando (done, active, pending) during instructions and correction | section pills as the main add-in draws them (dot, fill fades 400 ms, active dot twinkles) | written, needs Word 2016 side by side (T9) |
| P74 | Category pills with the "+1 {categoría}" beat schedule during correction | category pills (colours fade 600 ms) and the "+1 {categoría}" notice beside the page, inside the stage, as the main add-in does | written, needs Word 2016 side by side (T9) |
| P75 | Marking card (category chip, kind "Cambio con control de cambios"/"Comentario al margen", anchor and suggestion, justification) and tally "En tu documento: Estilo 2 · …" | card with the marigold category chip, the kind beside it, a spinner, the anchor struck through and the new text, the justification, the tally; each suggestion is a new card that fades in | written, needs Word 2016 side by side (T9) |
| P76 | Instructions excerpt "Tus instrucciones de corrección" «…» (280 chars, 2 lines) when an instructions pass runs | excerpt, clamped by max-height (36 px): IE11 has no `-webkit-line-clamp`, so a third line is cut without an ellipsis | partial (T9): no ellipsis at the cut |
| P77 | Profile note "Aprendiendo tu estilo" while the profile is pending | note inside the stage, top left, with the orbiting dashed dot | written, needs Word 2016 side by side (T9) |
| P78 | Cancel: "Cancelar" then "Seguir esperando" / "Sí, cancelar" with stage hints ("Se pierde lo que ya llevamos corregido." before marking; "Si cancelas ahora, se conservan los cambios ya marcados." / "Se conservan los cambios ya marcados." while marking); status "Análisis cancelado en backend." / "No se pudo cancelar el análisis: {e}" | full-width large buttons; "Seguir esperando" is the primary one and "Sí, cancelar" the secondary one, as in the main add-in; the hint follows the marking stage only (not locating) | written, needs Word 2016 side by side (T9) |
| P79 | Quill stage SVG (page, ink lines, reading band, checking sweep, quill path animation, star twinkle, page marks, badge) | the stage is html: still art in one svg, every moving part (ink lines, reading band, checking sweep, page marks, count badge, quill with its sway and its nib star, corner star) an html element with the main add-in's own keyframes (8 s write, 10 s read, 1.8 s sweep, 1.1 s sway, 1.6 s twinkle) and its own 320 x 236 units, scaled by script; the stage shrinks to 0.7 while Word marks | written, needs Word 2016 side by side (T9). Not ported: the amber sketch lines while the hub writes (the count of notices is not in `WaitingView`, `domain/waiting.ts` is outside T9) |
| P79b | `role=status` live region with "{headline}. {section}" | live region | done cc9aca9 |

## I. Idle, error, restoring

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P80 | Idle hero: document illustration with wand and three sparkles (pulse 2200/2600/1800 ms), "Listo para revisar tu texto", "Analiza el documento completo o selecciona un fragmento para empezar.", button, selection preview | AnalysisHeroShell frame: illustration and copy centred, 200 px art on the main add-in's 240 x 200 drawing, title 16/22, subtitle 12/16, full-width analyze button and the selection chip at the bottom; the three sparkles pulse as html elements (2200/2600/1800 ms) | written, needs Word 2016 side by side (T9) |
| P81 | Error hero: document with red alert badge (pulse 2400 ms); title "No pudimos recuperar el resultado" (retry-query) or "El análisis no pudo completarse"; message; guidance; button "Reintentar consulta"/"Reintentar análisis" | same shell: title 20/28, message 14/20, guidance 12/16, red alert badge pulsing as an html element (2400 ms), full-width retry button | written, needs Word 2016 side by side (T9) |
| P82 | Restoring skeleton (wave, bars 16/12/20/12 px, three cards, two 72x24 buttons) | skeleton | done cc9aca9 |
| P83 | Selection preview: "Selección activa · {n} caracteres" with the text in a tooltip, on `DocumentSelectionChanged` | chip as the main add-in draws it (grey fill, border, brand icon, 12 px semibold label, text in `title`), shown on the idle, error and result screens | written, needs Word 2016 (T9 for the look) |
| P84 | Dialog "¿Cerrar la revisión?" (modal, Esc and backdrop close, focus trapped) | dialog with Esc and backdrop; focus moves in but is not trapped | partial cc9aca9 |
| P85 | Pane opened outside the hub shows the token message | yes | done (T5) |

## J. Visual system

| ID | Main add-in | Legacy now | Verdict |
|---|---|---|---|
| P90 | Page: `#app-body` flex column, padding 20px 16px 0, scroll area `.workflow` with the footer outside it; background white (FluentProvider) | frame: `.app-body` scroll area with 20/16/0 padding, the footer outside it; the settings page keeps its header fixed and scrolls its own body | done (T9) |
| P91 | Font 'Segoe UI' stack; sizes 12/16, 14/20, 16/22, 20/28; weights 400/600 | type scale | done cc9aca9 |
| P92 | Colours (webLightTheme): fg1 #242424, fg2 #424242, fg3 #616161, fg4 #707070, stroke1 #d1d1d1, stroke2 #e0e0e0, brand #0f6cbd (hover #115ea3, pressed #0c3b5e), brand bg2 #ebf3fc, fg2 brand #115ea3, success bg #f1faf1 / fg #0e700e, danger fg #bc2f32, orange fg #c43501 | colours | done cc9aca9 |
| P93 | Buttons: 32 px high, padding 5/12, radius 4, 14/20 w600, hover/pressed colours, disabled colours; small 3/8 12/16 w400; icon-only 32x32 | buttons | done cc9aca9 |
| P94 | Fluent Dropdown, Textarea (bottom border #616161 and brand focus bar), Switch (40x20 track), MessageBar, Tooltip | native select, textarea and checkbox re-styled | partial cc9aca9: no Fluent Dropdown or Tooltip (the gear has a `title`) |
| P95 | Focus ring: black 1 px border and inset ring on buttons (keyboard only) | focus ring on every focus | partial cc9aca9 (no `:focus-visible` in IE11) |
| P96 | Keyboard: native buttons, Enter/Space, chips `aria-pressed`, dialog Esc and trap | native buttons, `aria-pressed`, Esc on the dialog | partial cc9aca9 |
| P97 | `prefers-reduced-motion: reduce` switches animations off | same `@media (prefers-reduced-motion: reduce)` rule as the main add-in (animations and transitions off, ink lines drawn in full) | written (T9): IE11 ignores the query, so the rule only matters in newer webviews |
| P98 | CSS grid (Field, MessageBar, journey, settings header) | flex and table | done cc9aca9 |
| P99 | `taskpane.html` hides the app on Trident ("Esta versión de Stylistic requiere un webview moderno…") | n/a | n/a: this module exists for Trident |

## Style reference (resolved `webLightTheme` values, from the main add-in)

Spacing 2/4/6/8/10/12/16/24. Radius 2/4/6/8. Card shadow `0 0 2px rgba(0,0,0,.12), 0 2px 4px rgba(0,0,0,.14)`; toast
shadow `0 0 2px rgba(0,0,0,.12), 0 8px 16px rgba(0,0,0,.14)`; dialog shadow `0 0 8px rgba(0,0,0,.12), 0 32px 64px
rgba(0,0,0,.14)`. Backdrop rgba(0,0,0,.4). Easing: enter `cubic-bezier(.22,1,.36,1)` 400 ms; hero in
`cubic-bezier(0,0,0,1)` 250 ms; button 100 ms `cubic-bezier(.33,0,.67,1)`.

## Notes

### Office.js calls added or changed (all unverified until a real Word 2016 runs them)

- `readSelection` (P20): `document.getSelection()`, load `text`, `selection.paragraphs`, `body.paragraphs/items/text`;
  `selection.insertText('\u200B', 'Start')`, reload the body paragraphs, `marker.insertText('', 'Replace')`. Expected: the first
  paragraph whose text changed is the selection's first paragraph; the marker is gone afterwards. Blank selection: no write.
- `apply` (P01): the same `paragraph.search` as before, plus a check that the number of hits equals the number counted at
  analysis time; otherwise it throws `AmbiguousTarget` without touching the document.
- `apply` with "Insertar comentarios en Word" off (P14): `insertOoxml` of a change with no comment, which `lib/revise.ts`
  `commentOn` now allows (the control alone, no comments part). Expected: the hidden control only; Entendido/Ignorar still work.
- `loadLedger` / `saveLedger` (P40): `Office.context.document.settings.get/set/remove/saveAsync` with key
  `stylistic.review-ledger.v1`. Expected: the review survives closing and reopening the document.
- `listControlTags` (P41): `document.contentControls` load `items/tag`. Expected: the tags of the Stylistic controls still in
  the document, used to settle the ledger.
- `watchSelection` (P83): `document.addHandlerAsync(DocumentSelectionChanged)` and `getSelectedDataAsync(Text)`. Common API.
- `reveal` (P25): same calls, but it now rejects with `TargetNotFound` when neither the control nor the text is found, so the card
  can show "(no se pudo ubicar la sugerencia de forma segura)".
- `preferenceStorage` (P35): `localStorage`, and the document settings when it is blocked. `hostInfo`: `Office.context.diagnostics`.

### Hub scopes used

`status`, `analyses`, `feedback` (with the optional `comment`), plus `preferences` (GET and PUT `/preferences`) and
`diagnostics` (POST `/diagnostics/apply-failures`). The last two are beyond the original three scopes.

### Library change

`lib/revise.ts` `commentOn(rangeOoxml, comment | undefined, meta)`: the comment is optional (a test proves it). The old behaviour
for a given comment is unchanged.

### Where the main add-in surprised

- Its filter bar counts a card closed outside Stylistic ("Resuelta fuera de Stylistic.") under "No aplicadas"; copied as is.
- The progress sentence is not visible: it exists only as the aria label of the "Todas" chip.
- The card shows the backend's raw `suggestedText` for bold and italic (with the asterisks); the earlier legacy card showed the
  new typography. The legacy now follows the main add-in.
- A discarded failed card is removed from the ledger at once; undoing puts it back at its position.

### Decisions

- Review memory lives in the document settings as JSON, not a custom XML part (WordApi 1.4).
- Local preferences keep the main add-in's keys and values, in `localStorage`.
- `position: sticky` is not in IE11: the result screen is split by structure instead. The analyze button, selection chip and chips bar sit above `.results-scroll`, the only scrolling element, and `fitBody` gives it the height left under them and the status bar. Difference: the green notice scrolls with the list (in the main add-in it is above the sticky chips, so it also scrolls away).
- Moving parts are html elements with their own small svg, animated by CSS keyframes (T9, L22: the `requestAnimationFrame` script on svg attributes
  froze in Word 2016). The waiting screen is built once and patched in place (`createWaitingScreen`): a css animation restarts when its
  element is put back in the document, so a redrawn screen would never move.
- No clean-up of resolved comments (P27), no Track Changes switch (P15, P28), no accept/reject with Track Changes on (P22): all need
  WordApi 1.4 and are recorded as impossible above.

### T9: what is not matched (S7)

- Amber sketch lines on the page while the hub writes: `WaitingView` has no count of notices.
- MessageBar: the main add-in draws an intent icon; the legacy status bar has none. The status bar now follows the screen, as there.
- Fluent Dropdown chevron: IE11 draws the native select arrow.
- The suggestion card anatomy and the restoring skeleton were not re-compared in T9.
- Nothing of this was run in Internet Explorer 11 by T9: the screens were rendered in a current Chromium for layout, and the unit tests
  cover the structure. The Word 16.0.9126 side-by-side check is still owed.
