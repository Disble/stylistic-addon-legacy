import { describe, expect, it } from 'vitest'
import { occurrencesMatch } from './occurrences'

describe('occurrencesMatch', () => {
  it('accepts the count taken at analysis time', () => {
    expect(occurrencesMatch(2, 2)).toBe(true)
  })

  it('refuses a different count, in either direction', () => {
    expect(occurrencesMatch(3, 2)).toBe(false)
    expect(occurrencesMatch(1, 2)).toBe(false)
    expect(occurrencesMatch(0, 1)).toBe(false)
  })

  it('does not guard a target without a count', () => {
    expect(occurrencesMatch(5, undefined)).toBe(true)
  })
})
