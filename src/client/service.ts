/**
 * Browser-side client for the workbuddy-experts HTTP channel. The client talks
 * to the host through the web server's `/plugins/dsh-workbuddy-experts/*`
 * routes (the same relative-fetch channel dsh-agent-teams uses for its panel).
 */

export type SelectionKind = 'expert' | 'team'

export interface Selection {
  kind: SelectionKind
  id: string
}

export interface ExpertSummary {
  id: string
  displayName: string
  profession: string
  description: string
  avatar?: string
  defaultInitPrompt?: string
  kind?: 'expert'
}

export interface TeamSummary {
  id: string
  displayName: string
  profession: string
  description: string
  avatar?: string
  defaultInitPrompt?: string
  kind?: 'team'
  leadName?: string | null
  memberCount?: number
}

export interface CatalogResult {
  experts: ExpertSummary[]
  teams?: TeamSummary[]
}
export interface CurrentResult {
  sessionId: string
  kind?: SelectionKind | null
  expertId: string | null
  teamId?: string | null
}
export interface SelectResult { ok: boolean; applied: boolean; error?: string }

const BASE = '/plugins/dsh-workbuddy-experts'

async function parse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { error?: string }
      if (body?.error) message = body.error
    } catch { /* keep generic */ }
    throw new Error(message)
  }
  return (await res.json()) as T
}

/** Fetch the expert and team catalog (metadata only). */
export function fetchCatalog(): Promise<CatalogResult> {
  return fetch(`${BASE}/catalog`).then((r) => parse<CatalogResult>(r))
}

/** Fetch the currently selected expert/team for a session. */
export function fetchCurrent(sessionId: string): Promise<CurrentResult> {
  return fetch(`${BASE}/current?id=${encodeURIComponent(sessionId)}`).then((r) => parse<CurrentResult>(r))
}

/** Select (or clear, with null) an expert/team for a session. */
export function selectSelection(sessionId: string, selection: Selection | null): Promise<SelectResult> {
  const body = selection === null
    ? { sessionId, kind: null, id: null }
    : { sessionId, kind: selection.kind, id: selection.id }
  return fetch(`${BASE}/select`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => parse<SelectResult>(r))
}
