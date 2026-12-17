import { describe, expect, it, vi } from 'vitest'
import { createHub, readToken } from './hub'
import { xhrRequest } from './hub.helpers'
import type { HttpRequest, HttpResponse } from './hub.types'

/** A hub reply with a status and a JSON body. */
function reply(status: number, body: unknown): HttpResponse {
  return { status: status, body: JSON.stringify(body) }
}

/** A transport that records every request and answers from a script keyed by `METHOD path`. */
function fake(answer: (request: HttpRequest, count: number) => HttpResponse | Error) {
  const seen: HttpRequest[] = []
  const counts: { [key: string]: number } = {}
  const request = function (req: HttpRequest): Promise<HttpResponse> {
    seen.push(req)
    const key = req.method + ' ' + req.url
    counts[key] = (counts[key] || 0) + 1
    const result = answer(req, counts[key] as number)
    return result instanceof Error ? Promise.reject(result) : Promise.resolve(result)
  }
  return { request: request, seen: seen }
}

/** A hub client over a scripted transport. */
function hubWith(
  answer: (request: HttpRequest, count: number) => HttpResponse | Error,
  waits: number[] = []
) {
  const transport = fake(answer)
  const hub = createHub({
    baseUrl: 'https://hub/api/v1',
    token: 'tok',
    request: transport.request,
    wait: function (ms: number) {
      waits.push(ms)
      return Promise.resolve()
    }
  })
  return { hub: hub, seen: transport.seen, waits: waits }
}

/** A running analysis as the hub returns it. */
const analysis = { id: 'a1', documentId: 'd', status: 'running', chunks: [], progress: null, profile: 'pending' }
/** A request body with a title. */
const body = { genre: 'general' as const, title: 'My book', chunks: [{ id: '0', text: 'Hola' }] }

describe('hub client', () => {
  it('sends the bearer token and a JSON body when it starts an analysis', () => {
    const t = hubWith(function (req) {
      return req.url.indexOf('/status') >= 0 ? reply(200, { version: '1.3.0', analysis: { ready: true } }) : reply(200, analysis)
    })
    return t.hub.start('doc 1', body).then(function (result) {
      const post = t.seen[t.seen.length - 1] as HttpRequest
      expect(post.method).toBe('POST')
      expect(post.url).toBe('https://hub/api/v1/documents/doc%201/analyses')
      expect(post.headers['Authorization']).toBe('Bearer tok')
      expect(post.headers['Content-Type']).toBe('application/json')
      expect(post.headers['Accept']).toBe('application/json')
      expect(JSON.parse(post.body as string)).toEqual(body)
      expect(result.id).toBe('a1')
    })
  })

  it('sends the title to a hub 1.3.0 or later, cut to 255 characters', () => {
    const t = hubWith(function (req) {
      return req.url.indexOf('/status') >= 0 ? reply(200, { version: '1.3.0', analysis: { ready: true } }) : reply(200, analysis)
    })
    const long = new Array(301).join('x')
    return t.hub.start('d', { genre: 'general', title: long, chunks: body.chunks }).then(function () {
      const sent = JSON.parse((t.seen[t.seen.length - 1] as HttpRequest).body as string)
      expect(sent.title).toBe(long.slice(0, 255))
    })
  })

  it('leaves the title out for a hub 1.2.9', () => {
    const t = hubWith(function (req) {
      return req.url.indexOf('/status') >= 0 ? reply(200, { version: '1.2.9', analysis: { ready: true } }) : reply(200, analysis)
    })
    return t.hub.start('d', body).then(function () {
      const sent = JSON.parse((t.seen[t.seen.length - 1] as HttpRequest).body as string)
      expect('title' in sent).toBe(false)
    })
  })

  it('retries a 500 three times with 1, 2 and 4 second waits, then fails', () => {
    const t = hubWith(function () {
      return reply(500, { detail: 'boom' })
    })
    return t.hub.poll('a1').then(
      function () {
        throw new Error('should reject')
      },
      function (error: Error & { status?: number }) {
        expect(t.seen.length).toBe(4)
        expect(t.waits).toEqual([1000, 2000, 4000])
        expect(error.message).toBe('boom')
        expect(error.status).toBe(500)
      }
    )
  })

  it('retries a 429 and succeeds when a later attempt works', () => {
    const t = hubWith(function (_req, count) {
      return count < 3 ? reply(429, { title: 'slow down' }) : reply(200, analysis)
    })
    return t.hub.poll('a1').then(function (result) {
      expect(result.id).toBe('a1')
      expect(t.seen.length).toBe(3)
      expect(t.waits).toEqual([1000, 2000])
    })
  })

  it('does not retry a 400', () => {
    const t = hubWith(function () {
      return reply(400, { detail: 'bad chunk' })
    })
    return t.hub.poll('a1').then(
      function () {
        throw new Error('should reject')
      },
      function (error: Error) {
        expect(t.seen.length).toBe(1)
        expect(t.waits).toEqual([])
        expect(error.message).toBe('bad chunk')
      }
    )
  })

  it('reports not ready with the reason when the status request fails', () => {
    const t = hubWith(function () {
      return new Error('network down')
    })
    return t.hub.status().then(function (status) {
      expect(status.ready).toBe(false)
      expect(status.reason).toBe('No se pudo conectar con el hub: network down')
      expect(t.seen.length).toBe(1)
    })
  })

  it('reads readiness, reason and version from the status', () => {
    const t = hubWith(function () {
      return reply(200, { version: '1.4.0', analysis: { ready: false, reason: 'Sin modelo' } })
    })
    return t.hub.status().then(function (status) {
      expect(status).toEqual({ ready: false, reason: 'Sin modelo', version: '1.4.0' })
    })
  })

  it('sends the trimmed feedback comment, and none when it is blank', () => {
    const t = hubWith(function () {
      return reply(200, {})
    })
    return t.hub
      .feedback('s1', 'reject', '  no me gusta  ')
      .then(function () {
        return t.hub.feedback('s2', 'accept', '   ')
      })
      .then(function () {
        expect(JSON.parse(t.seen[0]?.body as string)).toEqual({ suggestionId: 's1', action: 'reject', comment: 'no me gusta' })
        expect(JSON.parse(t.seen[1]?.body as string)).toEqual({ suggestionId: 's2', action: 'accept' })
      })
  })

  it('reads and saves the preferences', () => {
    const kept = { correctionInstructions: 'vigila -mente', correctionInstructionsMaxLength: 4000 }
    const t = hubWith(function () {
      return reply(200, kept)
    })
    return t.hub
      .preferences()
      .then(function (read) {
        expect(read).toEqual(kept)
        return t.hub.savePreferences(null)
      })
      .then(function (saved) {
        expect(saved).toEqual(kept)
        expect(t.seen[0]?.method).toBe('GET')
        expect(t.seen[0]?.url).toBe('https://hub/api/v1/preferences')
        expect(t.seen[1]?.method).toBe('PUT')
        expect(JSON.parse(t.seen[1]?.body as string)).toEqual({ correctionInstructions: null })
        expect(t.seen[1]?.headers['Content-Type']).toBe('application/json')
      })
  })

  it('rejects a preferences call with the hub status', () => {
    const t = hubWith(function () {
      return { status: 401, body: JSON.stringify({ detail: 'token' }) }
    })
    return t.hub.preferences().then(
      function () {
        throw new Error('should reject')
      },
      function (error: { status?: number; message: string }) {
        expect(error.status).toBe(401)
        expect(error.message).toBe('token')
      }
    )
  })

  it('posts an apply failure and swallows every error', () => {
    const body = {
      suggestionId: 's1',
      documentId: 'd',
      reason: 'not-found' as const,
      stage: 'anchor' as const,
      message: 'm',
      addinVersion: '0.1.0',
      host: { platform: 'PC', version: '16.0' }
    }
    const ok = hubWith(function () {
      return reply(202, {})
    })
    const gone = hubWith(function () {
      return reply(404, { detail: 'no route' })
    })
    return ok.hub
      .reportApplyFailure(body)
      .then(function () {
        expect(ok.seen[0]?.method).toBe('POST')
        expect(ok.seen[0]?.url).toBe('https://hub/api/v1/diagnostics/apply-failures')
        expect(JSON.parse(ok.seen[0]?.body as string)).toEqual(body)
        return gone.hub.reportApplyFailure(body)
      })
      .then(function (result) {
        expect(result).toBeUndefined()
      })
  })

  it('posts cancel and feedback', () => {
    const t = hubWith(function () {
      return reply(200, analysis)
    })
    return t.hub
      .cancel('a 1')
      .then(function () {
        return t.hub.feedback('s1', 'accept')
      })
      .then(function () {
        expect(t.seen[0]?.url).toBe('https://hub/api/v1/analyses/a%201/cancel')
        expect(t.seen[0]?.method).toBe('POST')
        expect(t.seen[1]?.url).toBe('https://hub/api/v1/feedback')
        expect(JSON.parse(t.seen[1]?.body as string)).toEqual({ suggestionId: 's1', action: 'accept' })
      })
  })
})

describe('readToken', () => {
  function page(html: string): Document {
    return new DOMParser().parseFromString(html, 'text/html')
  }

  it('reads the token from the meta tag', () => {
    expect(readToken(page('<meta name="stylistic-hub-token" content=" abc ">'))).toBe('abc')
  })

  it('throws when the tag is missing or blank', () => {
    expect(function () {
      readToken(page('<p>none</p>'))
    }).toThrow(/token de Stylistic Hub/)
    expect(function () {
      readToken(page('<meta name="stylistic-hub-token" content="  ">'))
    }).toThrow(/token de Stylistic Hub/)
  })
})

describe('the request inside Internet Explorer 11', () => {
  /** Records what each request opened; Internet Explorer answers a repeated GET address from its cache. */
  function withFakeXhr(run: (opened: { method: string; url: string }[]) => Promise<void>): Promise<void> {
    const opened: { method: string; url: string }[] = []
    class FakeXhr {
      status = 200
      responseText = '{}'
      onload: (() => void) | null = null
      open(method: string, url: string) {
        opened.push({ method: method, url: url })
      }
      setRequestHeader() {}
      send() {
        if (this.onload) this.onload()
      }
    }
    vi.stubGlobal('XMLHttpRequest', FakeXhr)
    return run(opened).then(
      () => {
        vi.unstubAllGlobals()
      },
      (error) => {
        vi.unstubAllGlobals()
        throw error
      }
    )
  }

  it('gives every GET an address of its own, so a poll is never answered from the cache', () =>
    withFakeXhr(async (opened) => {
      const get: HttpRequest = { method: 'GET', url: 'https://hub/api/v1/analyses/a1', headers: {} }
      await xhrRequest(get)
      await xhrRequest(get)
      await xhrRequest({ method: 'GET', url: 'https://hub/api/v1/analyses?status=running', headers: {} })
      expect(opened[0]?.url).toMatch(/^https:\/\/hub\/api\/v1\/analyses\/a1\?_=\w+$/)
      expect(opened[1]?.url).toMatch(/^https:\/\/hub\/api\/v1\/analyses\/a1\?_=\w+$/)
      expect(opened[1]?.url).not.toBe(opened[0]?.url)
      expect(opened[2]?.url).toMatch(/^https:\/\/hub\/api\/v1\/analyses\?status=running&_=\w+$/)
    }))

  it('leaves the address of a POST as it is', () =>
    withFakeXhr(async (opened) => {
      await xhrRequest({ method: 'POST', url: 'https://hub/api/v1/feedback', headers: {}, body: '{}' })
      expect(opened).toEqual([{ method: 'POST', url: 'https://hub/api/v1/feedback' }])
    }))
})
