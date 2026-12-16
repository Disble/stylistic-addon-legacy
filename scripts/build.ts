// TypeScript lowers the source to ES5, esbuild only joins the files: esbuild cannot lower to ES5 itself.
// The bundle is then parsed as ES5, so anything Internet Explorer 11 cannot read fails the build here.
import { $ } from 'bun'
import { parse } from 'acorn'
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

const entries: Record<string, string> = {
  'dist/taskpane.js': '.build/src/taskpane.js',
  'dist/e2e/e2e.js': '.build/e2e/e2e.js',
  'dist/e2e/space.js': '.build/e2e/space.js',
  'dist/e2e/tracking.js': '.build/e2e/tracking.js',
  'dist/e2e/mode.js': '.build/e2e/mode.js'
}

rmSync('.build', { recursive: true, force: true })
await $`bunx tsc --noEmit false --outDir .build --rootDir .`
for (const [outfile, entry] of Object.entries(entries)) {
  mkdirSync(outfile.slice(0, outfile.lastIndexOf('/')), { recursive: true })
  await build({ entryPoints: [entry], outfile, bundle: true, format: 'iife', target: 'es5', minify: false })
  parse(readFileSync(outfile, 'utf8'), { ecmaVersion: 5 })
  console.log(`${outfile} is ES5`)
}

// The page, its styles and the manifest ship next to the bundle. The manifest's version is the package's: x.y.z becomes x.y.z.0.
copyFileSync('src/taskpane.html', 'dist/taskpane.html')
copyFileSync('src/taskpane.css', 'dist/taskpane.css')
const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version
const manifest = readFileSync('manifest.xml', 'utf8').replace(/<Version>[^<]*<\/Version>/, `<Version>${version}.0</Version>`)
writeFileSync('dist/manifest.xml', manifest)
console.log(`dist/manifest.xml is version ${version}.0`)
