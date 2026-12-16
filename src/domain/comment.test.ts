import { describe, expect, it } from 'vitest'
import { buildStylisticCommentContent } from './comment'

describe('buildStylisticCommentContent', () => {
  it('builds the persisted comment content shape', () => {
    expect(buildStylisticCommentContent('Claridad', 'Mas claro')).toBe('[Claridad]\nMas claro')
  })
})
