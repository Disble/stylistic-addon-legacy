/** One part of the text sent to the hub. */
export interface Chunk {
  /** The chunk's index as a string. */
  id: string
  text: string
}