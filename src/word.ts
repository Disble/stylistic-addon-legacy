// The only file that talks to Office.js. It uses WordApi 1.1 calls alone: the paragraph collection, search,
// getOoxml, insertOoxml and content controls. Everything else is done on the XML by lib/.
import { paragraphs } from '../lib/read'
import { resolve } from '../lib/resolve'
import { AMBIGUOUS_MESSAGE } from './domain/address'
import { occurrencesMatch } from './domain/occurrences'
import { commentAt, commentOn, formatTracked, replaceTracked } from '../lib/revise'
import type { Meta } from '../lib/revise'

/** Where a change goes: the n-th occurrence (from 0) of `text` in the paragraph at `paragraph`. */
export interface Target {
  paragraph: number
  text: string
  occurrence: number
  /** How many hits of `text` the paragraph had when the analysis counted them; `apply` refuses any other count. */
  occurrences?: number
}

export interface Change {
  /** `replace` with an empty `text` deletes the target. */
  kind: 'replace' | 'bold' | 'italic' | 'comment'
  text?: string
  comment?: string
  /** Tag of the hidden content control left around the change, so it can be found again. */
  tag: string
}

export class TargetNotFound extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TargetNotFound'
    ;(Object as unknown as { setPrototypeOf(o: object, p: object): void }).setPrototypeOf(this, TargetNotFound.prototype)
  }
}

/** Word finds a different number of hits for the target than the analysis counted. */
export class AmbiguousTarget extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AmbiguousTarget'
    ;(Object as unknown as { setPrototypeOf(o: object, p: object): void }).setPrototypeOf(this, AmbiguousTarget.prototype)
  }
}

/** The document's paragraphs as the user sees them, deletions left out. */
export function readParagraphs(): Promise<string[]> {
  return Word.run(function (context) {
    const ooxml = context.document.body.getOoxml()
    return context.sync().then(function () {
      const found = paragraphs(ooxml.value)
      const texts: string[] = []
      for (let i = 0; i < found.length; i++) texts.push((found[i] as { text: string }).text)
      return texts
    })
  })
}

function rewrite(ooxml: string, change: Change, meta: Meta): string {
  if (change.kind === 'replace') return replaceTracked(ooxml, change.text || '', meta, change.comment)
  if (change.kind === 'comment') return commentOn(ooxml, change.comment, meta)
  return formatTracked(ooxml, change.kind, meta, change.comment)
}

/**
 * Whether Track Changes is on. WordApi 1.1 cannot read the mode and the body package does not carry it, so one
 * character is written at the end, looked at, and taken out; Word leaves no revision behind in either mode.
 */
export function isTrackingOn(): Promise<boolean> {
  return Word.run(function (context) {
    const mark = context.document.body.insertText('\u200B', 'End')
    const ooxml = mark.getOoxml()
    return context.sync().then(function () {
      const tracked = ooxml.value.indexOf('<w:ins ') >= 0
      mark.insertText('', 'Replace')
      return context.sync().then(function () {
        return tracked
      })
    })
  })
}

// With Track Changes on, Word tracks a package we insert as the user's own edit on top of the revisions in
// it. So there the edit is a plain one and Word does the tracking, under the user's name. A comment can then
// only sit at a point: re-inserting the commented text would be tracked as a replacement.
function byWord(range: Word.Range, change: Change, meta: Meta): void {
  let marked = range
  if (change.kind === 'replace') marked = range.insertText(change.text || '', 'Replace')
  if (change.kind === 'bold') range.font.bold = true
  if (change.kind === 'italic') range.font.italic = true
  if (change.comment) marked.insertOoxml(commentAt(change.comment, meta), 'End')
}

/**
 * Marks one change in the document. `tracked` is what isTrackingOn answered for this document. Rejects with
 * TargetNotFound or UnsupportedContent and changes nothing.
 */
export function apply(target: Target, change: Change, meta: Meta, tracked: boolean): Promise<void> {
  return Word.run(function (context) {
    const all = context.document.body.paragraphs
    context.load(all, 'items')
    return context.sync().then(function () {
      const paragraph = all.items[target.paragraph]
      if (!paragraph) throw new TargetNotFound('The document has no paragraph ' + target.paragraph)
      const hits = paragraph.search(target.text, { matchCase: true })
      context.load(hits, 'items')
      return context.sync().then(function () {
        if (!occurrencesMatch(hits.items.length, target.occurrences)) throw new AmbiguousTarget(AMBIGUOUS_MESSAGE)
        const range = hits.items[target.occurrence]
        if (!range) throw new TargetNotFound('Found ' + hits.items.length + ' of "' + target.text + '"')
        if (tracked) {
          byWord(range, change, meta)
          return context.sync()
        }
        const ooxml = range.getOoxml()
        return context.sync().then(function () {
          range.insertOoxml(rewrite(ooxml.value, change, { author: meta.author, date: meta.date, tag: change.tag }), 'Replace')
          return context.sync()
        })
      })
    })
  })
}

/** Accepts or rejects the change left under `tag`, then removes its content control, keeping the text. */
export function resolveChange(tag: string, action: 'accept' | 'reject'): Promise<void> {
  return Word.run(function (context) {
    const controls = context.document.contentControls
    context.load(controls, 'items/tag')
    return context.sync().then(function () {
      let control: Word.ContentControl | undefined
      for (let i = 0; i < controls.items.length; i++) {
        const item = controls.items[i] as Word.ContentControl
        if (item.tag === tag) control = item
      }
      if (!control) throw new TargetNotFound('No change is marked ' + tag)
      const found = control
      const ooxml = found.getOoxml()
      return context.sync().then(function () {
        found.insertOoxml(resolve(ooxml.value, action), 'Replace')
        return context.sync().then(function () {
          found.delete(true)
          return context.sync()
        })
      })
    })
  })
}

// Title and Heading styles are not indented text. WordApi 1.1 has only the style's name (the built-in id is 1.3),
// and Word gives it in the interface language, so the English and Spanish names are both read.
const HEADING_STYLE = /^(title|heading\s*\d+|t[ií]tulo(\s*\d+)?)$/i

/** The body's paragraphs in order, with whether the analysis text marks them as indented. */
export function readDocument(): Promise<{ text: string; indented: boolean }[]> {
  return Word.run(function (context) {
    const body = context.document.body
    const ooxml = body.getOoxml()
    const all = body.paragraphs
    context.load(all, 'firstLineIndent,leftIndent,style')
    return context.sync().then(function () {
      const found = paragraphs(ooxml.value)
      // Word ends the body package with one empty paragraph the document does not have (seen in Word 16.0.9126).
      if (found.length === all.items.length + 1 && (found[found.length - 1] as { text: string }).text === '') found.pop()
      if (found.length !== all.items.length) {
        throw new Error('El documento tiene contenido que esta versión no puede ubicar con seguridad (' + found.length + ' párrafos leídos, ' + all.items.length + ' en Word).')
      }
      const result: { text: string; indented: boolean }[] = []
      for (let i = 0; i < found.length; i++) {
        const item = all.items[i] as Word.Paragraph
        const indented = (item.firstLineIndent > 0 || item.leftIndent > 0) && !HEADING_STYLE.test(item.style || '')
        result.push({ text: (found[i] as { text: string }).text, indented: indented })
      }
      return result
    })
  })
}

/**
 * The body paragraphs a non-blank selection touches (whole paragraphs, as the main add-in analyses them), or
 * undefined when the selection is blank. WordApi 1.1 cannot say where a range sits in the body (that is
 * `Range.compareLocationWith`, 1.3), so a zero-width space is written at the selection's start, the paragraph
 * that gained it is looked up in the body, and the character is taken out again, as isTrackingOn does.
 */
export function readSelection(): Promise<{ first: number; count: number } | undefined> {
  return Word.run(function (context) {
    const selection = context.document.getSelection()
    selection.load('text')
    const touched = selection.paragraphs
    context.load(touched, 'items')
    const body = context.document.body.paragraphs
    context.load(body, 'items/text')
    return context.sync().then(function () {
      if (selection.text.replace(/^\s+|\s+$/g, '').length === 0) return undefined
      const before: string[] = []
      for (let i = 0; i < body.items.length; i++) before.push((body.items[i] as Word.Paragraph).text)
      const count = touched.items.length
      const marker = selection.insertText('\u200B', 'Start')
      const after = context.document.body.paragraphs
      context.load(after, 'items/text')
      return context.sync().then(function () {
        let first = -1
        for (let i = 0; i < after.items.length; i++) {
          if ((after.items[i] as Word.Paragraph).text !== before[i]) {
            first = i
            break
          }
        }
        marker.insertText('', 'Replace')
        return context.sync().then(function () {
          if (first < 0) throw new Error('No se pudo ubicar la selección en el documento.')
          return { first: first, count: count }
        })
      })
    })
  })
}

/** The Word that takes an apply-failure report: Office's own diagnostics, or unknown labels when it is not ready. */
export function hostInfo(): { platform: string; version: string } {
  try {
    const diagnostics = Office.context.diagnostics
    return { platform: String(diagnostics.platform), version: String(diagnostics.version) }
  } catch (error) {
    return { platform: 'unknown', version: 'unknown' }
  }
}

/**
 * Where the per-user preferences are kept. The main add-in uses OfficeRuntime.storage, which needs the shared
 * runtime Word 2016 does not have; here it is the webview's localStorage, and the Office document settings when
 * that is blocked (then the choice is per document).
 */
export function preferenceStorage(): { get(key: string): string | undefined; set(key: string, value: string): void } {
  function local(): Storage | undefined {
    try {
      const storage = window.localStorage
      storage.setItem('stylistic.probe', '1')
      storage.removeItem('stylistic.probe')
      return storage
    } catch (error) {
      return undefined
    }
  }
  return {
    get: function (key) {
      const storage = local()
      if (storage) {
        const value = storage.getItem(key)
        return value === null ? undefined : value
      }
      const saved = Office.context.document.settings.get(key)
      return typeof saved === 'string' ? saved : undefined
    },
    set: function (key, value) {
      const storage = local()
      if (storage) {
        storage.setItem(key, value)
        return
      }
      Office.context.document.settings.set(key, value)
      Office.context.document.settings.saveAsync(function () {
        // A failed save leaves the value for this session only; there is nothing else to do about it.
      })
    }
  }
}

const DOCUMENT_UUID_KEY = 'stylistic.document.uuid.v1'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function hex(byte: number): string {
  return (byte < 16 ? '0' : '') + byte.toString(16)
}

/** A random lower-case v4 UUID; Internet Explorer 11 has `msCrypto.getRandomValues`, not `randomUUID`. */
function newUuid(): string {
  const w = window as unknown as { crypto?: Crypto; msCrypto?: Crypto }
  const source = w.crypto || w.msCrypto
  if (!source || typeof source.getRandomValues !== 'function') {
    throw new Error('No hay una API criptográfica disponible para generar documentUuid.')
  }
  const bytes = source.getRandomValues(new Uint8Array(16))
  bytes[6] = ((bytes[6] as number) & 0x0f) | 0x40
  bytes[8] = ((bytes[8] as number) & 0x3f) | 0x80
  const parts: string[] = []
  for (let i = 0; i < 16; i++) parts.push(hex(bytes[i] as number))
  return parts.slice(0, 4).join('') + '-' + parts.slice(4, 6).join('') + '-' + parts.slice(6, 8).join('') + '-' + parts.slice(8, 10).join('') + '-' + parts.slice(10, 16).join('')
}

/** The document's stable id: the Office setting when it is a UUID, else a new one saved before it is returned. */
export function documentId(): Promise<string> {
  return new Promise<string>(function (resolve, reject) {
    const settings = Office.context.document.settings
    if (!settings) {
      reject(new Error('Tu versión de Office no soporta la identidad persistida de documento para Stylistic.'))
      return
    }
    const saved = settings.get(DOCUMENT_UUID_KEY)
    const trimmed = typeof saved === 'string' ? saved.replace(/^\s+|\s+$/g, '') : ''
    if (UUID_PATTERN.test(trimmed)) {
      resolve(trimmed)
      return
    }
    let id: string
    try {
      id = newUuid()
    } catch (error) {
      reject(error)
      return
    }
    settings.set(DOCUMENT_UUID_KEY, id)
    settings.saveAsync(function (result) {
      if (result.status === Office.AsyncResultStatus.Succeeded) resolve(id)
      else reject(new Error((result.error && result.error.message) || 'No se pudo persistir el documentUuid en la configuración del documento.'))
    })
  })
}

const WORD_EXTENSION = /\.(docx|docm|doc|dotx|dotm|dot|rtf|odt)$/i
const URL_WITH_SCHEME = /^[a-z][a-z\d+.-]*:\/\//i

/** The file name without its Word extension; undefined for a document that was never saved. */
export function documentTitle(): string | undefined {
  const location = Office.context.document.url
  if (!location) return undefined
  const isUrl = URL_WITH_SCHEME.test(location)
  const path = isUrl ? (location.split(/[?#]/)[0] as string) : location
  let name = path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)
  if (isUrl) {
    try {
      name = decodeURIComponent(name)
    } catch (error) {
      return undefined
    }
  }
  if (!WORD_EXTENSION.test(name)) return undefined
  const title = name.replace(WORD_EXTENSION, '').replace(/^\s+|\s+$/g, '')
  return title.length > 0 ? title : undefined
}

/** Selects the change: its content control when it has one, else the target's hit. Rejects with TargetNotFound when neither exists, so the card can say so. */
export function reveal(tag: string, target: Target): Promise<void> {
  return Word.run(function (context) {
    const controls = context.document.contentControls
    context.load(controls, 'items/tag')
    return context.sync().then(function () {
      for (let i = 0; i < controls.items.length; i++) {
        const control = controls.items[i] as Word.ContentControl
        if (control.tag === tag) {
          control.select()
          return context.sync()
        }
      }
      const all = context.document.body.paragraphs
      context.load(all, 'items')
      return context.sync().then(function () {
        const paragraph = all.items[target.paragraph]
        if (!paragraph) throw new TargetNotFound('The document has no paragraph ' + target.paragraph)
        const hits = paragraph.search(target.text, { matchCase: true })
        context.load(hits, 'items')
        return context.sync().then(function () {
          const range = hits.items[target.occurrence]
          if (!range) throw new TargetNotFound('Found ' + hits.items.length + ' of "' + target.text + '"')
          range.select()
          return context.sync()
        })
      })
    })
  })
}

const LEDGER_KEY = 'stylistic.review-ledger.v1'

/**
 * The review ledger travels with the .docx, in the document's own settings (the main add-in uses a custom XML
 * part, which is WordApi 1.4). Written, needs Word.
 */
export function loadLedger(): Promise<string | undefined> {
  const saved = Office.context.document.settings.get(LEDGER_KEY)
  return Promise.resolve(typeof saved === 'string' ? saved : undefined)
}

export function saveLedger(text: string): Promise<void> {
  return new Promise<void>(function (resolve, reject) {
    const settings = Office.context.document.settings
    if (text === '') settings.remove(LEDGER_KEY)
    else settings.set(LEDGER_KEY, text)
    settings.saveAsync(function (result) {
      if (result.status === Office.AsyncResultStatus.Succeeded) resolve()
      else reject(new Error(result.error ? result.error.message : 'No se pudo guardar el historial de la revisión.'))
    })
  })
}

/** The tags of the content controls in the document: which marks Word still holds. Written, needs Word. */
export function listControlTags(): Promise<string[]> {
  return Word.run(function (context) {
    const controls = context.document.contentControls
    context.load(controls, 'items/tag')
    return context.sync().then(function () {
      const tags: string[] = []
      for (let i = 0; i < controls.items.length; i++) tags.push((controls.items[i] as Word.ContentControl).tag)
      return tags
    })
  })
}

/**
 * Calls back with the selected text now and whenever the selection changes (the preview of the main add-in).
 * Office's Common API, not WordApi, so it needs nothing above 1.1. Written, needs Word.
 */
export function watchSelection(callback: (text: string) => void): void {
  function read(): void {
    Office.context.document.getSelectedDataAsync(Office.CoercionType.Text, function (result) {
      callback(result.status === Office.AsyncResultStatus.Succeeded && typeof result.value === 'string' ? result.value : '')
    })
  }
  try {
    Office.context.document.addHandlerAsync(Office.EventType.DocumentSelectionChanged, read, function () {
      read()
    })
  } catch (error) {
    // Without the event the preview simply never shows.
  }
}
