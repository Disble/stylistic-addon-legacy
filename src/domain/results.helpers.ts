import type { Item } from './item.types'
import type { Filter } from './results.types'

/** The filter bucket a marked item's severity falls in. */
export function severityBucket(item: Item): Filter {
  const severity = item.suggestion.severity
  return severity === 'high' || severity === 'medium' ? severity : 'low'
}

/** The singular or the plural form for a count. */
export function plural(count: number, singular: string, many: string): string {
  return count === 1 ? singular : many
}