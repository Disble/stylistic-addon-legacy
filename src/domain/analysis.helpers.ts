import type { HubChunk } from './hubWire.types'

/** The chunks in the order of their ids. */
export function byIndex(chunks: HubChunk[]): HubChunk[] {
  return chunks.slice().sort(function (a, b) {
    return parseInt(a.id, 10) - parseInt(b.id, 10)
  })
}