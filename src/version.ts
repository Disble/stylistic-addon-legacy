import { version } from '../package.json'

/** The version this module was built as: what an apply-failure report tells the hub. */
export function addinVersion(): string {
  return version
}
