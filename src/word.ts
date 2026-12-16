// The only file that talks to Office.js. It uses WordApi 1.1 calls alone: the paragraph collection, search,
// getOoxml, insertOoxml and content controls. Everything else is done on the XML by lib/.
import { paragraphs } from '../lib/read'
import { resolve } from '../lib/resolve'
import { commentAt, commentOn, formatTracked, replaceTracked } from '../lib/revise'
import type { Meta } from '../lib/revise'

/** Where a change goes: the n-th occurrence (from 0) of `text` in the paragraph at `paragraph`. */
export interface Target {
  paragraph: number
  text: string
  occurrence: number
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
  if (change.kind === 'comment') return commentOn(ooxml, change.comment || '', meta)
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
