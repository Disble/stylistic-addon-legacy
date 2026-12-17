import { isW } from './dom.helpers'
import { CONTAINERS } from './read.constants'

/** The text a leaf element stands for, or undefined when it is not one. */
export function leafText(node: Node): string | undefined {
  if (isW(node, 't')) return node.textContent || ''
  if (isW(node, 'tab')) return '\t'
  if (isW(node, 'br') || isW(node, 'cr')) return '\n'
  if (isW(node, 'noBreakHyphen')) return '‑'
  return undefined
}

/** Whether the element holds text of its own. */
export function isContainer(node: Node): boolean {
  for (let i = 0; i < CONTAINERS.length; i++) {
    if (isW(node, CONTAINERS[i] as string)) return true
  }
  return false
}