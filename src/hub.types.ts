import type { AnalysisProfileId, HubChunk, ApplyFailureBody } from './domain/hubWire.types'

/** Where an analysis stands. */
type AnalysisStatus = 'running' | 'completed' | 'partial' | 'failed' | 'canceled'

/** A pass of an analysis. */
type AnalysisPass = 'static-check' | 'instructions' | 'correction'

/** A section of a pass. */
type AnalysisSection = 'reading' | 'writing' | 'checking'

/** How the style profile stands after an analysis. */
type ProfileStatus = 'pending' | 'updated' | 'unchanged' | 'failed'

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

/** A request the client sends. */
export interface HttpRequest {
  method: 'GET' | 'POST' | 'PUT'
  url: string
  headers: { [name: string]: string }
  body?: string
}

/** What came back. */
export interface HttpResponse {
  status: number
  body: string
}

/** `GET` and `PUT /preferences`: the hub's copy of what the user keeps across documents. */
export interface UserPreferences {
  correctionInstructions: string | null
  correctionInstructionsMaxLength: number
}

/** Sends one request. */
type RequestFn = (request: HttpRequest) => Promise<HttpResponse>

/** What the pane needs of `GET /status`. */
export interface Readiness {
  ready: boolean
  reason?: string
  version?: string
}

/** An error with the HTTP status when there was an answer. */
export interface HubError extends Error {
  /** HTTP status; missing when the request never got an answer. */
  status?: number
}

/** The hub API v1 client. */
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

/** What a hub client is built from. */
export interface HubOptions {
  baseUrl: string
  token: string
  request?: RequestFn
  /** Waits `ms` milliseconds; replaced in tests so they do not sleep. */
  wait?: (ms: number) => Promise<void>
}