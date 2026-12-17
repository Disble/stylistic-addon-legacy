// Stylistic Hub API v1 over XMLHttpRequest (Internet Explorer 11 has no fetch). Types are ported from the main
// add-in's HubAnalysisAdapter.types.ts; the retry, title and status rules are the main add-in's.
import type { HubOptions, Hub, HttpRequest, HubError, Readiness, HubStatus, HubAnalysis, HubAnalysisRequestBody, UserPreferences } from './hub.types'
import { RETRY_WAITS, TITLE_MIN_VERSION, TITLE_MAX_LENGTH, TOKEN_META_NAME } from './hub.constants'
import { xhrRequest, sleep, hubError, problemDetail, isVersionAtLeast } from './hub.helpers'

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