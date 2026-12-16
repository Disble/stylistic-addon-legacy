// TypeScript lowers the source to ES5, esbuild only joins the files: esbuild cannot lower to ES5 itself.
// The bundle is then parsed as ES5, so anything Internet Explorer 11 cannot read fails the build here.
import { $ } from 'bun'
import { parse } from 'acorn'
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

// `--module` builds only what ships in the signed module; without it the in-Word test pages are built too.
const moduleOnly = process.argv.includes('--module')
const all: Record<string, string> = {
  'dist/taskpane.js': '.build/src/taskpane.js',
  'dist/e2e/e2e.js': '.build/e2e/e2e.js',
  'dist/e2e/space.js': '.build/e2e/space.js',
  'dist/e2e/tracking.js': '.build/e2e/tracking.js',
  'dist/e2e/mode.js': '.build/e2e/mode.js'
}

const entries = moduleOnly ? { 'dist/taskpane.js': all['dist/taskpane.js'] as string } : all

rmSync('.build', { recursive: true, force: true })
rmSync('dist', { recursive: true, force: true })
await $`bunx tsc --noEmit false --outDir .build --rootDir .`
for (const [outfile, entry] of Object.entries(entries)) {
  mkdirSync(outfile.slice(0, outfile.lastIndexOf('/')), { recursive: true })
  await build({ entryPoints: [entry], outfile, bundle: true, format: 'iife', target: 'es5', minify: false })
  parse(readFileSync(outfile, 'utf8'), { ecmaVersion: 5 })
  console.log(`${outfile} is ES5`)
}

// The page, its styles and the manifest ship next to the bundle. The manifest takes the package version as the
// four numbers Office wants: x.y.z becomes x.y.z.0 and x.y.z-beta.N becomes x.y.z.N (as the main add-in does).
copyFileSync('src/taskpane.html', 'dist/taskpane.html')
copyFileSync('src/taskpane.css', 'dist/taskpane.css')
// The ribbon button's function file and icons (the main add-in's icons).
copyFileSync('src/commands.html', 'dist/commands.html')
mkdirSync('dist/assets', { recursive: true })
for (const size of [16, 32, 64, 80]) copyFileSync(`assets/icon-${size}.png`, `dist/assets/icon-${size}.png`)
const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version
const parts = /^(\d+\.\d+\.\d+)(?:-beta\.([1-9]\d*))?$/.exec(version)
if (!parts) throw new Error(`package.json version "${version}" must be x.y.z or x.y.z-beta.N with N >= 1`)
const manifestVersion = `${parts[1]}.${parts[2] ?? '0'}`
const manifest = readFileSync('manifest.xml', 'utf8').replace(/<Version>[^<]*<\/Version>/, `<Version>${manifestVersion}</Version>`)
writeFileSync('dist/manifest.xml', manifest)
console.log(`dist/manifest.xml is version ${manifestVersion}`)
