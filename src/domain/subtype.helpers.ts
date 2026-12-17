/** Whether `text` begins with `prefix`. */
export function startsWith(text: string, prefix: string): boolean {
  return text.slice(0, prefix.length) === prefix
}

/** Whether `text` ends with `suffix`. */
export function endsWith(text: string, suffix: string): boolean {
  return text.length >= suffix.length && text.slice(text.length - suffix.length) === suffix
}