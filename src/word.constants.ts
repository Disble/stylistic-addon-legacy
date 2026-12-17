// Title and Heading styles are not indented text. WordApi 1.1 has only the style's name (the built-in id is 1.3),
// and Word gives it in the interface language, so the English and Spanish names are both read.
/** The names of the styles that are not indented text. */
export const HEADING_STYLE = /^(title|heading\s*\d+|t[ií]tulo(\s*\d+)?)$/i

/** Where the document's id is stored. */
export const DOCUMENT_UUID_KEY = 'stylistic.document.uuid.v1'

/** What a document id looks like. */
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** The file extensions removed from a document title. */
export const WORD_EXTENSION = /\.(docx|docm|doc|dotx|dotm|dot|rtf|odt)$/i

/** A path that starts with a URL scheme. */
export const URL_WITH_SCHEME = /^[a-z][a-z\d+.-]*:\/\//i

/** Where the review ledger is stored. */
export const LEDGER_KEY = 'stylistic.review-ledger.v1'