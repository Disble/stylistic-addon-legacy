/** Content the library does not rewrite: more than one paragraph, or elements it does not know. */
export class UnsupportedContent extends Error {
  constructor(message: string) {
    super(message)
    // IE11 has setPrototypeOf; the ES5 lib typings do not.
    ;(Object as unknown as { setPrototypeOf(o: object, p: object): void }).setPrototypeOf(this, UnsupportedContent.prototype)
    this.name = 'UnsupportedContent'
  }
}
