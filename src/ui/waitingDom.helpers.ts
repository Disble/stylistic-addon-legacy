/** A number rounded to two decimals, for style values. */
export function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** A length in css pixels, rounded to two decimals. */
export function px(value: number): string {
  return round(value) + 'px'
}

/** Sets the text of `node` only when it differs, so an unchanged screen is not touched. */
export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text
}

/** Takes `node` out of the document when it is in it. */
export function removeNode(node: HTMLElement | undefined): void {
  if (node && node.parentNode) node.parentNode.removeChild(node)
}
