/** Why a suggestion without anchor text cannot be placed. */
export const EMPTY_ANCHOR_MESSAGE = 'Insert-only suggestions require anchor text'

/** Why a suggestion whose anchor is not in its context cannot be placed. */
export const NOT_FOUND_MESSAGE = 'Anchor no encontrado en el contexto'

/** Why a suggestion whose text appears several times cannot be placed. */
export const AMBIGUOUS_MESSAGE = 'El texto aparece varias veces en el párrafo.'

/** Why a suggestion that overlaps an earlier one cannot be placed. */
export const CONFLICT_MESSAGE = 'En conflicto con otra sugerencia del mismo texto.'

/** Why a suggestion that crosses paragraphs cannot be placed. */
export const UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE = 'Los cambios entre párrafos aún no se pueden aplicar.'