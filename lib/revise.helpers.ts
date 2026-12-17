import { escapeText, serialize } from './xml'
import { bodyOf, buildPackage } from './package'
import { W } from './package.constants'
import { isElement, isW } from './dom.helpers'
import { UnsupportedContent } from './unsupportedContent'
import type { ParagraphPart, Meta } from './revise.types'
import { RUN_CHILDREN, BEFORE } from './revise.constants'

/** Escapes a value for an XML attribute. */
function attribute(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;')
}

/** The one paragraph of a range, or a refusal when it holds anything else. */
function onlyParagraph(rangeOoxml: string): Element {
  const body = bodyOf(rangeOoxml)
  const paragraphs: Element[] = []
  for (let c = body.firstChild; c; c = c.nextSibling) {
    if (!isElement(c) || isW(c, 'sectPr')) {
      continue
    }
    if (!isW(c, 'p')) {
      throw new UnsupportedContent('Unsupported element in range: ' + c.nodeName)
    }
    paragraphs.push(c)
  }
  if (paragraphs.length !== 1) {
    throw new UnsupportedContent('Expected exactly one w:p in the range, found ' + paragraphs.length)
  }
  return paragraphs[0] as Element
}

/** A run item, after checking that it holds nothing the library cannot copy. */
function checkedRun(run: Element): ParagraphPart {
  for (let k = run.firstChild; k; k = k.nextSibling) {
    if (isElement(k) && !(k.namespaceURI === W && RUN_CHILDREN.indexOf(k.localName) >= 0)) {
      throw new UnsupportedContent('Unsupported element in run: ' + k.nodeName)
    }
  }
  return { run: run }
}

/** The item a paragraph child stands for. */
function itemOf(c: Element): ParagraphPart {
  if (isW(c, 'bookmarkStart') || isW(c, 'bookmarkEnd')) return { bookmark: serialize(c) }
  if (isW(c, 'r')) return checkedRun(c)
  throw new UnsupportedContent('Unsupported element in paragraph: ' + c.nodeName)
}

/** The items of the single paragraph of a range, in order. */
export function singleParagraph(rangeOoxml: string): ParagraphPart[] {
  const items: ParagraphPart[] = []
  let runs = 0
  for (let c = onlyParagraph(rangeOoxml).firstChild; c; c = c.nextSibling) {
    if (!isElement(c) || isW(c, 'pPr') || isW(c, 'proofErr')) {
      continue
    }
    const item = itemOf(c)
    if (item.run) runs++
    items.push(item)
  }
  if (runs === 0) {
    throw new UnsupportedContent('The range has no w:r runs')
  }
  return items
}

/** The properties element of a run, if it has one. */
export function rPrOf(run: Element): Element | null {
  for (let c = run.firstChild; c; c = c.nextSibling) {
    if (isElement(c) && isW(c, 'rPr')) {
      return c
    }
  }
  return null
}

// The rPr for the inserted run: a copy of the first run's without w:rFonts (a real Word put whole
// changes in the Symbol font), or '' when nothing is left (a real Word silently dropped the package
// when the run carried an empty w:rPr).
/** The properties for the inserted run: a copy of the first run's without fonts, or nothing. */
export function insertedRPr(rPr: Element | null): string {
  if (!rPr) {
    return ''
  }
  const copy = rPr.cloneNode(true) as Element
  let kept = 0
  for (let c = copy.firstChild; c; ) {
    const next = c.nextSibling
    if (isElement(c) && isW(c, 'rFonts')) {
      copy.removeChild(c)
    } else if (isElement(c)) {
      kept++
    }
    c = next
  }
  return kept > 0 ? serialize(copy) : ''
}

/** The author and date attributes of a tracked change. */
export function attrs(meta: Meta): string {
  return ' w:author="' + attribute(meta.author) + '" w:date="' + attribute(meta.date) + '"'
}

// The control is part of the package on purpose: `range.insertContentControl()` leaves a trailing space of the
// range outside the control, and the change then lands beside that space instead of replacing it.
/** Wraps content in a hidden content control when the change carries a tag. */
function tagged(content: string, meta: Meta): string {
  if (meta.tag === undefined) return content
  return (
    '<w:sdt><w:sdtPr><w:tag w:val="' + attribute(meta.tag) + '"/><w15:appearance w15:val="hidden"/></w:sdtPr><w:sdtContent>' +
    content +
    '</w:sdtContent></w:sdt>'
  )
}

/** Builds the package, with the comment around the content when there is one. */
export function wrapComment(content: string, comment: string | undefined, meta: Meta): string {
  if (comment === undefined) {
    return buildPackage(tagged(content, meta))
  }
  const lines = comment.split('\n')
  let paragraphsXml = ''
  for (let i = 0; i < lines.length; i++) {
    paragraphsXml += '<w:p><w:r><w:t xml:space="preserve">' + escapeText(lines[i] as string) + '</w:t></w:r></w:p>'
  }
  const commentXml =
    '<w:comment w:id="0"' + attrs(meta) + ' w:initials="' + attribute(meta.author.charAt(0)) + '">' + paragraphsXml + '</w:comment>'
  return buildPackage(
    tagged('<w:commentRangeStart w:id="0"/>' + content + '<w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r>', meta),
    [commentXml]
  )
}

/** The run's properties, created in front of the run when it has none. */
function ensureRPr(run: Element, prefix: string): Element {
  let rPr = rPrOf(run)
  if (!rPr) {
    rPr = run.ownerDocument.createElementNS(W, prefix + 'rPr')
    run.insertBefore(rPr, run.firstChild)
  }
  return rPr
}

/** A copy of the properties as they were (without an earlier change record), and whether `tag` is already set. */
function previousProperties(rPr: Element, tag: string, prefix: string): { previous: Element; hasTag: boolean } {
  const previous = rPr.ownerDocument.createElementNS(W, prefix + 'rPr')
  let hasTag = false
  for (let c = rPr.firstChild; c; c = c.nextSibling) {
    if (isElement(c) && isW(c, tag)) {
      hasTag = true
    }
    if (isElement(c) && !isW(c, 'rPrChange')) {
      previous.appendChild(c.cloneNode(true))
    }
  }
  return { previous: previous, hasTag: hasTag }
}

/** Removes the property change records of a run. */
function dropPropertyChanges(rPr: Element): void {
  for (let c = rPr.firstChild; c; ) {
    const next = c.nextSibling
    if (isElement(c) && isW(c, 'rPrChange')) {
      rPr.removeChild(c)
    }
    c = next
  }
}

/** Adds the format element in the schema's order. */
function addFormat(rPr: Element, tag: string, prefix: string): void {
  const before = BEFORE[tag] as string[]
  let anchor = rPr.firstChild
  while (anchor && isElement(anchor) && before.indexOf(anchor.localName) >= 0) {
    anchor = anchor.nextSibling
  }
  rPr.insertBefore(rPr.ownerDocument.createElementNS(W, prefix + tag), anchor)
}

/** Sets the format on one run and records the properties it had as a tracked property change. */
export function formatRun(run: Element, tag: string, meta: Meta, changeId: number): string {
  const doc = run.ownerDocument
  const prefix = run.prefix ? run.prefix + ':' : ''
  const rPr = ensureRPr(run, prefix)
  const found = previousProperties(rPr, tag, prefix)
  dropPropertyChanges(rPr)
  if (!found.hasTag) addFormat(rPr, tag, prefix)
  const change = doc.createElementNS(W, prefix + 'rPrChange')
  change.setAttributeNS(W, prefix + 'id', String(changeId))
  change.setAttributeNS(W, prefix + 'author', meta.author)
  change.setAttributeNS(W, prefix + 'date', meta.date)
  change.appendChild(found.previous)
  rPr.appendChild(change)
  return serialize(run)
}