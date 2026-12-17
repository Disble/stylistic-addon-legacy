import { bodyOf } from './package'
import { W } from './package.constants'
import { leafText, isContainer } from './read.helpers'

/** The text of an element as the user sees it, deletions left out. */
export function shownText(node: Element): string {
  let out = ''
  for (let c = node.firstChild; c; c = c.nextSibling) {
    const leaf = leafText(c)
    if (leaf !== undefined) out += leaf
    else if (isContainer(c)) out += shownText(c as Element)
  }
  return out
}

/** The paragraphs of a package with their text as shown. */
export function paragraphs(ooxml: string): { text: string }[] {
  const ps = bodyOf(ooxml).getElementsByTagNameNS(W, 'p')
  const result: { text: string }[] = []
  for (let i = 0; i < ps.length; i++) {
    result.push({ text: shownText(ps[i] as Element) })
  }
  return result
}