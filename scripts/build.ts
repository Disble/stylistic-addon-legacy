// TypeScript lowers the source to ES5, esbuild only joins the files: esbuild cannot lower to ES5 itself.
// The bundle is then parsed as ES5, so anything Internet Explorer 11 cannot read fails the build here.
import { $ } from 'bun'
import { parse } from 'acorn'
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'

/** Bundles each entry as one ES5 script and fails the build when IE11 could not read it. */
export async function bundle(entries: Record<string, string>): Promise<void> {
  for (const [outfile, entry] of Object.entries(entries)) {
    mkdirSync(outfile.slice(0, outfile.lastIndexOf('/')), { recursive: true })
    await build({ entryPoints: [entry], outfile, bundle: true, format: 'iife', target: 'es5', minify: false })
    parse(readFileSync(outfile, 'utf8'), { ecmaVersion: 5 })
    console.log(`${outfile} is ES5`)
  }
}

/** Copies the page, its styles, the ribbon function file and the icons next to the bundle. */
export function copyStatic(moduleOnly: boolean): void {
  copyFileSync('src/taskpane.html', 'dist/taskpane.html')
  copyFileSync('src/taskpane.css', 'dist/taskpane.css')
  copyFileSync('src/commands.html', 'dist/commands.html')
  if (!moduleOnly) copyFileSync('e2e/taskpane.html', 'dist/e2e/taskpane.html')
  mkdirSync('dist/assets', { recursive: true })
  for (const size of [16, 32, 64, 80]) copyFileSync(`assets/icon-${size}.png`, `dist/assets/icon-${size}.png`)
}

/** The manifest takes the package version as the four numbers Office wants: x.y.z becomes x.y.z.0 and x.y.z-beta.N becomes x.y.z.N. */
export function manifestVersionOf(version: string): string {
  const parts = /^(\d+\.\d+\.\d+)(?:-beta\.([1-9]\d*))?$/.exec(version)
  if (!parts) throw new Error(`package.json version "${version}" must be x.y.z or x.y.z-beta.N with N >= 1`)
  return `${parts[1]}.${parts[2] ?? '0'}`
}

/** Writes the manifest with the version of the package. */
export function writeManifest(): void {
  const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version
  const manifestVersion = manifestVersionOf(version)
  const manifest = readFileSync('manifest.xml', 'utf8').replace(/<Version>[^<]*<\/Version>/, `<Version>${manifestVersion}</Version>`)
  writeFileSync('dist/manifest.xml', manifest)
  console.log(`dist/manifest.xml is version ${manifestVersion}`)
}

/** Builds the pane into `dist/`; `--module` builds only what ships in the signed module, without the in-Word test pages. */
export async function main(): Promise<void> {
  const moduleOnly = process.argv.includes('--module')
  const pane = { 'dist/taskpane.js': '.build/src/taskpane.js' }
  const entries = moduleOnly ? pane : { ...pane, 'dist/e2e/e2e.js': '.build/e2e/e2e.js' }
  rmSync('.build', { recursive: true, force: true })
  rmSync('dist', { recursive: true, force: true })
  await $`bunx tsc --noEmit false --outDir .build --rootDir .`
  await bundle(entries)
  copyStatic(moduleOnly)
  writeManifest()
}

await main()
