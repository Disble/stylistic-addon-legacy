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
bun run build       # or: bun run build:module
```

`bun run build` writes `dist/taskpane.html`, `dist/taskpane.css`, `dist/taskpane.js` (one ES5 bundle, parsed as ES5
before it is accepted) and `dist/manifest.xml`, whose `<Version>` is the package version as `x.y.z.0`. The `e2e/`
bundles are built next to them under `dist/e2e/`.
