/**
 * Browser-side client for the workbuddy-experts HTTP channel. The client talks
 * to the host through the web server's `/plugins/dsh-workbuddy-experts/*`
 * routes (the same relative-fetch channel dsh-agent-teams uses for its panel).
 */

export interface ExpertSummary {
  id: string
  displayName: string
  profession: string
  description: string
  avatar?: string
  defaultInitPrompt?: string
}

export interface CatalogResult { experts: ExpertSummary[] }
export interface CurrentResult { sessionId: string; expertId: string | null }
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

/** Fetch the expert catalog (metadata only). */
export function fetchCatalog(): Promise<CatalogResult> {
  return fetch(`${BASE}/catalog`).then((r) => parse<CatalogResult>(r))
}

/** Fetch the currently selected expert for a session. */
export function fetchCurrent(sessionId: string): Promise<CurrentResult> {
  return fetch(`${BASE}/current?id=${encodeURIComponent(sessionId)}`).then((r) => parse<CurrentResult>(r))
}

/** Select (or clear, with null) an expert for a session. */
export function selectExpert(sessionId: string, expertId: string | null): Promise<SelectResult> {
  return fetch(`${BASE}/select`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sessionId, expertId }),
  }).then((r) => parse<SelectResult>(r))
}
