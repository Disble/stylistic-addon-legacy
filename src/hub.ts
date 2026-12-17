// Stylistic Hub API v1 over XMLHttpRequest (Internet Explorer 11 has no fetch). Types are ported from the main
// add-in's HubAnalysisAdapter.types.ts; the retry, title and status rules are the main add-in's.

export type AnalysisProfileId = 'narrativa-literaria' | 'ensayo-academico' | 'periodismo-cultural' | 'general'
export type AnalysisStatus = 'running' | 'completed' | 'partial' | 'failed' | 'canceled'
export type ChunkStatus = 'queued' | 'running' | 'completed' | 'failed' | 'canceled'
export type AnalysisPass = 'static-check' | 'instructions' | 'correction'
export type AnalysisSection = 'reading' | 'writing' | 'checking'
export type ProfileStatus = 'pending' | 'updated' | 'unchanged' | 'failed'

/** `GET /status` response. */
export interface HubStatus {
  version: string
  analysis: { ready: boolean; reason?: string }
}

/** `POST /documents/{documentId}/analyses` request body. */
export interface HubAnalysisRequestBody {
  genre: AnalysisProfileId
  title?: string
  chunks: { id: string; text: string }[]
}

/** One suggestion as the hub issues it. */
export interface HubSuggestion {
  id: string
  context: string
  anchor: string
  justification: string
  category: string
  severity: 'high' | 'medium' | 'low'
  type: 'track-change' | 'comment-only'
  suggestedText?: string
}

export interface HubChunk {
  id: string
  status: ChunkStatus
  suggestions: HubSuggestion[]
  dropped: number
  error?: string
}

/** An analysis as the hub returns it from start, read and cancel. */
export interface HubAnalysis {
  id: string
  documentId: string
  status: AnalysisStatus
  chunks: HubChunk[]
  /** `null` when no part is running. */
  progress: { pass: AnalysisPass; section: AnalysisSection } | null
  profile: ProfileStatus
}

export interface HttpRequest {
  method: 'GET' | 'POST' | 'PUT'
  url: string
  headers: { [name: string]: string }
  body?: string
}

export interface HttpResponse {
  status: number
  body: string
}

/** `GET` and `PUT /preferences`: the hub's copy of what the user keeps across documents. */
export interface UserPreferences {
  correctionInstructions: string | null
  correctionInstructionsMaxLength: number
}

/** `POST /diagnostics/apply-failures` request body. */
export interface ApplyFailureBody {
  suggestionId: string
  documentId: string
  reason: 'not-found' | 'covered-by-existing-cc' | 'command-error'
  stage: 'context' | 'anchor' | 'unknown'
  message: string
  appliedBefore?: string[]
  addinVersion: string
  host: { platform: string; version: string }
}

export type RequestFn = (request: HttpRequest) => Promise<HttpResponse>

/** What the pane needs of `GET /status`. */
export interface Readiness {
  ready: boolean
  reason?: string
  version?: string
}

export interface HubError extends Error {
  /** HTTP status; missing when the request never got an answer. */
  status?: number
}

export interface Hub {
  status(): Promise<Readiness>
  start(documentId: string, body: HubAnalysisRequestBody): Promise<HubAnalysis>
  poll(analysisId: string): Promise<HubAnalysis>
  cancel(analysisId: string): Promise<void>
  /** The author's comment is trimmed and left out when empty; the contract allows 4000 characters. */
  feedback(suggestionId: string, action: 'accept' | 'reject', comment?: string): Promise<void>
  /** Reads the user's preferences. Needs the `preferences` scope. */
  preferences(): Promise<UserPreferences>
  /** Saves the correction instructions (null clears them) and returns what the hub kept. */
  savePreferences(correctionInstructions: string | null): Promise<UserPreferences>
  /** Posts one apply failure to the hub's diagnostics log. Needs the `diagnostics` scope. Never rejects. */
  reportApplyFailure(body: ApplyFailureBody): Promise<void>
}

export interface HubOptions {
  baseUrl: string
  token: string
  request?: RequestFn
  /** Waits `ms` milliseconds; replaced in tests so they do not sleep. */
  wait?: (ms: number) => Promise<void>
}

const TITLE_MIN_VERSION = '1.3.0'
const TITLE_MAX_LENGTH = 255
const RETRY_WAITS = [1000, 2000, 4000]
const VERSION_PATTERN = /^(\d+)\.(\d+)\.(\d+)(-[\w.]+)?$/
export const TOKEN_META_NAME = 'stylistic-hub-token'

/** Whether `version` is `minimum` or later; a pre-release comes before its release, an unreadable one never qualifies. */
function isVersionAtLeast(version: string | undefined, minimum: string): boolean {
  const actual = VERSION_PATTERN.exec((version || '').replace(/^\s+|\s+$/g, ''))
  const required = VERSION_PATTERN.exec(minimum)
  if (!actual || !required) return false
  for (let part = 1; part <= 3; part++) {
    const difference = Number(actual[part]) - Number(required[part])
    if (difference !== 0) return difference > 0
  }
  return actual[4] === undefined || required[4] !== undefined
}

function hubError(message: string, status?: number): HubError {
  const error: HubError = new Error(message)
  if (status !== undefined) error.status = status
  return error
}

/** The hub answers refusals as problem+json; `detail` carries the cause. */
function problemDetail(response: HttpResponse): string {
  try {
    const parsed = JSON.parse(response.body)
    const text = parsed && (parsed.detail || parsed.title)
    if (typeof text === 'string' && text.replace(/\s/g, '').length > 0) return text.replace(/^\s+|\s+$/g, '')
  } catch (ignored) {
    // not JSON: fall through to the status line
  }
  return 'HTTP ' + response.status
}

let requestCount = 0

/**
 * The request the pane uses inside Word's Internet Explorer 11 webview. That browser answers a GET it has seen
 * from its cache when the server names no cache rule, so a poll would read the first answer for ever: every
 * GET gets an address of its own.
 */
export const xhrRequest: RequestFn = function (request) {
  return new Promise<HttpResponse>(function (resolve, reject) {
    const xhr = new XMLHttpRequest()
    requestCount += 1
    const fresh = (request.url.indexOf('?') < 0 ? '?' : '&') + '_=' + new Date().getTime().toString(36) + requestCount.toString(36)
    xhr.open(request.method, request.method === 'GET' ? request.url + fresh : request.url, true)
    for (const name in request.headers) {
      if (Object.prototype.hasOwnProperty.call(request.headers, name)) xhr.setRequestHeader(name, request.headers[name] as string)
    }
    xhr.onload = function () {
      resolve({ status: xhr.status, body: xhr.responseText })
    }
    xhr.onerror = function () {
      reject(new Error('sin respuesta del hub'))
    }
    xhr.ontimeout = xhr.onerror
    xhr.send(request.body)
  })
}

function sleep(ms: number): Promise<void> {
  return new Promise<void>(function (resolve) {
    setTimeout(resolve, ms)
  })
}

/** Hub API v1 client. Every method returns a Promise. */
export function createHub(options: HubOptions): Hub {
  const send = options.request || xhrRequest
  const wait = options.wait || sleep

  function call<T>(method: 'GET' | 'POST' | 'PUT', path: string, payload?: unknown): Promise<T> {
    const headers: { [name: string]: string } = {
      Authorization: 'Bearer ' + options.token,
      Accept: 'application/json'
    }
    const request: HttpRequest = { method: method, url: options.baseUrl + path, headers: headers }
    if (payload !== undefined) {
      headers['Content-Type'] = 'application/json'
      request.body = JSON.stringify(payload)
    }
    return send(request).then(function (response) {
      if (response.status < 200 || response.status >= 300) throw hubError(problemDetail(response), response.status)
      return (response.body ? JSON.parse(response.body) : undefined) as T
    })
  }

  /** Runs `run`, retrying after 1, 2 and 4 seconds; a 4xx other than 408 and 429 is final. */
  function retrying<T>(run: () => Promise<T>): Promise<T> {
    function attempt(count: number): Promise<T> {
      return run().then(undefined, function (error: HubError) {
        const status = error.status
        const final = status !== undefined && status >= 400 && status < 500 && status !== 408 && status !== 429
        if (final || count >= RETRY_WAITS.length) throw error
        return wait(RETRY_WAITS[count] as number).then(function () {
          return attempt(count + 1)
        })
      })
    }
    return attempt(0)
  }

  function status(): Promise<Readiness> {
    return call<HubStatus>('GET', '/status').then(
      function (found): Readiness {
        return found.analysis.ready
          ? { ready: true, version: found.version }
          : { ready: false, reason: found.analysis.reason, version: found.version }
      },
      function (error: Error): Readiness {
        return { ready: false, reason: 'No se pudo conectar con el hub: ' + error.message }
      }
    )
  }

  return {
    status: status,
    start: function (documentId, body) {
      const post = function (title: string | undefined): Promise<HubAnalysis> {
        const sent: HubAnalysisRequestBody = { genre: body.genre, chunks: body.chunks }
        if (title !== undefined) sent.title = title
        return retrying(function () {
          return call<HubAnalysis>('POST', '/documents/' + encodeURIComponent(documentId) + '/analyses', sent)
        })
      }
      if (!body.title) return post(undefined)
      const title = body.title
      return status().then(function (found) {
        return post(isVersionAtLeast(found.version, TITLE_MIN_VERSION) ? title.slice(0, TITLE_MAX_LENGTH) : undefined)
      })
    },
    poll: function (analysisId) {
      return retrying(function () {
        return call<HubAnalysis>('GET', '/analyses/' + encodeURIComponent(analysisId))
      })
    },
    cancel: function (analysisId) {
      return call<HubAnalysis>('POST', '/analyses/' + encodeURIComponent(analysisId) + '/cancel').then(function () {
        return undefined
      })
    },
    preferences: function () {
      return call<UserPreferences>('GET', '/preferences')
    },
    savePreferences: function (correctionInstructions) {
      return call<UserPreferences>('PUT', '/preferences', { correctionInstructions: correctionInstructions })
    },
    reportApplyFailure: function (body) {
      // Fire and forget: a hub without the route (404) or a transport error must never reach the user.
      return call<unknown>('POST', '/diagnostics/apply-failures', body).then(
        function () {
          return undefined
        },
        function () {
          return undefined
        }
      )
    },
    feedback: function (suggestionId, action, comment) {
      const body: { suggestionId: string; action: string; comment?: string } = { suggestionId: suggestionId, action: action }
      const text = (comment || '').replace(/^\s+|\s+$/g, '')
      if (text) body.comment = text
      return call<unknown>('POST', '/feedback', body).then(function () {
        return undefined
      })
    }
  }
}

/** The hub serves the pane and injects its bearer token as `<meta name="stylistic-hub-token">`. */
export function readToken(doc: Pick<Document, 'querySelector'>): string {
  const meta = doc.querySelector('meta[name="' + TOKEN_META_NAME + '"]')
  const content = ((meta && meta.getAttribute('content')) || '').replace(/^\s+|\s+$/g, '')
  if (!content) {
    throw new Error('Este panel no recibió el token de Stylistic Hub. Ábrelo desde el hub para analizar.')
  }
  return content
}
