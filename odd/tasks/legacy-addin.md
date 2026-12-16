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

## Tasks

- [x] T1 (S1, S4) Library core: flat OPC package reader and writer, paragraph text as shown, target location. delegated (context backstop). Commit 1 below; proof L7.
- [x] T2 (S2, S4) Tracked replace, delete, insert and bold or italic on a located target. delegated with T1. Proof L7.
- [x] T3 (S3, S4) Comment on a target. delegated with T1. Proof L7. Listing and deleting comments moved to T4.
- [ ] T4 (S4) List tracked changes; accept or reject one. inline.
- [ ] T5 (S1, S5) Task pane: hub client over XMLHttpRequest, analyze, poll, mark, results list. inline.
- [ ] T6 (S6) Build that meets the hub's add-in contract; signed module release. inline.
- [ ] T7 (S6) Hub: offer this module instead of refusing when Word is older than 2308. inline, hub repo.
- [ ] T8 (S5) Remaining parity with the main add-in, listed after T5 from what is still missing.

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
