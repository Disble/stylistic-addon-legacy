import { describe, expect, it } from 'vitest'
import type { Item } from '../flow'
import {
  applyStatusMessage,
  bucketOf,
  buildChips,
  countBuckets,
  discardToastMessage,
  effectiveFilter,
  filterItems,
  groupOf,
  isReviewFinished,
  progressOf,
  returnToOrigin,
  sortByGroup,
  stripCopy,
  summaryText
} from './results'

function item(id: string, status: Item['status'], severity: string = 'low', reason?: string): Item {
  const out: Item = {
    suggestion: { id: id, context: 'c', anchor: id, justification: 'j', category: 'estilo', severity: severity as Item['suggestion']['severity'], type: 'track-change', suggestedText: 'x' },
    status: status,
    tag: 'stylistic:track-change:' + id
  }
  if (reason) out.reason = reason
  return out
}

const NONE = {}

describe('groups and buckets', () => {
  it('puts marked cards to review, settled ones among the reviewed and failed ones last', () => {
    const items = [item('f', 'failed'), item('a', 'accepted'), item('m', 'marked')]
    expect(items.map(groupOf)).toEqual(['failed', 'processed', 'active'])
    expect(sortByGroup(items, NONE).map(function (i) { return i.suggestion.id })).toEqual(['m', 'a', 'f'])
  })

  it('moves a card that Word has not confirmed among the reviewed, but keeps its severity chip', () => {
    const m = item('m', 'marked', 'high')
    expect(sortByGroup([m, item('n', 'marked')], { m: true }).map(function (i) { return i.suggestion.id })).toEqual(['n', 'm'])
    expect(bucketOf(m, { m: true })).toBe('high')
  })

  it('counts a card closed outside Stylistic as not applied, as the main add-in does', () => {
    expect(bucketOf(item('c', 'closed'), NONE)).toBe('failed')
    expect(bucketOf(item('a', 'accepted'), NONE)).toBe('accepted')
    expect(bucketOf(item('m', 'marked', 'medium'), NONE)).toBe('medium')
    expect(bucketOf(item('m', 'marked', 'odd'), NONE)).toBe('low')
  })
})

describe('chips', () => {
  const items = [item('a', 'marked', 'high'), item('b', 'marked', 'high'), item('c', 'accepted'), item('d', 'failed')]

  it('draws all, and only the buckets that hold something, with the count in the aria label', () => {
    const chips = buildChips(countBuckets(items, NONE), '')
    expect(chips.map(function (c) { return c.filter + ':' + c.count })).toEqual(['all:4', 'high:2', 'accepted:1', 'failed:1'])
    expect(chips[1]?.ariaLabel).toBe('Mostrar sugerencias de severidad alta (2)')
  })

  it('adds the progress sentence to the label of the all chip', () => {
    expect(buildChips(countBuckets(items, NONE), 'Te faltan 2.')[0]?.ariaLabel).toBe('Mostrar todas las sugerencias (4). Te faltan 2.')
  })

  it('filters by bucket, and falls back to all when the chosen one is empty', () => {
    expect(filterItems(items, 'high', NONE).length).toBe(2)
    expect(filterItems(items, 'all', NONE).length).toBe(4)
    expect(effectiveFilter('rejected', countBuckets(items, NONE))).toBe('all')
    expect(effectiveFilter('high', countBuckets(items, NONE))).toBe('high')
  })
})

describe('summaryText', () => {
  it('says how much is left', () => {
    const p = progressOf([item('a', 'marked'), item('b', 'accepted'), item('c', 'marked')], NONE, 0)
    expect(summaryText(p, false)).toBe('Te faltan 2 de 3 sugerencias aplicadas por revisar. 1 ya resuelta.')
  })

  it('says none was resolved yet, in the singular and with the selection scope', () => {
    expect(summaryText(progressOf([item('a', 'marked')], NONE, 0), true)).toBe('Sobre selección — Te faltan 1 de 1 sugerencia aplicada por revisar. Todavía no resolviste ninguna.')
  })

  it('says nothing is left, with the resolved count', () => {
    expect(summaryText(progressOf([item('a', 'accepted'), item('b', 'rejected')], NONE, 0), false)).toBe('Ya no te quedan sugerencias aplicadas por revisar. 2 ya resueltas.')
  })

  it('appends the failures and the chunk errors', () => {
    const p = progressOf([item('a', 'marked'), item('n', 'failed', 'low', 'not-found'), item('o', 'failed', 'low', 'conflict')], NONE, 2)
    expect(summaryText(p, false)).toBe(
      'Te faltan 1 de 1 sugerencia aplicada por revisar. Todavía no resolviste ninguna. 1 no encontrada(s) en el texto. 1 no pudo/pudieron aplicarse. 2 fragmento(s) con error.'
    )
  })

  it('says there is nothing applied', () => {
    expect(summaryText(progressOf([item('n', 'failed')], NONE, 0), false)).toBe('No hay sugerencias aplicadas para revisar. 1 no pudo/pudieron aplicarse.')
  })

  it('counts a card Word has not confirmed as still remaining', () => {
    expect(progressOf([item('a', 'accepted')], { a: true }, 0).remaining).toBe(1)
  })
})

describe('isReviewFinished', () => {
  it('is true when every card is settled, failed ones included, and there is at least one', () => {
    expect(isReviewFinished([item('a', 'accepted'), item('f', 'failed')], NONE)).toBe(true)
    expect(isReviewFinished([item('a', 'accepted'), item('m', 'marked')], NONE)).toBe(false)
    expect(isReviewFinished([item('a', 'accepted')], { a: true })).toBe(false)
    expect(isReviewFinished([], NONE)).toBe(false)
  })
})

describe('copy', () => {
  it('writes the strip with and without the profile sentence', () => {
    expect(stripCopy(1, undefined)).toEqual({ title: '1 cambio marcado en tu documento', note: 'Revísalos aquí o con el control de cambios de Word.' })
    expect(stripCopy(3, 'pending').note).toBe('Revísalos aquí o con el control de cambios de Word. Tu perfil de estilo se actualiza en segundo plano.')
    expect(stripCopy(3, 'updated').note).toContain('ya está al día.')
    expect(stripCopy(3, 'failed').note).toBe('Revísalos aquí o con el control de cambios de Word.')
  })

  it('writes the status bar message for each outcome', () => {
    expect(applyStatusMessage([item('a', 'marked')], false)).toBe('1 sugerencia(s) insertada(s) como Track Changes.')
    expect(applyStatusMessage([item('a', 'marked'), item('n', 'failed', 'low', 'not-found'), item('o', 'failed')], true)).toBe('1 aplicada(s), 1 no encontrada(s), 1 fallida(s) (selección).')
    expect(applyStatusMessage([item('n', 'failed')], false)).toBe('Ninguna sugerencia pudo aplicarse al documento actual.')
  })

  it('writes the discard toast', () => {
    expect(discardToastMessage(1)).toBe('1 sugerencia descartada')
    expect(discardToastMessage(3)).toBe('3 sugerencias descartadas')
  })
})

describe('returnToOrigin', () => {
  const items = [item('a', 'marked'), item('b', 'marked'), item('c', 'marked')]

  it('puts the card back before the nearest follower that is still there', () => {
    const moved = [items[1] as Item, items[2] as Item, items[0] as Item]
    expect(returnToOrigin(moved, 'a', ['b', 'c']).map(function (i) { return i.suggestion.id })).toEqual(['a', 'b', 'c'])
    expect(returnToOrigin([items[0] as Item, items[2] as Item], 'a', ['b', 'c']).map(function (i) { return i.suggestion.id })).toEqual(['a', 'c'])
  })

  it('puts it last when no follower remains', () => {
    expect(returnToOrigin([items[2] as Item, items[0] as Item], 'a', ['b']).map(function (i) { return i.suggestion.id })).toEqual(['c', 'a'])
  })
})
