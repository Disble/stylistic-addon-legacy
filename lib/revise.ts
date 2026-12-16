import { bodyOf, buildPackage, W } from './package'
import { escapeText, serialize } from './xml'

export interface Meta {
  author: string
  date: string
  /** When given, the change is written inside a hidden content control with this tag, to find it again. */
  tag?: string
}

export class UnsupportedContent extends Error {
  constructor(message: string) {
    super(message)
    // IE11 has setPrototypeOf; the ES5 lib typings do not.
    ;(Object as unknown as { setPrototypeOf(o: object, p: object): void }).setPrototypeOf(this, UnsupportedContent.prototype)
    this.name = 'UnsupportedContent'
  }
}

interface Item {
  bookmark?: string
  run?: Element
}

const RUN_CHILDREN = ['rPr', 't', 'tab', 'br', 'noBreakHyphen']

function isElement(node: Node): node is Element {
  return node.nodeType === 1
}

function isW(el: Element, name: string): boolean {
  return el.localName === name && el.namespaceURI === W
}

function attribute(value: string): string {
  return escapeText(value).replace(/"/g, '&quot;')
}

function singleParagraph(rangeOoxml: string): Item[] {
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
  const items: Item[] = []
  let runs = 0
  for (let c = (paragraphs[0] as Element).firstChild; c; c = c.nextSibling) {
    if (!isElement(c) || isW(c, 'pPr') || isW(c, 'proofErr')) {
      continue
    }
    if (isW(c, 'bookmarkStart') || isW(c, 'bookmarkEnd')) {
      items.push({ bookmark: serialize(c) })
    } else if (isW(c, 'r')) {
      for (let k = c.firstChild; k; k = k.nextSibling) {
        if (isElement(k) && !(k.namespaceURI === W && RUN_CHILDREN.indexOf(k.localName) >= 0)) {
          throw new UnsupportedContent('Unsupported element in run: ' + k.nodeName)
        }
      }
      items.push({ run: c })
      runs++
    } else {
      throw new UnsupportedContent('Unsupported element in paragraph: ' + c.nodeName)
    }
  }
  if (runs === 0) {
    throw new UnsupportedContent('The range has no w:r runs')
  }
  return items
}

function rPrOf(run: Element): Element | null {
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
function insertedRPr(rPr: Element | null): string {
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

function attrs(meta: Meta): string {
  return ' w:author="' + attribute(meta.author) + '" w:date="' + attribute(meta.date) + '"'
}

// The control is part of the package on purpose: `range.insertContentControl()` leaves a trailing space of the
// range outside the control, and the change then lands beside that space instead of replacing it.
function tagged(content: string, meta: Meta): string {
  if (meta.tag === undefined) return content
  return (
    '<w:sdt><w:sdtPr><w:tag w:val="' + attribute(meta.tag) + '"/><w15:appearance w15:val="hidden"/></w:sdtPr><w:sdtContent>' +
    content +
    '</w:sdtContent></w:sdt>'
  )
}

function wrapComment(content: string, comment: string | undefined, meta: Meta): string {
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

export function replaceTracked(rangeOoxml: string, newText: string, meta: Meta, comment?: string): string {
  const items = singleParagraph(rangeOoxml)
  let bookmarks = ''
  let deleted = ''
  let firstRPr: Element | null = null
  let seenRun = false
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as Item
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

// Children that must precede the new property inside w:rPr (schema order).
const BEFORE: { [format: string]: string[] } = { b: ['rStyle', 'rFonts'], i: ['rStyle', 'rFonts', 'b', 'bCs'] }

export function formatTracked(rangeOoxml: string, format: 'bold' | 'italic', meta: Meta, comment?: string): string {
  const items = singleParagraph(rangeOoxml)
  const tag = format === 'bold' ? 'b' : 'i'
  let out = ''
  let changeId = 0
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as Item
    if (item.bookmark !== undefined) {
      out += item.bookmark
      continue
    }
    const run = item.run as Element
    const doc = run.ownerDocument
    const prefix = run.prefix ? run.prefix + ':' : ''
    let rPr = rPrOf(run)
    if (!rPr) {
      rPr = doc.createElementNS(W, prefix + 'rPr')
      run.insertBefore(rPr, run.firstChild)
    }
    const previous = doc.createElementNS(W, prefix + 'rPr')
    let hasTag = false
    for (let c = rPr.firstChild; c; c = c.nextSibling) {
      if (isElement(c) && isW(c, tag)) {
        hasTag = true
      }
      if (isElement(c) && !isW(c, 'rPrChange')) {
        previous.appendChild(c.cloneNode(true))
      }
    }
    for (let c = rPr.firstChild; c; ) {
      const next = c.nextSibling
      if (isElement(c) && isW(c, 'rPrChange')) {
        rPr.removeChild(c)
      }
      c = next
    }
    if (!hasTag) {
      const before = BEFORE[tag] as string[]
      let anchor = rPr.firstChild
      while (anchor && isElement(anchor) && before.indexOf(anchor.localName) >= 0) {
        anchor = anchor.nextSibling
      }
      rPr.insertBefore(doc.createElementNS(W, prefix + tag), anchor)
    }
    changeId++
    const change = doc.createElementNS(W, prefix + 'rPrChange')
    change.setAttributeNS(W, prefix + 'id', String(changeId))
    change.setAttributeNS(W, prefix + 'author', meta.author)
    change.setAttributeNS(W, prefix + 'date', meta.date)
    change.appendChild(previous)
    rPr.appendChild(change)
    out += serialize(run)
  }
  return wrapComment(out, comment, meta)
}

/** Tags the range under its control and, when `comment` is given, comments it; without one only the control is written. */
export function commentOn(rangeOoxml: string, comment: string | undefined, meta: Meta): string {
  const items = singleParagraph(rangeOoxml)
  let content = ''
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as Item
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
