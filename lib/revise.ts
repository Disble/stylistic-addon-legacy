import { serialize, escapeText } from './xml'
import type { Meta, ParagraphPart } from './revise.types'
import { singleParagraph, rPrOf, attrs, insertedRPr, wrapComment, formatRun } from './revise.helpers'

/** A package that deletes the range's text and inserts `newText` as tracked changes. */
export function replaceTracked(rangeOoxml: string, newText: string, meta: Meta, comment?: string): string {
  const items = singleParagraph(rangeOoxml)
  let bookmarks = ''
  let deleted = ''
  let firstRPr: Element | null = null
  let seenRun = false
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as ParagraphPart
    if (item.bookmark !== undefined) {
      bookmarks += item.bookmark
    } else {
      const run = item.run as Element
      if (!seenRun) {
        firstRPr = rPrOf(run)
        seenRun = true
      }
      deleted += serialize(run).replace(/<w:t(?=[\s/>])/g, '<w:delText').replace(/<\/w:t>/g, '</w:delText>')
    }
  }
  let out = bookmarks + '<w:del w:id="1"' + attrs(meta) + '>' + deleted + '</w:del>'
  if (newText !== '') {
    out +=
      '<w:ins w:id="2"' + attrs(meta) + '><w:r>' + insertedRPr(firstRPr) +
      '<w:t xml:space="preserve">' + escapeText(newText) + '</w:t></w:r></w:ins>'
  }
  return wrapComment(out, comment, meta)
}

/** A package that makes the range bold or italic as a tracked format change. */
export function formatTracked(rangeOoxml: string, format: 'bold' | 'italic', meta: Meta, comment?: string): string {
  const items = singleParagraph(rangeOoxml)
  const tag = format === 'bold' ? 'b' : 'i'
  let out = ''
  let changeId = 0
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as ParagraphPart
    if (item.bookmark !== undefined) {
      out += item.bookmark
    } else {
      changeId++
      out += formatRun(item.run as Element, tag, meta, changeId)
    }
  }
  return wrapComment(out, comment, meta)
}

/** Tags the range under its control and, when `comment` is given, comments it; without one only the control is written. */
export function commentOn(rangeOoxml: string, comment: string | undefined, meta: Meta): string {
  const items = singleParagraph(rangeOoxml)
  let content = ''
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as ParagraphPart
    content += item.bookmark !== undefined ? item.bookmark : serialize(item.run as Element)
  }
  return wrapComment(content, comment, meta)
}

/**
 * A comment anchored to a point, with no text inside its range. For a document with Track Changes on, where
 * re-inserting the commented text would itself be tracked as a replacement.
 */
export function commentAt(comment: string, meta: Meta): string {
  return wrapComment('', comment, { author: meta.author, date: meta.date })
}