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

export type MarketKind = 'agent' | 'team'

export interface MarketMember {
  id: string
  name: string
  profession: string
  role: string
  avatar?: string
}

export interface MarketSkill {
  name: string
  description: string
}

export interface MarketListItem {
  id: string
  plugin: string
  kind: MarketKind
  name: string
  profession: string
  description: string
  tags: string[]
  categoryId: string
  categoryName: string
  avatar: string
  memberCount: number
  leadName: string | null
  skillCount: number
  defaultInitPrompt?: string
}

export interface MarketEntry extends MarketListItem {
  skills: MarketSkill[]
  members: MarketMember[]
}

export interface MarketCatalogResult {
  entries: MarketListItem[]
  total: number
}

export interface MarketDetailResult {
  entry: MarketEntry
}

export interface MarketSkillFile {
  path: string
  size: number
}

export interface MarketSkillDetail {
  plugin: string
  id: string
  name: string
  description: string
  content: string
  attachments: MarketSkillFile[]
  attachmentsTruncated: boolean
}

export interface MarketSkillFileContent {
  path: string
  content: string
  size: number
}

export interface MarketMemberDetail {
  id: string
  name: string
  profession: string
  role: string
  content: string
  path: string
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).then((r) => parse<T>(r))
}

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
  return postJson<SelectResult>('/select', body)
}

/** Fetch the local expert library catalog (all entries; filtering happens in the page). */
export function fetchMarketCatalog(): Promise<MarketCatalogResult> {
  return fetch(`${BASE}/market/catalog`).then((r) => parse<MarketCatalogResult>(r))
}

/** Fetch one local entry's detail (metadata + team members + skills, no persona bodies). */
export function fetchMarketDetail(id: string): Promise<MarketDetailResult> {
  return fetch(`${BASE}/market/detail?id=${encodeURIComponent(id)}`).then((r) => parse<MarketDetailResult>(r))
}

/** Fetch one local skill's SKILL.md content and attachment list for preview. */
export function fetchMarketSkill(plugin: string, skill: string): Promise<MarketSkillDetail> {
  const query = `plugin=${encodeURIComponent(plugin)}&skill=${encodeURIComponent(skill)}`
  return fetch(`${BASE}/market/skill?${query}`).then((r) => parse<MarketSkillDetail>(r))
}

/** Fetch one text attachment inside a skill for preview. */
export function fetchMarketSkillFile(plugin: string, skill: string, path: string): Promise<MarketSkillFileContent> {
  const query = `plugin=${encodeURIComponent(plugin)}&skill=${encodeURIComponent(skill)}&path=${encodeURIComponent(path)}`
  return fetch(`${BASE}/market/skill-file?${query}`).then((r) => parse<MarketSkillFileContent>(r))
}

/** Fetch one team member's persona markdown (omit member for a single expert's primary persona). */
export function fetchMarketMember(plugin: string, member?: string | null): Promise<MarketMemberDetail> {
  const query = `plugin=${encodeURIComponent(plugin)}${member ? `&member=${encodeURIComponent(member)}` : ''}`
  return fetch(`${BASE}/market/member?${query}`).then((r) => parse<MarketMemberDetail>(r))
}
