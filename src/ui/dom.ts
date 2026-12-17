import { SVG_NS } from './dom.constants'
import type { ButtonOptions } from './dom.types'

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

/** A native button. `className` adds to `btn`; the appearance is one of primary, secondary, subtle. */
export function button(options: ButtonOptions): HTMLButtonElement {
  const node = el('button', 'btn' + (options.className ? ' ' + options.className : '')) as HTMLButtonElement
  node.setAttribute('type', 'button')
  if (options.ariaLabel) node.setAttribute('aria-label', options.ariaLabel)
  if (options.icon) node.appendChild(options.icon)
  if (options.label !== undefined) node.appendChild(el('span', 'btn-label', options.label))
  if (options.disabled) node.disabled = true
  node.addEventListener('click', function (event) {
    event.stopPropagation()
    options.onClick()
  })
  return node
}

/** A CSS-only spinner (a rotating border; the animation is in taskpane.css). */
export function spinner(small?: boolean): HTMLElement {
  return el('span', small ? 'spinner spinner-small' : 'spinner')
}