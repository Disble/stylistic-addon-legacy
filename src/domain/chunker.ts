/** Largest chunk the splitter builds (characters); a single longer paragraph is sent as it is. */
export const MAX_CHUNK_SIZE = 100000

export interface Chunk {
  /** The chunk's index as a string. */
  id: string
  text: string
}

/** One or more blank lines. */
const PARAGRAPH_BREAK = /\r?\n\s*\r?\n/

/**
 * Splits the analysis text at paragraph boundaries and rejoins paragraphs with a blank line while
 * a chunk stays within `maxChunkSize`. A paragraph is never split. Blank text yields no chunks.
 */
export function splitText(text: string, maxChunkSize: number = MAX_CHUNK_SIZE): Chunk[] {
  if (!text || text.trim().length === 0) {
    return []
  }
  const paragraphs = text.split(PARAGRAPH_BREAK)
  const texts: string[] = []
  let parts: string[] = []
  let length = 0
  for (let i = 0; i < paragraphs.length; i++) {
    const paragraph = paragraphs[i] as string
    const separator = length > 0 ? 2 : 0
    if (length > 0 && length + separator + paragraph.length > maxChunkSize) {
      texts.push(parts.join('\n\n'))
      parts = [paragraph]
      length = paragraph.length
    } else {
      length += separator + paragraph.length
      parts.push(paragraph)
    }
  }
  texts.push(parts.join('\n\n'))

  // A trailing empty paragraph on the size boundary would become an empty chunk, which the hub rejects.
  const chunks: Chunk[] = []
  for (let i = 0; i < texts.length; i++) {
    if ((texts[i] as string).length > 0) {
      chunks.push({ id: String(chunks.length), text: texts[i] as string })
    }
  }
  return chunks
}
