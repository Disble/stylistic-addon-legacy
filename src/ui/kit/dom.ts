import { SVG_NS } from './dom.constants'

/** Creates an element with a class and text. */
export function el(tag: string, className?: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** Creates an SVG element with attributes. */
export function svgEl(tag: string, attrs: { [name: string]: string | number }): SVGElement {
  const node = document.createElementNS(SVG_NS, tag) as SVGElement
  for (const name in attrs) node.setAttribute(name, String(attrs[name]))
  return node
}

/** Removes every child of a node. */
export function clear(node: Node): void {
  while (node.firstChild) node.removeChild(node.firstChild)
}

/** classList.toggle(x, bool) is not in IE11: add or remove by hand. */
export function setClass(node: Element, name: string, on: boolean): void {
  if (on) node.classList.add(name)
  else node.classList.remove(name)
}
