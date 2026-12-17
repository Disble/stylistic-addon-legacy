# stylistic-addon-legacy

Stylistic for Word, for Word versions older than 2308 (Word 2016 and 2019). It talks to the same hub API as
the main add-in and marks suggestions as tracked changes and comments, using only what those Word versions
have: the WordApi 1.1 requirement set and an Internet Explorer 11 webview (ES5).

The hub offers this module only when the installed Word is too old for the main add-in.

## Build

```
bun install
bun run typecheck   # ES5 library, DOM and Promise typings only
bun run test
bun run lint        # ESLint (typescript-eslint and the dharness rules)
bun run build       # or: bun run build:module
```

`bun run build` writes `dist/taskpane.html`, `dist/taskpane.css`, `dist/taskpane.js` (one ES5 bundle, parsed as ES5
before it is accepted) and `dist/manifest.xml`, whose `<Version>` is the package version as `x.y.z.0`. `bun run build` (not `build:module`) also writes the in-Word check: `dist/e2e/e2e.js` and `dist/e2e/taskpane.html`.
Serve `dist/` from a server that answers `POST log` (each step of the check is posted there), sideload the page
in Word 2016 and read the result in the pane.

## Layout

Imports point one way: `lib` <- `domain` <- `hub`, `word` <- `flow` <- `ui` <- `taskpane` (declared as boundaries in
`.fallowrc.json`). Dead code, duplicates, complexity and boundaries are checked with `bunx fallow` and `dharness check`.

The generic widgets are in `src/ui/kit/` (see its README). Their styles and the names of colours, sizes and spacing are CSS files there;
`bun run build` joins them with `src/taskpane.css` and resolves the names (`postcss-custom-properties`), because Internet Explorer 11 has no CSS variables.
