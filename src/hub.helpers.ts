import { REQUEST_COUNTER, VERSION_PATTERN } from './hub.constants'
import type { HubError, HttpRequest, HttpResponse } from './hub.types'

/** Whether `version` is `minimum` or later; a pre-release comes before its release, an unreadable one never qualifies. */
export function isVersionAtLeast(version: string | undefined, minimum: string): boolean {
  const actual = VERSION_PATTERN.exec((version || '').replace(/^\s+|\s+$/g, ''))
  const required = VERSION_PATTERN.exec(minimum)
  if (!actual || !required) return false
  for (let part = 1; part <= 3; part++) {
    const difference = Number(actual[part]) - Number(required[part])
    if (difference !== 0) return difference > 0
  }
  return actual[4] === undefined || required[4] !== undefined
}

/** An error that carries the HTTP status. */
export function hubError(message: string, status?: number): HubError {
  const error: HubError = new Error(message)
  if (status !== undefined) error.status = status
  return error
}

/** The hub answers refusals as problem+json; `detail` carries the cause. */
export function problemDetail(response: HttpResponse): string {
  try {
    const parsed = JSON.parse(response.body)
    const text = parsed && (parsed.detail || parsed.title)
    if (typeof text === 'string' && text.replace(/\s/g, '').length > 0) return text.replace(/^\s+|\s+$/g, '')
  } catch {
    // not JSON: fall through to the status line
  }
  return 'HTTP ' + response.status
}

/** Resolves after `ms` milliseconds. */
export function sleep(ms: number): Promise<void> {
  return new Promise<void>(function (resolve) {
    setTimeout(resolve, ms)
  })
}

/**
 * The request the pane uses inside Word's Internet Explorer 11 webview. That browser answers a GET it has seen
 * from its cache when the server names no cache rule, so a poll would read the first answer for ever: every
 * GET gets an address of its own.
 */
export function xhrRequest(request: HttpRequest): Promise<HttpResponse> {
  return new Promise<HttpResponse>(function (resolve, reject) {
    const xhr = new XMLHttpRequest()
    REQUEST_COUNTER.count += 1
    const fresh = (request.url.indexOf('?') < 0 ? '?' : '&') + '_=' + new Date().getTime().toString(36) + REQUEST_COUNTER.count.toString(36)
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
