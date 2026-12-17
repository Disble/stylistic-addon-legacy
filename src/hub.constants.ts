/** The first hub version that takes a document title. */
export const TITLE_MIN_VERSION = '1.3.0'

/** The longest title the hub takes. */
export const TITLE_MAX_LENGTH = 255

/** How long to wait before each retry. */
export const RETRY_WAITS = [1000, 2000, 4000]

/** What a hub version looks like. */
export const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)(-[\w.]+)?$/

/** The meta tag that carries the pane's token. */
export const TOKEN_META_NAME = 'stylistic-hub-token'

/** Counts the requests sent, so each GET gets an address of its own. */
export const REQUEST_COUNTER = { count: 0 }
