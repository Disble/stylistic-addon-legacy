// What the results screen derives from the flow's items: groups, chips, counts and the sentences the main add-in
// writes about them (ResultsPanelStore, ResultsSummaryChips, SuggestionProgressSummary, ResultsSummaryStrip).
import type { Item } from '../flow'

export type CardGroup = 'active' | 'processed' | 'failed'
export type Filter = 'all' | 'high' | 'medium' | 'low' | 'accepted' | 'rejected' | 'failed'
export type Tone = 'neutral' | 'danger' | 'warning' | 'brand' | 'success'

export const GROUP_LABELS: { [group: string]: string } = { active: 'Por revisar', processed: 'Revisadas', failed: 'No aplicadas' }
export const GROUP_ORDER: CardGroup[] = ['active', 'processed', 'failed']
export const NO_RESULTS_MESSAGE = 'No hay sugerencias para mostrar.'
export const NO_RESULTS_IN_FILTER_MESSAGE = 'Sin sugerencias en este filtro.'

export function groupOf(item: Item): CardGroup {
  if (item.status === 'failed') return 'failed'
  if (item.status === 'accepted' || item.status === 'rejected' || item.status === 'closed') return 'processed'
  return 'active'
}

/** `resolving` holds the cards whose resolution Word has not confirmed yet: they already sit among the reviewed. */
export function groupOfCard(item: Item, resolving: { [id: string]: boolean }): CardGroup {
  return resolving[item.suggestion.id] ? 'processed' : groupOf(item)
}

/** Orders cards by group, keeping each group's own order. */
export function sortByGroup(items: Item[], resolving: { [id: string]: boolean }): Item[] {
  const out: Item[] = []
  for (let g = 0; g < GROUP_ORDER.length; g++) {
    for (let i = 0; i < items.length; i++) if (groupOfCard(items[i] as Item, resolving) === GROUP_ORDER[g]) out.push(items[i] as Item)
  }
  return out
}

/** The chip bucket a card counts in. A card Word has not confirmed keeps its severity. */
export function bucketOf(item: Item, resolving: { [id: string]: boolean }): Filter {
  if (item.status === 'failed') return 'failed'
  if (resolving[item.suggestion.id]) return severityBucket(item)
  if (item.status === 'accepted') return 'accepted'
  if (item.status === 'rejected') return 'rejected'
  if (item.status === 'closed') return 'failed'
  return severityBucket(item)
}

function severityBucket(item: Item): Filter {
  const severity = item.suggestion.severity
  return severity === 'high' || severity === 'medium' ? severity : 'low'
}

export interface ChipSpec {
  filter: Filter
  label: string
  tone: Tone
  ariaPrefix: string
}

export const CHIP_SPECS: ChipSpec[] = [
  { filter: 'all', label: 'Todas', tone: 'neutral', ariaPrefix: 'Mostrar todas las sugerencias' },
  { filter: 'high', label: 'Alta', tone: 'danger', ariaPrefix: 'Mostrar sugerencias de severidad alta' },
  { filter: 'medium', label: 'Media', tone: 'warning', ariaPrefix: 'Mostrar sugerencias de severidad media' },
  { filter: 'low', label: 'Baja', tone: 'brand', ariaPrefix: 'Mostrar sugerencias de severidad baja' },
  { filter: 'accepted', label: 'Aceptadas', tone: 'success', ariaPrefix: 'Mostrar sugerencias aceptadas' },
  { filter: 'rejected', label: 'Rechazadas', tone: 'neutral', ariaPrefix: 'Mostrar sugerencias rechazadas' },
  { filter: 'failed', label: 'No aplicadas', tone: 'warning', ariaPrefix: 'Mostrar sugerencias no aplicadas' }
]

export interface Chip {
  filter: Filter
  label: string
  count: number
  ariaLabel: string
  tone: Tone
}

export function countBuckets(items: Item[], resolving: { [id: string]: boolean }): { [filter: string]: number } {
  const counts: { [filter: string]: number } = { all: items.length, high: 0, medium: 0, low: 0, accepted: 0, rejected: 0, failed: 0 }
  for (let i = 0; i < items.length; i++) counts[bucketOf(items[i] as Item, resolving)] = (counts[bucketOf(items[i] as Item, resolving)] || 0) + 1
  return counts
}

/** The chips to draw: "all" always, the others only while their bucket holds something. */
export function buildChips(counts: { [filter: string]: number }, summary: string): Chip[] {
  const chips: Chip[] = []
  for (let i = 0; i < CHIP_SPECS.length; i++) {
    const spec = CHIP_SPECS[i] as ChipSpec
    const count = counts[spec.filter] || 0
    if (spec.filter !== 'all' && count === 0) continue
    // The "all" chip also carries the progress sentence: a screen reader reads where the review stands.
    const base = spec.ariaPrefix + ' (' + count + ')'
    chips.push({ filter: spec.filter, label: spec.label, count: count, ariaLabel: spec.filter === 'all' && summary ? base + '. ' + summary : base, tone: spec.tone })
  }
  return chips
}

export function filterItems(items: Item[], filter: Filter, resolving: { [id: string]: boolean }): Item[] {
  if (filter === 'all') return items
  return items.filter(function (item) {
    return bucketOf(item, resolving) === filter
  })
}

/** An empty filter falls back to "all", so the user is never left looking at a chip that no longer exists. */
export function effectiveFilter(filter: Filter, counts: { [filter: string]: number }): Filter {
  return filter === 'all' || (counts[filter] || 0) > 0 ? filter : 'all'
}

function plural(count: number, singular: string, many: string): string {
  return count === 1 ? singular : many
}

export interface Progress {
  applied: number
  resolved: number
  remaining: number
  notFound: number
  failedOther: number
  chunkErrors: number
}

/** The progress of the review over the items: applied are the ones that reached Word. */
export function progressOf(items: Item[], resolving: { [id: string]: boolean }, chunkErrors: number): Progress {
  const progress: Progress = { applied: 0, resolved: 0, remaining: 0, notFound: 0, failedOther: 0, chunkErrors: chunkErrors }
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as Item
    if (item.status === 'failed') {
      if (item.reason === 'not-found') progress.notFound++
      else progress.failedOther++
      continue
    }
    progress.applied++
    if (!resolving[item.suggestion.id] && (item.status === 'accepted' || item.status === 'rejected' || item.status === 'closed')) progress.resolved++
    else progress.remaining++
  }
  return progress
}

/** The sentence under the chips: how much review work remains (buildSuggestionProgressSummaryText). */
export function summaryText(progress: Progress, isSelection: boolean): string {
  const scope = isSelection ? 'Sobre selección — ' : ''
  let text: string
  if (progress.applied === 0) {
    text = scope + 'No hay sugerencias aplicadas para revisar.'
  } else if (progress.remaining === 0) {
    text = scope + 'Ya no te quedan sugerencias aplicadas por revisar.'
    if (progress.resolved > 0) text += ' ' + progress.resolved + ' ' + plural(progress.resolved, 'ya resuelta.', 'ya resueltas.')
  } else {
    const resolved =
      progress.resolved === 0 ? 'Todavía no resolviste ninguna.' : progress.resolved + ' ' + plural(progress.resolved, 'ya resuelta.', 'ya resueltas.')
    text =
      scope + 'Te faltan ' + progress.remaining + ' de ' + progress.applied + ' ' + plural(progress.applied, 'sugerencia aplicada', 'sugerencias aplicadas') + ' por revisar. ' + resolved
  }
  if (progress.notFound > 0) text += ' ' + progress.notFound + ' no encontrada(s) en el texto.'
  if (progress.failedOther > 0) text += ' ' + progress.failedOther + ' no pudo/pudieron aplicarse.'
  if (progress.chunkErrors > 0) text += ' ' + progress.chunkErrors + ' fragmento(s) con error.'
  return text
}

/** Whether every card is settled: the review can be closed. */
export function isReviewFinished(items: Item[], resolving: { [id: string]: boolean }): boolean {
  let any = false
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as Item
    if (item.status === 'marked' || item.status === 'pending' || resolving[item.suggestion.id]) return false
    any = true
  }
  return any
}

export const STRIP_REVIEW_NOTE = 'Revísalos aquí o con el control de cambios de Word.'
const STRIP_PROFILE_PENDING = 'Tu perfil de estilo se actualiza en segundo plano.'
const STRIP_PROFILE_DONE = 'Tu perfil de estilo ya está al día.'

/** The green strip's two lines: how many changes were marked and how the style profile stands. */
export function stripCopy(markedCount: number, profile: string | undefined): { title: string; note: string } {
  const profileNote = profile === 'pending' ? STRIP_PROFILE_PENDING : profile === 'updated' || profile === 'unchanged' ? STRIP_PROFILE_DONE : ''
  return {
    title: markedCount + ' ' + (markedCount === 1 ? 'cambio marcado' : 'cambios marcados') + ' en tu documento',
    note: profileNote ? STRIP_REVIEW_NOTE + ' ' + profileNote : STRIP_REVIEW_NOTE
  }
}

/** The status bar's message for an analysis that has just been marked (buildApplyStatusMessage). */
export function applyStatusMessage(items: Item[], isSelection: boolean): string {
  const suffix = isSelection ? ' (selección)' : ''
  let success = 0
  let notFound = 0
  let failedOther = 0
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as Item
    if (item.status !== 'failed') success++
    else if (item.reason === 'not-found') notFound++
    else failedOther++
  }
  if (success > 0 && notFound + failedOther === 0) return success + ' sugerencia(s) insertada(s) como Track Changes' + suffix + '.'
  if (success > 0) {
    const parts = [success + ' aplicada(s)']
    if (notFound > 0) parts.push(notFound + ' no encontrada(s)')
    if (failedOther > 0) parts.push(failedOther + ' fallida(s)')
    return parts.join(', ') + suffix + '.'
  }
  return 'Ninguna sugerencia pudo aplicarse al documento actual.'
}

export function discardToastMessage(count: number): string {
  return count === 1 ? '1 sugerencia descartada' : count + ' sugerencias descartadas'
}

/** Where a card goes back to when Word did not confirm it: before the nearest follower still in its group. */
export function returnToOrigin(items: Item[], id: string, followerIds: string[]): Item[] {
  let moving: Item | undefined
  const rest: Item[] = []
  for (let i = 0; i < items.length; i++) {
    if ((items[i] as Item).suggestion.id === id) moving = items[i]
    else rest.push(items[i] as Item)
  }
  if (!moving) return items
  for (let f = 0; f < followerIds.length; f++) {
    for (let i = 0; i < rest.length; i++) {
      if ((rest[i] as Item).suggestion.id === followerIds[f]) {
        rest.splice(i, 0, moving)
        return rest
      }
    }
  }
  rest.push(moving)
  return rest
}
