# Legacy add-in

Objective: a Word module that does what the main add-in does on Word older than 2308, built on our own
library that gives today's Word capabilities over WordApi 1.1. Branch: `feature/legacy-addin`.
Delivery: `ask-on-risk`. Test runner: `bun run test` (vitest); end to end in the `oldword` VM.

## Specs

- S1 Technology. "usando tecnologías compatibles con el Word 2016". Floor: WordApi 1.1 calls only, ES5 output,
  Internet Explorer 11 (Trident) webview. "No es necesario que utilices React como la versión nueva, puedes
  utilizar lo que sea que funcionaba mejor en esa época. incluso nativo si es que quieres."
- S2 Track changes. "La idea es tener como mínimo las funcionalidades. básica que sería agregar track changes."
  A suggestion from the hub is written into the document as a tracked change the user can accept or reject in
  Word's Review tab.
- S3 Comments. "Lo de comentarios podría o no podría estar. Pero si se puede mejor." Proven possible (L2), so
  in scope after S2.
- S4 Own library. "Utiliza todos tus conocimientos de lo que han pasado durante los últimos 10 años para
  escribirte tu propia librería/dependencia que te permita hacer todo lo que podamos hacer hoy, pero con la
  tecnología de antes." The library covers what the main add-in does with WordApi 1.3 to 1.6: read paragraphs
  as the user sees them, find a target in a paragraph, replace, delete or format it as a tracked change,
  comment it, list tracked changes and comments, accept or reject one, delete a comment.
- S5 Clone. "hacerme un clon deL addon actual". Same flow against hub API v1: check status, send the document
  or the selection, poll, mark the suggestions, show them. "La idea es que veas lo más lejos que puedas llegar
  para la tecnología de esa época."
- S6 Module. "Todo será un nuevo módulo de Word." Separate repo (decided, L3). "no sería un add-on que se
  sirve por defecto como los normales. Siempre usaríamos el add-on de toda la vida, pero pues el legacy es para
  cosas legacy, como un Word de 2016".
- S7 Same look. "busca la máxima paridad posible entre addon legacy y addon en features y UI/UX"; on the real
  screens (L22): "la animación no funciona", "todos los textos se superponen, no como en el original, hay mucho
  que pulir". Each pane screen is built like the main add-in's: same elements in the same order, same sizes,
  spacing, colours, icons and texts, and the same motion, as far as Internet Explorer 11 allows. Reference:
  the main add-in's source (`../stylistic-addon/src/taskpane`) and its captures in `E:/vm/shots/original/`
  (idle.png, s1.png and s2.png for an analysis from start to result, settings.png). Seen different so far
  (L23): the idle screen; the analysing screen (illustration large and above the steps, with the page lines,
  the sweeping line, the quill that moves with the stage and the sparkles; six 32px circles with an icon each,
  a track that fills, and only the active step's name shown; stage title and detail under the steps; section
  and category pills; full-width Cancel); the result (green notice "6 cambios marcados en tu documento" with its
  detail). Acceptance: side by side in Word 16.0.9126 against those captures, no overlapping text at the
  pane's width (about 320px), motion visibly running.
- S8 Clean repository. "me gustaría que hagas una limpieza de código. Todo lo que sea código legacy, todo lo que sea
  código muerto, todo lo que sea bifurcaciones o pruebas que no sirvieron, etc. Aquí importante es tener presente
  lo que serían las buenas prácticas de código, clean code, patrones de diseño y arquitectura de software.
  Mírate si es que te es posible utilizar the dharness aquí ... Si no funciona, no pasa nada, no lo pongas. Pero
  era como para hacer una idea un poquito de linters que podríamos utilizar." dharness works here (L25): its
  ESLint layer and fallow become the local commit gate (lefthook, as in the hub; never CI). Acceptance:
  `dharness check` passes on the whole tree: no unused file, export, type or dependency, nothing above the
  complexity threshold, ESLint clean; no experiment page that nothing builds for release or runs; imports
  point one way only, `lib` ← `domain` ← `hub`, `word` ← `flow` ← `ui` ← `taskpane`, written as fallow
  boundaries; behaviour unchanged (every existing test still passes unweakened; a real analysis in Word
  16.0.9126 still marks the document).
- S9 Standard UI kit. "quisiera que estandarices la librería que creaste por tu cuenta". My reading (assumption):
  the widgets the pane already has (button, chip, notice, switch, select, text area, spinner, icon, dialog)
  live in one place, `src/ui/kit`, one file each, built once and reused by every screen; one calling
  convention (`createX(options)` returning the element's real type); one CSS class convention per widget;
  the colours, font sizes and radii named once instead of repeated as literals (27 uses of #ffffff, 25 of
  #0f6cbd, L25); a short README of the kit. No new widget, no framework. The screens look and move exactly as
  in L24.

## Tasks

- [x] T1 (S1, S4) Library core: flat OPC package reader and writer, paragraph text as shown, target location. delegated (context backstop). Commit 1 below; proof L7.
- [x] T2 (S2, S4) Tracked replace, delete, insert and bold or italic on a located target. delegated with T1. Proof L7.
- [x] T3 (S3, S4) Comment on a target. delegated with T1. Proof L7. Listing and deleting comments moved to T4.
- [x] T4 (S4) List tracked changes; accept or reject one. delegated (context backstop). Proof L9 (c), Track Changes off only.
- [x] T4b (S2, S3) Track Changes ON: mark through Word itself (insertText, font), found by L9 (d). inline. Proof L10.
- [ ] T4c (S2) Targets inside a tracked insertion, found by L9 (e). inline.
- [x] T5 (S1, S5) Task pane: hub client over XMLHttpRequest, analyze, poll, mark, results list. delegated (context backstop). Proof L11; buttons and the real hub still to run.
- [ ] T6 (S6) Build that meets the hub's add-in contract; signed module release. inline.
- [ ] T7 (S6) Hub: offer this module instead of refusing when Word is older than 2308. inline, hub repo.
- [ ] T8 (S5) Remaining parity with the main add-in, listed after T5 from what is still missing.
- [x] T9 (S7) Rebuild the pane screens after the main add-in. delegated (context backstop). Proof L24.
- [x] T10 (S8) Tooling, dead code, experiments, import direction, complexity. delegated (context backstop). Proof L26.
- [x] T11 (S9) UI kit. delegated (context backstop), after T10: it moves the same files. Proof L27.

## Log

- L1 (2026-12-16, user, verbatim) "Está bien. En este momento tu nueva misión será hacerme un clon deL addon
  actual, de stilistic, pero usando tecnologías compatibles con el Word 2016. La idea es tener como mínimo las
  funcionalidades. básica que sería agregar track changes. Lo de comentarios podría o no podría estar. Pero si
  se puede mejor. Adicionalmente, 2016 no era una época donde las tecnologías web no se usaran, había sus
  cosas, pero sí que había, incluso había transpiladores que te ayudaban a tener retrocompatibilidad con cosas
  incluso más viejas. No es necesario que utilices React como la versión nueva, puedes utilizar lo que sea que
  funcionaba mejor en esa época. incluso nativo si es que quieres. La idea es que veas lo más lejos que puedas
  llegar para la tecnología de esa época.La idea es que puedas llegar lo más lejos posible con la tecnología
  de esa época. Es más. Te pongo otro reto más. Utiliza todos tus conocimientos de lo que han pasado durante
  los últimos 10 años para escribirte tu propia librería/dependencia que te permita hacer todo lo que podamos
  hacer hoy, pero con la tecnología de antes. ¿Crees que puedes cumplir con ese reto? Todo será un nuevo módulo
  de Word. tu primer trabajo sería decidir si ese módulo quieres hacerlo como un package dentro de hub? o como
  un repo separado como funciona el otro addon. Si escoges lo segundo, este sería tu repo en local:
  "D:\dev\eln\stylistic\stylistic-addon-legacy""
- L2 (2026-12-16, evidence) Probe add-in, WordApi 1.1 calls only, in the `oldword` VM: Word 16.0.9126.2116,
  `Trident/7.0`, documentMode 11, `Promise` and `fetch` undefined, WordApi 1.1 to 1.3 true and 1.4 false.
  `range.insertOoxml(package, 'Replace')` on a `body.search` hit with `<w:del>` and `<w:ins>` gave 2 revisions
  by author Stylistic (COM `Revisions.Count`), with Track Changes off. A package with `/word/comments.xml`, its
  relationship, `commentRangeStart`/`End` and `commentReference` gave 1 comment scoped to the wrapped word.
  Paragraphs: 3 before, 3 after. Not yet run on a Word that has only WordApi 1.1 (build 4266).
- L3 (2026-12-16, decision) Separate repo: the hub already consumes add-ins as external builds
  (stylistic-hub `docs/addin-contract.md`) and this one has its own ES5 toolchain.
- L4 (2026-12-16, user, verbatim) "Este sería un add-on legacy. Normalmente nosotros no serviríamos este
  add-on legacy a menos que sea necesario, como por ejemplo pasó antes. Por lo tanto, pues no sería un add-on
  que se sirve por defecto como los normales. Siempre usaríamos el add-on de toda la vida, pero pues el legacy
  es para cosas legacy, como un Word de 2016 que tiene casi 11 años."
- L5 (2026-12-16, scope) Cut before work started: a UI framework, accept all or reject all (the main add-in
  has no such action), streaming (the main add-in polls). Polyfills come from existing packages, not from us.
- L6 (2026-12-16, evidence) Second probe, same Word. `range.getOoxml()` on a hit spanning a bold word returns
  its runs with their `w:rPr` (lib/fixtures/range-bold.body.xml). Two comments inserted with the same `w:id`
  both arrive; Word renumbers them (2 and 3), as it does revision ids. A content control from
  `range.insertContentControl()` keeps its tag and `appearance = 'Hidden'`, and `control.insertOoxml(…,
  'Replace')` puts the `w:del` and `w:ins` inside it without losing the tag
  (lib/fixtures/control-tracked.body.xml): a suggestion can be found again by tag. `paragraph.text` carries
  U+0005 where a comment reference sits and leaves deleted text out. The body package also holds
  `/word/comments.xml` and the glossary parts (lib/fixtures/body.body.xml, document part only).
- L7 (2026-12-16, evidence) `e2e/e2e.ts`, built to ES5 by `bun run build` and run in the same Word 2016
  (Trident): a replacement with a two-line comment over a range holding a bold word, a deletion of the second
  occurrence of a word, a tracked italic, a comment alone and a missing target. Word's own object model then
  counted 4 revisions (delete, insert, a formatting change, delete), 2 comments scoped to their targets and 4
  content controls with their tags; the missing target rejected with `TargetNotFound` and changed nothing;
  `readParagraphs` afterwards returned the text with the changes applied. 17 unit tests pass. Open: deleting
  the target `very ` left two spaces, so `search` seems to drop a trailing space from the hit; not yet checked.
  The VM's unactivated Office shows a modal that blocks `Word.run` until closed, and only receives clicks when
  Word is the foreground window.
- L8 (2026-12-16, evidence, from the add-in team's session reading stylistic-addon; paths are in that repo)
  - Analysis text: paragraphs joined with `\n\n`; an indented non-empty paragraph that does not start with a
    tab gets a `\t` prefix (`src/domain/addressing/buildAnalysisText.ts:16-37`; indented = firstLineIndent > 0
    or leftIndent > 0, and not Title or HeadingN). Chunks: that text split on `/\r?\n\s*\r?\n/` and rejoined
    with `\n\n` up to 100,000 characters, a paragraph never split; chunk id is the chunk's index as a string
    (`src/domain/chunking/chunker/chunker.ts:44-80`). Blank text sends nothing. Scope: the whole paragraphs a
    non-blank selection touches, else the body. Hub limits: 1 to 1000 chunks.
  - Placement (`src/domain/addressing/addressSuggestions*.ts`): search `context` in the whole analysis text,
    then `anchor` inside that one match; exact first, and only with 0 hits again ignoring all whitespace.
    0 hits is not-found, more than 1 ambiguous, never the first hit. The anchor must lie inside one paragraph's
    own text. A track-change whose `suggestedText` has a line break is refused; an overlap with a placed
    suggestion refuses the later one. Target text is the document's slice, not `anchor`. Applying: the
    paragraph must still read as in the snapshot; targets of a paragraph go last offset first; the n-th hit
    of the target is taken only when Word's hit count equals the snapshot's; a search takes 255 characters.
  - Formatting: `suggestedText` equal to `**anchor**` is bold and `*anchor*` italic, only when the inner text
    equals `anchor`; anything else is a literal replacement. Empty `suggestedText` deletes.
  - Comment text: `[category]\njustification`; the main add-in recognizes its comments by that shape. On by
    default, a user setting turns them off. `comment-only` never carries `suggestedText`.
  - Document id: Office setting `stylistic.document.uuid.v1`, a random lower-case v4 UUID saved before use.
    Office settings belong to one add-in `<Id>`, so only the production id
    `5d0c6b1e-7f2a-4c3e-9b8d-1a2f3e4c5d6e` would share it (their inference, to be checked in Word). IE11 has
    `window.msCrypto.getRandomValues`, not `crypto.randomUUID`.
  - Tags: `stylistic:track-change:{id}` and `stylistic:comment-only:{id}`, title = anchor; the main add-in
    also wraps a track-change in `stylistic-operational-wrapper:{id}`. Resolving our changes from the main
    add-in is unproven: it uses `getTrackedChanges()`, which did not list changes inserted as OOXML.
  - `GET /status`: only `analysis.ready` and `analysis.reason`. Poll every second; start and poll retried 3
    times (1, 2, 4 s) except on 4xx other than 408 and 429. Title = file name without extension, sent only to a
    hub 1.3.0 or later, at most 255 characters.
  - Warnings from their retired insertOoxml code (`git show 8553932^:src/adapters/word/ooxml/OoxmlPackageBuilder.ts`):
    strip `w:rFonts` from a copied `w:rPr` (it put changes in the Symbol font); omit a `w:rPr` left empty (Word
    dropped the package silently); test with Track Changes ON, which they turned off before inserting to
    avoid double tracking and WordApi 1.1 cannot do.
- L9 (2026-12-16, evidence) Same Word. (a) `range.insertContentControl()` on a range ending in a space leaves
  the space outside the control, so the change landed beside it and a rejected deletion came back with one
  space too many; fixed by writing the `w:sdt` inside the package (`Meta.tag`), checked in Word (`e2e/space.ts`:
  "bb quite cc", "dd ee"). (b) `paragraph.search` does not count text already deleted with tracking, as
  `shownText` does not. (c) Accept and reject from the pane work with Track Changes off: after accepting a
  replacement that carried a comment and rejecting a deletion and an italic, Word counted 0 revisions, the
  accepted change's comment was gone and the controls removed. (d) With Track Changes ON
  (`<w:trackRevisions/>` in the document's settings) Word tracks our package as the user's own edit on top of
  our revisions: 4 changes gave 9 revisions by the Windows user and a wrong text. So the OOXML way is only for
  Track Changes off; WordApi 1.1 cannot read or set the mode, but the body package carries
  `/word/settings.xml`. (e) Text that is itself a tracked insertion is refused with `UnsupportedContent`.
- L10 (2026-12-16, evidence and decision) Track Changes ON, same Word. The body package's settings part does
  not carry `w:trackRevisions` (false while Word reported `TrackRevisions` true), so the mode is read by a
  probe: insert U+200B at the end, see whether Word wrote it inside `w:ins`, take it out (`isTrackingOn`);
  true and false on the two documents, no revision left in either. In that mode `apply` edits plainly and
  Word tracks (`byWord`): `insertText` for a replacement or deletion, `font` for bold and italic, and the
  comment as a point comment after the change (`commentAt`), since a comment spanning the text can only be
  written by re-inserting it. Hidden content controls there each added an empty tracked insertion (8
  revisions for 4 changes), so none are written in that mode: the full run then left exactly 4 revisions by
  the Windows user, 2 comments and the right text. Consequences: with Track Changes on, changes are the
  user's own in Word, cannot be found again by tag, and are accepted or rejected in Word's Review tab only.
  With it off the same run left 4 revisions by Stylistic and, after one accept and two rejects, 0 revisions
  and the original text back, spaces included.
- L11 (2026-12-16, evidence) The built task pane in the same Word 2016, served by a stand-in hub with five
  fixed suggestions. First open: blank pane, because `taskpane.js` ran in the head before `#app` existed (and
  before the token the hub writes at the end of the head); the script now loads at the end of the body and a
  script error is written into the pane. First Analyze: stopped with a clear message and no change, because
  Word ends the body package with one empty paragraph the document does not have; `readDocument` drops it.
  Then the whole flow ran: `GET /status` twice, `POST /documents/{uuid}/analyses` with bearer token, genre
  `narrativa-literaria`, one chunk and title `run`, `GET /analyses/a1`; Word counted 4 revisions by Stylistic
  (delete and insert, a formatting change, a deletion ending in a space), 4 comments in the
  `[category]\njustification` shape, 4 tagged controls, the right text; the pane showed "4 cambios marcados en
  tu documento", "1 sugerencia no se pudo aplicar" and a card per suggestion with Aceptar and Rechazar.
  Not yet done in the pane: pressing Aceptar or Rechazar, a Track Changes ON document, the real hub.
  To fix: the comment-only card strikes its anchor through, and a formatting card shows `*unique*`.
- L12 (2026-12-16, evidence) Same Word, same stand-in hub, buttons pressed in the pane. Aceptar on the
  replacement: revisions 4 to 2, its control and comment gone, text "The swift wolf…", card "Sugerencia
  aceptada", `POST /feedback` `accept`. Rechazar on a fresh run: revisions 4 to 2, text back to "The quick
  brown fox…", `POST /feedback` `reject`. Document with Track Changes on: 4 revisions by the Windows user, no
  controls, 4 point comments, the right text, the notice about the Revisar tab and no Aceptar or Rechazar on
  the cards. Cards now show a comment's anchor plain and a formatting change in its typography.
  Clicking a card selected its text in Word in both modes, except a replacement with Track Changes on (the
  old text is no longer searchable): the flow now looks for the new text there (unit test; not re-run in Word).
  Still not run: the real hub (needs T6 and T7), a Word with only WordApi 1.1.
- L13 (2026-12-16, decision and progress) The user authorized creating the GitHub repository and publishing the
  legacy add-in as a beta ("lo autorizo"). Repository: github.com/Disble/stylistic-addon-legacy, public like
  the main add-in (the hub downloads release assets without credentials). Release pipeline copied from the
  main add-in: a `v*` tag builds the module (`build:module`, pane only), checks the hub contract, packs and
  signs it as `stylistic-word-addin-legacy` (`office-addin`, scopes status, analyses, feedback) and publishes
  a GitHub release; `x.y.z-beta.N` goes to the beta channel and becomes manifest version `x.y.z.N`. The packer
  ran locally with a throwaway key (39,596-byte zip). Blocked on the signing key: the repository needs the
  `STYLISTIC_COMPONENT_KEY` secret, which only the user holds. After the release: the hub's catalog entry.
- L14 (2026-12-16, user requirement, verbatim) "busca la máxima paridad posible entre addon legacy y addon en
  features y UI/UX. Sé que pueden hacer algunos trucos con IE11 entre css y js." T8 is reopened as the parity
  task: an inventory of the main add-in's features and screens against this one (`odd/parity.md`), then each
  gap closed or recorded as impossible on WordApi 1.1 with the reason.
- L15 (2026-12-16) Signing: the first secret the user set was an encrypted key, so the release run failed with
  "Passphrase required for encrypted key". Component keys exist only as GitHub secrets (hub docs/keys.md), so
  the hub's key list got a new publisher instead: `update-key-list.ps1 -Rotate stylistic-addon-legacy` (run by
  the user) added key `15a3b5ea4a1bd14f`, scope `stylistic-addon-legacy`, list version 2, and set this
  repository's secret; hub PR #97 publishes the list. The catalog entry's publisher is `stylistic-addon-legacy`.
  Pushes do not start workflows in this repository (cause unknown); both have `workflow_dispatch`.
- L16 (2026-12-16, evidence) Hub side (hub branch `feature/legacy-word-module`, local test installer) with the
  published 0.1.0-beta.1 placed in the hub's components by hand: the hub read Word 16.0.9126's build (after a
  fix: that Office leaves `App Paths\Winword.exe` empty), chose this module, registered only its manifest from
  a clean registry ("Add to Word"), and Word opened the pane from the hub's trigger document over HTTPS; the
  real hub answered `GET /status` ("Choose an AI provider and a model in the Stylistic Hub first."). Open: in
  an ordinary document the hub's session loader does not bring the pane ("the trigger's task pane opened, but
  the add-in's UI is not in the window"): this manifest has no ribbon command, so today the pane lives only in
  the trigger document.
- L17 (2026-12-16, evidence) Parity pass (`odd/parity.md`, 99 rows; pane rebuilt under `src/ui/`). In Word
  16.0.9126 against the stand-in hub: the idle screen, Analizar, 4 revisions and 4 comments as before, filter
  chips, cards with category, severity and actions, `POST /diagnostics/apply-failures` for the unplaceable
  suggestion, Aceptar (revisions 4 to 2, `POST /feedback`, chip "Aceptadas 1"). Not yet run in Word: selection
  scope, preferences screen, review restore on reopen, Rechazar/Entendido/Ignorar in the new pane, Track
  Changes on with the new pane. New hub scopes: preferences, diagnostics.
- L18 (2026-12-16, evidence) The manifest now carries the main add-in's ribbon command set (Home tab button
  "Stylistic", `ShowTaskpane`), its icons and a function file, all under `/m/stylistic-word-addin-legacy/`.
  With that build in the VM hub's module folder: the hub's session loader logged "loaded Stylistic in Word
  (attempt 1, 1 document(s) open)", the button appeared on the Home tab of a new blank document in Word
  16.0.9126, and clicking it opened the pane, served by the real hub. This closes the open point of L16.
  A Word without add-in commands would ignore the command set and keep only the trigger document: not run.
- L19 (2026-12-16, user decision) This add-in gets its own Office `<Id>` (`e28b042d-57b0-42e3-ae64-17e36da6a4b4`)
  instead of the main add-in's: registered beside it, they no longer overwrite each other. Its release now
  declares `provides.role: word-corrector` and `requires.word.before: 16.0.16731.20234`; the hub chooses the
  Word module from those declarations (hub: odd/tasks/legacy-word-module.md S1). The user: "también
  necesitamos un patrón tipo strategy para solo cambiar el plugin de addon". Consequence: a document's review
  kept by this add-in is not seen by the main add-in after a Word upgrade (settings are per add-in id).
- L20 (2026-12-16, user) "Confirmo, pública la estable del addon legacy". 0.1.0 released as stable: with only a
  beta, a hub on the stable channel offered nothing to a Word 2016 ("Download: Not offered").
- L21 (2026-12-16, defect, reproduced) First analysis with a real provider on Word 16.0.9126 (OpenCode Go, Claude
  Haiku 5.5): the pane stayed on "Revisión rápida" for ever while the server had finished in about 20 seconds.
  Cause: Internet Explorer 11 answers a repeated GET from its cache when the server names no cache rule, and
  the hub's API names none, so every poll after the first read the first answer. Fix: `xhrRequest` gives each
  GET an address of its own (`_=` query). Proven in the VM with an on-screen request log (removed): 19 polls,
  the last "completed"; the document got 12 tracked revisions and 6 comments by "Stylistic". The unit tests
  missed it because they replace the transport. Released 0.1.0 has the defect.
- L22 (2026-12-16, user) On the analysing screen in Word 2016: "la animación no funciona", "todos los textos se
  superponen, no como en el original, hay mucho que pulir"; "a nivel de UI no puedo aceptar paridad y a nivel
  de funcionalidad tampoco hay paridad porque no está funcionando". Parity is not accepted; the screens must
  be compared side by side with the main add-in in the real Word 2016, not judged from tests.
- L23 (2026-12-16, evidence) Main add-in 1.4.2 captured in an own Word 16.0.20625 instance on the dev machine with
  the same invented text; frames in E:/vm/shots/original/. Explorer map: the original has no CSS file (Fluent
  makeStyles), screen root AnalysisProgressHero, stepper AnalysisJourney (grid of six, 32px circles, only the
  active label visible, others screen-reader only), illustration AnalysisQuillStage, keyframes in
  AnalysisWaitingMotion.constants.ts. The legacy shows all six labels in 48px cells (overlap) and has no
  equivalent of most of the motion. The original's document shows the revisions struck through; the legacy's
  Word 2016 showed the final text (view "Simple markup"): cause not yet known.
- L24 (2026-12-16, evidence) T9 in Word 16.0.9126 after four rounds against the captures: idle, analysing (stage,
  six circles, only the active name, sweep, quill by stage, toast "+1 Ortografía", halo), marking (badge 1/6,
  card, "Aprendiendo tu estilo"), result (green notice that folds after about five seconds, pinned button and
  chips, visible scrollbar) and settings (fixed header, grey placeholder) match the main add-in's frames
  (E:/vm/shots/legacy-ui4/s1.png, E:/vm/shots/set2.png). Causes found on the way: the pane was redrawn whole
  on each state, which restarted every CSS animation; the quill was an SVG child, which Internet Explorer does
  not animate; a flex body gets no height in Internet Explorer, so it now gets one in pixels; the scrollbar
  was hidden by `-ms-autohiding-scrollbar`. The revision view: the main add-in changes only the tracking
  mode, never Word's markup view; the Word 2016 of the test was in "Simple markup". Not matched: amber
  sketch lines while the hub writes, the notice icon, the select's chevron, ellipsis on the instructions
  excerpt. Not compared in Word 2016: error and not-ready screens, the restoring skeleton, the card in detail.
- L25 (2026-12-16, user + evidence) Asked whether I built my own UI toolkit: yes (about 2,900 lines, no framework,
  because Fluent UI 9 does not run in Internet Explorer 11); offered to evaluate Fluent UI 8; the user: "No, más
  bien quisiera que estandarices la librería que creaste por tu cuenta" and the clean-up of S8, then "terminas
  eso, yo creo que ya podemos pasar con despliegue de siguiente release". `dharness sync` (1.16.0) ran here:
  fallow reports 7 unused files, 39 unused exports, 53 unused type exports, 1 unused devDependency, 18
  functions above the complexity threshold, 0 duplicates; ESLint needs a TypeScript parser. Audit: e2e/mode.ts,
  space.ts, tracking.ts are experiments nothing ships or runs; `attr()` in src/ui/dom.ts has no caller; the
  domain imports upward (analysis, diagnostics, preferences from ../hub; results from ../flow); chips are
  built four ways and notices five; mountApp is 602 lines and createFlow 412.
- L26 (2026-12-16, evidence) T10. The dharness ESLint layer reported 682 errors once TypeScript parsed (316
  colocation, 352 JSDoc, 14 file length and unused variables); met in full, as in the hub: modules split into
  `x.ts` + `x.types.ts` + `x.constants.ts` + `x.helpers.ts`. Removed e2e/mode.ts, space.ts, tracking.ts and
  src/domain/suggestion.ts; `export` dropped from about 76 symbols; no suppression comment anywhere. Wire types
  moved down to src/domain (hubWire.types.ts, target.types.ts, item.types.ts); boundaries declared in
  .fallowrc.json. `mountApp` (602 lines) became appState/appActions/appFeedback/appSettings/appChrome/
  appViews/appDraw. Observed by the parent on the staged tree: 239 tests in 22 files, `dharness check` exit 0,
  `build:module` ES5. Tests changed only in import paths and a split of flow.test.ts (over 500 lines).
- L27 (2026-12-16, evidence) T11. Kit in src/ui/kit (button, chip, notice, switch, select, textarea, spinner,
  icon, dialog, dom), `createX(options)`; colours and sizes named once in kit/tokens.css and resolved at build
  with postcss-custom-properties; built CSS compared with 225ff8b rule by rule: 0 declarations changed, one
  rule added (.memory-text). fallow zone `kit` imports nothing. In Word 16.0.9126 with the kit build: a real
  analysis returned 6 suggestions (E:/vm/shots/ui12.png), clicking a card selects its text in the document
  and settings draws as before (E:/vm/shots/kit-sheet.png).
- L28 (2026-12-16, evidence) Released 0.1.1 stable (tag v0.1.1 on main, Release run 49962159771); hub catalog PR
  #104 merged, the published catalog lists stable 0.1.1 and all 8 entries verify. The test hub in the Word
  2016 machine updated to 0.1.1 by itself after a restart, and a real analysis with that published build
  returned 5 suggestions (E:/vm/shots/hub011.png, E:/vm/shots/ui15.png).
