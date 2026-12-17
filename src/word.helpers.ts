import type { Change } from './domain/target.types'
import { replaceTracked, commentOn, formatTracked, commentAt } from '../lib/revise'
import type { Meta } from '../lib/revise.types'

/** The package that makes the change. */
export function rewrite(ooxml: string, change: Change, meta: Meta): string {
  if (change.kind === 'replace') return replaceTracked(ooxml, change.text || '', meta, change.comment)
  if (change.kind === 'comment') return commentOn(ooxml, change.comment, meta)
  return formatTracked(ooxml, change.kind, meta, change.comment)
}

// With Track Changes on, Word tracks a package we insert as the user's own edit on top of the revisions in
// it. So there the edit is a plain one and Word does the tracking, under the user's name. A comment can then
// only sit at a point: re-inserting the commented text would be tracked as a replacement.
/** Makes the change as Word's own edit, for a document with Track Changes on. */
export function byWord(range: Word.Range, change: Change, meta: Meta): void {
  let marked = range
  if (change.kind === 'replace') marked = range.insertText(change.text || '', 'Replace')
  if (change.kind === 'bold') range.font.bold = true
  if (change.kind === 'italic') range.font.italic = true
  if (change.comment) marked.insertOoxml(commentAt(change.comment, meta), 'End')
}

/** A byte as two hexadecimal digits. */
function hex(byte: number): string {
  return (byte < 16 ? '0' : '') + byte.toString(16)
}

/** A random lower-case v4 UUID; Internet Explorer 11 has `msCrypto.getRandomValues`, not `randomUUID`. */
export function newUuid(): string {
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