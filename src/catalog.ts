/**
 * WorkBuddy expert & team catalog scanner and persona normalizer.
 *
 * Pure Node module (node:fs + node:path only, no dsh imports) so the scanning
 * and path-normalization logic can be exercised offline by
 * `scripts/verify.mjs` without a dsh runtime.
 *
 * Single experts and teams are both read from `<root>/**` WorkBuddy packages:
 *   - `.codebuddy-plugin/plugin.json`  (`expertType: "agent"` or `"team"`)
 *   - `agents/*.md`                     (persona files; first/lead for teams)
 *   - `skills/*`                        (bundled skill roots)
 * Team packages may carry `teamInfo` (`leadAgent` / `memberAgents`) and a
 * `members` metadata array; persona files live in `agents/<id>.md`.
 *
 * Teams are also discovered from the dsh-side wb-market cache
 * (`<teamsRoot>/expert_center.json` + `<teamsRoot>/teams/<plugin>/*.md`), or
 * from bare `<teamsRoot>/teams/*` directories when the manifest is absent.
 * Unreadable sources are skipped and never affect single experts.
 */

import { readdir, readFile, stat } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'

export type CatalogKind = 'expert' | 'team'

/** One discovered expert package. */
export interface ExpertEntry {
  readonly kind: 'expert'
  /** Stable plugin id (plugin.json `name`), falling back to the dir name. */
  id: string
  /** Human name (displayName zh → en → id). */
  name: string
  /** Profession label (zh → en → ''). */
  profession: string
  /** One-line description (displayDescription zh → en → ''). */
  description: string
  /** Absolute avatar path, when present. */
  avatar?: string
  /** Default init prompt (zh → en), when present. */
  defaultInitPrompt?: string
  /** Absolute package root. */
  packageRoot: string
  /** Parsed persona bodies (normalized). The first is the primary persona. */
  personas: ReadonlyArray<{ path: string; text: string }>
  /** Absolute bundled skill roots registered by the manifest `skills` field. */
  skillDirs: string[]
}

/** One member of a team expert. */
export interface TeamMember {
  /** Member id (matches the persona filename / subagent name). */
  id: string
  /** Display name (zh → en → frontmatter → id). */
  name: string
  /** `lead` for the team lead, otherwise `member` (or the manifest's value). */
  role: string
  /** Duty / profession label. */
  duty: string
  /** Absolute local persona markdown path, or null when not available locally. */
  personaPath: string | null
  /** Optional bundled skill roots for this member. */
  skillDirs: string[]
}

/** One discovered team expert. */
export interface TeamEntry {
  readonly kind: 'team'
  /** Stable team id (package/plugin name). */
  id: string
  /** WorkBuddy plugin/package name owning the team. */
  plugin: string
  /** Display name (zh → en → plugin). */
  name: string
  profession: string
  description: string
  avatar?: string
  defaultInitPrompt?: string
  /** Absolute package root of the team. */
  packageRoot: string
  /** All known members, including the lead (role === 'lead'). */
  members: TeamMember[]
  /** Lead persona path when a local file exists. */
  leadPersonaPath: string | null
  /** Normalized lead persona text (synthesized fallback when the file is missing). */
  leadPersonaText: string
  /** Bridge section appended after the lead persona (member table + dispatch rules). */
  bridgeText: string
  /** Union of lead + member + team skill dirs, de-duplicated. */
  skillDirs: string[]
}

export type CatalogEntry = ExpertEntry | TeamEntry

/** Loose view of the CodeBuddy plugin manifest we consume. */
interface RawPluginJson {
  name?: string
  agentName?: string
  expertType?: string
  displayName?: unknown
  profession?: unknown
  description?: unknown
  displayDescription?: unknown
  avatar?: string
  defaultInitPrompt?: unknown
  agents?: unknown
  skills?: unknown
  teamInfo?: { leadAgent?: unknown; memberAgents?: unknown }
  members?: RawTeamMember[]
}

interface RawTeamMember {
  id?: unknown
  displayName?: unknown
  name?: unknown
  profession?: unknown
  duty?: unknown
  role?: unknown
  promptFile?: unknown
  skills?: unknown
}

/** Loose view of one `expert_center.json` team entry. */
interface RawTeamEntry {
  id?: string
  plugin?: string
  expertType?: string
  displayName?: unknown
  profession?: unknown
  description?: unknown
  displayDescription?: unknown
  avatar?: unknown
  defaultInitPrompt?: unknown
  members?: RawTeamMember[]
}

interface PersonaFrontmatter {
  name?: string
  displayName?: string
  profession?: string
  role?: string
}

/** Pick a localized string, preferring zh then en. */
function pick(value: unknown): string {
  if (value === undefined || value === null) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'object') {
    const o = value as { zh?: unknown; en?: unknown }
    if (typeof o.zh === 'string') return o.zh
    if (typeof o.en === 'string') return o.en
  }
  return ''
}

async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch {
    return null
  }
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory()
  } catch {
    return false
  }
}

async function fileExists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

/**
 * Scan `<rootDir>` for expert packages and return all agent experts and teams
 * found (`kind: 'expert' | 'team'`). A single unreadable/broken package is
 * skipped, never fatal to the rest.
 */
export async function loadCatalog(rootDir: string): Promise<CatalogEntry[]> {
  let names: string[]
  try {
    names = await readdir(rootDir)
  } catch {
    return []
  }
  const entries: CatalogEntry[] = []
  for (const name of names) {
    if (name.startsWith('.')) continue
    const entry = await loadPackageEntry(resolve(rootDir, name))
    if (entry !== null) entries.push(entry)
  }
  return entries
}

async function readPluginJson(pkgRoot: string): Promise<RawPluginJson | null> {
  const raw = await readText(join(pkgRoot, '.codebuddy-plugin', 'plugin.json'))
  if (raw === null) return null
  try {
    const parsed = JSON.parse(raw) as unknown
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as RawPluginJson
      : null
  } catch {
    return null
  }
}

async function loadPackageEntry(pkgRoot: string): Promise<CatalogEntry | null> {
  const json = await readPluginJson(pkgRoot)
  if (json === null) return null
  if (json.expertType === 'team') return buildTeamFromPackage(pkgRoot, json)
  if (json.expertType !== undefined && json.expertType !== 'agent') return null
  return buildExpertFromJson(pkgRoot, json)
}

/** Parse one expert package; null when it is not an agent expert or unreadable. */
export async function loadExpert(pkgRoot: string): Promise<ExpertEntry | null> {
  const json = await readPluginJson(pkgRoot)
  if (json === null) return null
  if (json.expertType !== undefined && json.expertType !== 'agent') return null
  return buildExpertFromJson(pkgRoot, json)
}

/** Parse one team package; null when it is not a team package or unreadable. */
export async function loadTeamPackage(pkgRoot: string): Promise<TeamEntry | null> {
  const json = await readPluginJson(pkgRoot)
  if (json === null || json.expertType !== 'team') return null
  return buildTeamFromPackage(pkgRoot, json)
}

async function buildExpertFromJson(pkgRoot: string, json: RawPluginJson): Promise<ExpertEntry | null> {
  const personas: Array<{ path: string; text: string }> = []
  const agentRefs = Array.isArray(json.agents)
    ? json.agents.filter((ref): ref is string => typeof ref === 'string' && ref.length > 0)
    : []
  for (const ref of agentRefs) {
    const path = resolve(pkgRoot, ref)
    const raw = await readText(path)
    if (raw !== null) personas.push({ path, text: normalizePersona(raw, pkgRoot) })
  }
  if (personas.length === 0) return null

  const skillDirs = (Array.isArray(json.skills) ? json.skills : [])
    .filter((s): s is string => typeof s === 'string' && s.length > 0)
    .map((s) => resolve(pkgRoot, s))

  const id = json.name ?? json.agentName ?? pkgRoot.split(/[\\/]/).pop() ?? pkgRoot
  return {
    kind: 'expert',
    id,
    name: pick(json.displayName) || id,
    profession: pick(json.profession),
    description: pick(json.displayDescription) || pick(json.description),
    avatar: typeof json.avatar === 'string' && json.avatar.length > 0 ? resolve(pkgRoot, json.avatar) : undefined,
    defaultInitPrompt: pick(json.defaultInitPrompt) || undefined,
    packageRoot: pkgRoot,
    personas,
    skillDirs,
  }
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string' && item.length > 0)
    : []
}

async function buildTeamFromPackage(pkgRoot: string, json: RawPluginJson): Promise<TeamEntry | null> {
  const plugin = String(json.name ?? json.agentName ?? pkgRoot.split(/[\\/]/).pop() ?? '').trim()
  if (plugin.length === 0) return null

  const agentRefs = stringList(json.agents)
  const refById = new Map<string, string>()
  const refIds: string[] = []
  for (const ref of agentRefs) {
    const id = basename(ref).replace(/\.md$/i, '')
    if (id.length === 0 || refById.has(id)) continue
    refById.set(id, ref)
    refIds.push(id)
  }
  const rawMembers = Array.isArray(json.members) ? json.members : []
  const teamInfo = json.teamInfo !== null && typeof json.teamInfo === 'object' ? json.teamInfo : {}
  const leadFromInfo = typeof teamInfo.leadAgent === 'string' && teamInfo.leadAgent.length > 0
    ? teamInfo.leadAgent
    : undefined
  const memberAgentIds = stringList(teamInfo.memberAgents)

  const ids: string[] = []
  const addId = (id: string): void => {
    if (id.length > 0 && !ids.includes(id)) ids.push(id)
  }
  for (const member of rawMembers) {
    if (member !== null && typeof member === 'object' && typeof member.id === 'string') addId(member.id)
  }
  if (leadFromInfo !== undefined) addId(leadFromInfo)
  for (const id of memberAgentIds) addId(id)
  for (const id of refIds) addId(id)
  if (ids.length === 0) return null

  let leadId = leadFromInfo
  if (leadId === undefined && typeof json.agentName === 'string' && ids.includes(json.agentName)) {
    leadId = json.agentName
  }
  if (leadId === undefined) {
    const explicitLead = rawMembers.find((member) => member !== null && typeof member === 'object' && member.role === 'lead')
    if (explicitLead !== undefined && typeof explicitLead.id === 'string') leadId = explicitLead.id
  }
  if (leadId === undefined) leadId = refIds[0] ?? ids[0]

  const members: TeamMember[] = []
  for (const id of ids) {
    const rawMember = rawMembers.find((member) => member !== null && typeof member === 'object' && member.id === id)
    const ref = refById.get(id) ?? `./agents/${id}.md`
    const candidate = resolve(pkgRoot, ref)
    const personaPath = await fileExists(candidate) ? candidate : null
    const rawText = personaPath !== null ? await readText(personaPath) : null
    const meta = rawText !== null ? parsePersonaFrontmatter(rawText) : {}
    const role = rawMember !== undefined && typeof rawMember.role === 'string' && rawMember.role.length > 0
      ? rawMember.role
      : id === leadId ? 'lead' : 'member'
    const skillDirs = stringList(rawMember?.skills).map((value) => resolve(pkgRoot, value))
    members.push({
      id,
      name: pick(rawMember?.name) || pick(rawMember?.displayName) || meta.displayName || meta.name || id,
      role,
      duty: pick(rawMember?.profession) || pick(rawMember?.duty) || meta.profession || '',
      personaPath,
      skillDirs,
    })
  }
  const first = members[0]
  if (first === undefined) return null
  const lead = members.find((member) => member.role === 'lead') ?? first
  lead.role = 'lead'

  let leadPersonaText = ''
  if (lead.personaPath !== null) {
    const rawText = await readText(lead.personaPath)
    if (rawText !== null && rawText.trim().length > 0) leadPersonaText = normalizePersona(rawText, pkgRoot)
  }
  const name = pick(json.displayName) || plugin
  const profession = pick(json.profession) || ''
  const description = pick(json.displayDescription) || pick(json.description) || ''
  if (leadPersonaText.trim().length === 0) leadPersonaText = fallbackLeadPersona(name, profession, description)
  const skillDirs = await collectTeamSkillDirs(
    [join(pkgRoot, 'skills'), ...stringList(json.skills).map((value) => resolve(pkgRoot, value))],
    members,
  )
  return {
    kind: 'team',
    id: plugin,
    plugin,
    name,
    profession,
    description,
    avatar: typeof json.avatar === 'string' && json.avatar.length > 0 ? resolve(pkgRoot, json.avatar) : undefined,
    defaultInitPrompt: pick(json.defaultInitPrompt) || undefined,
    packageRoot: pkgRoot,
    members,
    leadPersonaPath: lead.personaPath,
    leadPersonaText,
    bridgeText: buildTeamBridge(members),
    skillDirs,
  }
}

/** Lower-case path segment safe against traversal (mirrors armory's safeSegment). */
function safeSegment(value: string): string {
  const safe = String(value).toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
  return safe || 'x'
}

/**
 * Parse the small subset of YAML frontmatter that persona files carry
 * (`name`, `role`, `displayName`, `profession`). Never throws.
 */
export function parsePersonaFrontmatter(text: string): PersonaFrontmatter {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(String(text))
  if (match === null) return {}
  const result: PersonaFrontmatter = {}
  const nested: { displayName?: { en?: string; zh?: string }; profession?: { en?: string; zh?: string } } = {}
  let current: 'displayName' | 'profession' | null = null
  for (const line of (match[1] ?? '').split(/\r?\n/)) {
    if (!/^\s/.test(line)) {
      current = null
      const top = /^([A-Za-z][A-Za-z0-9_]*):\s*(.*)$/.exec(line)
      if (top === null) continue
      const key = top[1] ?? ''
      const value = (top[2] ?? '').trim().replace(/^(['"])(.*)\1$/, '$2')
      if (key === 'displayName' || key === 'profession') {
        if (value.length > 0) result[key] = value
        else {
          current = key
          nested[key] = {}
        }
      } else if (key === 'name' || key === 'role') {
        if (value.length > 0) result[key] = value
      }
      continue
    }
    if (current === null) continue
    const item = /^\s+(en|zh):\s*(.*)$/.exec(line)
    if (item === null) continue
    const locale = item[1]
    const value = (item[2] ?? '').trim().replace(/^(['"])(.*)\1$/, '$2')
    if ((locale === 'en' || locale === 'zh') && value.length > 0) {
      const bucket = nested[current]
      if (bucket !== undefined) bucket[locale] = value
    }
  }
  for (const key of ['displayName', 'profession'] as const) {
    const value = nested[key]
    const resolved = value?.zh ?? value?.en
    if (result[key] === undefined && resolved !== undefined && resolved.length > 0) result[key] = resolved
  }
  return result
}

async function resolveTeamDir(teamsRoot: string, plugin: string): Promise<string> {
  const exact = resolve(teamsRoot, 'teams', plugin)
  if (await isDirectory(exact)) return exact
  const safe = resolve(teamsRoot, 'teams', safeSegment(plugin))
  if (await isDirectory(safe)) return safe
  return exact
}

async function locatePersonaPath(
  teamsRoot: string,
  teamDir: string,
  plugin: string,
  memberId: string,
  promptFile: string | undefined,
): Promise<string | null> {
  const names = [`${memberId}.md`, `${safeSegment(memberId)}.md`]
  if (promptFile !== undefined && promptFile.trim().length > 0) {
    const file = basename(promptFile.replace(/\\/g, '/'))
    if (file.length > 0) names.push(file)
  }
  const dirs = [
    teamDir,
    join(teamDir, 'agents'),
    join(teamsRoot, 'plugins', plugin, 'agents'),
    join(teamsRoot, plugin, 'agents'),
  ]
  for (const dir of dirs) {
    for (const name of names) {
      const candidate = resolve(dir, name)
      if (await fileExists(candidate)) return candidate
    }
  }
  return null
}

async function collectTeamSkillDirs(candidates: readonly string[], members: readonly TeamMember[]): Promise<string[]> {
  const dirs: string[] = []
  const seen = new Set<string>()
  const add = (path: string): void => {
    const resolved = resolve(path)
    if (!seen.has(resolved)) {
      seen.add(resolved)
      dirs.push(resolved)
    }
  }
  for (const candidate of candidates) {
    if (await isDirectory(candidate)) add(candidate)
  }
  for (const member of members) {
    for (const dir of member.skillDirs) add(dir)
  }
  return dirs
}

/** Marker heading of the appended team dispatch bridge. */
export const TEAM_BRIDGE_MARKER = '## DSH 团队协作桥接'

/**
 * Build the bridge section for a team: the member table (id, display name,
 * duty, absolute persona path) plus DSH subagent dispatch rules. The lead's
 * persona is not part of the table.
 */
export function buildTeamBridge(members: readonly TeamMember[]): string {
  const collaborators = members.filter((member) => member.role !== 'lead')
  const rows = collaborators.map((member) => {
    const persona = member.personaPath !== null ? `\`${member.personaPath}\`` : '（人设文件缺失，按职责执行）'
    return `| \`${member.id}\` | ${member.name || '-'} | ${member.duty || '-'} | ${persona} |`
  })
  return neutralizeTemplate([
    '',
    '---',
    '',
    TEAM_BRIDGE_MARKER,
    '',
    '本会话运行在 DeepSeek Harness（DSH）上，没有 WorkBuddy 的 TeamCreate/Agent 工具。团队成员编制已经固定，请按以下规则调度：',
    '',
    '1. **成员表**：主理人负责拆解目标、按顺序调度成员、汇总并交付；不得代替成员产出。',
    '2. **调度成员用 `subagent` 工具**：`description` 写 `<成员ID>：<阶段产出名>`；`prompt` 最前面必须先用 `read` 读取该成员的**人设文件原文**（见下表最后一列），原文之后接一行 `---`，再写本次任务、上游产出、期望交付物与验收标准。',
    '3. **顺序 SOP 必须阻塞等待**：有先后依赖的步骤调用 subagent 时必须传 `run_in_background: false`，等成员返回后再继续；只有互不依赖的并行任务才可后台运行。',
    '4. **成员产出原文转交**：子代理的最终回复就是该成员的专业产出，原文转交下一阶段，不改写、不代写、不编造。',
    '5. **追问用 `send_message`**：同一成员需要继续补充或修改时，用 `send_message` 复用它的会话，不要重新 spawn 同名成员。',
    '',
    '### 团队成员',
    '',
    '| 成员 ID | 名字 | 职责 | 人设文件（绝对路径） |',
    '| --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n'))
}

function fallbackLeadPersona(name: string, profession: string, description: string): string {
  const lines = [`你是「${name}」${profession.length > 0 ? `（${profession}）` : ''}的主理人（team lead）。`]
  if (description.length > 0) lines.push('', `团队定位：${description}`)
  lines.push('', '你的职责是理解用户目标、拆解任务、按顺序调度团队成员，并对最终交付负责。')
  return neutralizeTemplate(lines.join('\n'))
}

async function buildTeamFromDir(teamDir: string, repoDirName: string, teamsRoot: string): Promise<TeamEntry | null> {
  const files = (await readdir(teamDir).catch(() => [] as string[]))
    .filter((file) => !file.startsWith('.') && file.toLowerCase().endsWith('.md'))
    .sort()
  if (files.length === 0) return null

  const members: TeamMember[] = []
  for (const file of files) {
    const id = file.slice(0, -3)
    const personaPath = resolve(teamDir, file)
    const rawText = await readText(personaPath)
    const meta = rawText !== null ? parsePersonaFrontmatter(rawText) : {}
    const role = meta.role ?? (id.toLowerCase().endsWith('-lead') ? 'lead' : 'member')
    members.push({
      id,
      name: meta.displayName ?? meta.name ?? id,
      role,
      duty: meta.profession ?? '',
      personaPath,
      skillDirs: [],
    })
  }
  const first = members[0]
  if (first === undefined) return null
  const lead = members.find((member) => member.role === 'lead') ?? first
  lead.role = 'lead'

  let leadPersonaText = ''
  if (lead.personaPath !== null) {
    const rawText = await readText(lead.personaPath)
    if (rawText !== null && rawText.trim().length > 0) leadPersonaText = normalizePersona(rawText, teamDir)
  }
  const name = repoDirName
  const profession = lead.duty
  if (leadPersonaText.trim().length === 0) leadPersonaText = fallbackLeadPersona(name, profession, '')
  return {
    kind: 'team',
    id: repoDirName,
    plugin: repoDirName,
    name,
    profession,
    description: '',
    packageRoot: teamDir,
    members,
    leadPersonaPath: lead.personaPath,
    leadPersonaText,
    bridgeText: buildTeamBridge(members),
    skillDirs: await collectTeamSkillDirs([join(teamDir, 'skills')], members),
  }
}

async function buildTeamFromCacheEntry(raw: RawTeamEntry, teamsRoot: string): Promise<TeamEntry | null> {
  const plugin = String(raw.plugin ?? raw.id ?? '').trim()
  if (plugin.length === 0) return null
  const teamDir = await resolveTeamDir(teamsRoot, plugin)
  // Only cached teams with local member persona files are usable offline.
  if (!(await isDirectory(teamDir))) return null

  const members: TeamMember[] = []
  const seen = new Set<string>()
  const rawMembers = Array.isArray(raw.members) ? raw.members : []
  for (const member of rawMembers) {
    if (member === null || typeof member !== 'object') continue
    const id = typeof member.id === 'string' ? member.id.trim() : ''
    if (id.length === 0 || seen.has(id)) continue
    seen.add(id)
    const personaPath = await locatePersonaPath(
      teamsRoot,
      teamDir,
      plugin,
      id,
      typeof member.promptFile === 'string' ? member.promptFile : undefined,
    )
    const rawText = personaPath !== null ? await readText(personaPath) : null
    const meta = rawText !== null ? parsePersonaFrontmatter(rawText) : {}
    const skillDirs = stringList(member.skills).map((value) => resolve(teamDir, value))
    const role = typeof member.role === 'string' && member.role.length > 0
      ? member.role
      : meta.role ?? 'member'
    members.push({
      id,
      name: pick(member.displayName) || pick(member.name) || meta.displayName || meta.name || id,
      role,
      duty: pick(member.profession) || pick(member.duty) || meta.profession || '',
      personaPath,
      skillDirs,
    })
  }

  // Pick up any local persona files not listed in the manifest.
  const localFiles = await readdir(teamDir).catch(() => [] as string[])
  for (const file of localFiles.sort()) {
    if (file.startsWith('.') || !file.toLowerCase().endsWith('.md')) continue
    const id = file.slice(0, -3)
    if (seen.has(id)) continue
    const personaPath = resolve(teamDir, file)
    const rawText = await readText(personaPath)
    const meta = rawText !== null ? parsePersonaFrontmatter(rawText) : {}
    seen.add(id)
    members.push({
      id,
      name: meta.displayName ?? meta.name ?? id,
      role: meta.role ?? (id.toLowerCase().endsWith('-lead') ? 'lead' : 'member'),
      duty: meta.profession ?? '',
      personaPath,
      skillDirs: [],
    })
  }
  if (members.length === 0) return null

  const first = members[0]
  if (first === undefined) return null
  const lead = members.find((member) => member.role === 'lead') ?? first
  lead.role = 'lead'

  let leadPersonaText = ''
  if (lead.personaPath !== null) {
    const rawText = await readText(lead.personaPath)
    if (rawText !== null && rawText.trim().length > 0) leadPersonaText = normalizePersona(rawText, teamDir)
  }
  const id = plugin
  const name = pick(raw.displayName) || plugin
  const profession = pick(raw.profession) || ''
  const description = pick(raw.description) || pick(raw.displayDescription) || ''
  if (leadPersonaText.trim().length === 0) leadPersonaText = fallbackLeadPersona(name, profession, description)

  return {
    kind: 'team',
    id,
    plugin,
    name,
    profession,
    description,
    avatar: typeof raw.avatar === 'string' && raw.avatar.length > 0 ? raw.avatar : undefined,
    defaultInitPrompt: pick(raw.defaultInitPrompt) || undefined,
    packageRoot: teamDir,
    members,
    leadPersonaPath: lead.personaPath,
    leadPersonaText,
    bridgeText: buildTeamBridge(members),
    skillDirs: await collectTeamSkillDirs(
      [join(teamDir, 'skills'), join(teamsRoot, 'plugins', plugin, 'skills'), join(teamsRoot, plugin, 'skills')],
      members,
    ),
  }
}

/**
 * Scan `<teamsRoot>` for team experts from the dsh-side wb-market cache.
 * Sources:
 *   1. `<teamsRoot>/expert_center.json` entries with `expertType === 'team'`
 *      whose local persona dir `<teamsRoot>/teams/<plugin>/` exists;
 *   2. any other `<teamsRoot>/teams/*` directory with `.md` persona files
 *      (used as a fallback when the manifest is missing/corrupt).
 * Unreadable sources are skipped; this never throws.
 */
export async function loadTeams(teamsRoot: string): Promise<TeamEntry[]> {
  const teams: TeamEntry[] = []
  const seenDirs = new Set<string>()
  const manifestPath = join(teamsRoot, 'expert_center.json')
  const manifestText = await readText(manifestPath)
  if (manifestText !== null) {
    try {
      const manifest = JSON.parse(manifestText) as { experts?: unknown }
      const experts = Array.isArray(manifest.experts) ? manifest.experts : []
      for (const raw of experts) {
        if (raw === null || typeof raw !== 'object') continue
        const entry = raw as RawTeamEntry
        if (entry.expertType !== 'team') continue
        const team = await buildTeamFromCacheEntry(entry, teamsRoot)
        if (team !== null) {
          teams.push(team)
          seenDirs.add(resolve(team.packageRoot))
        }
      }
    } catch {
      // Corrupt manifest: fall back to directory discovery below.
    }
  }

  let dirNames: string[] = []
  try {
    dirNames = await readdir(join(teamsRoot, 'teams'))
  } catch {
    dirNames = []
  }
  for (const dirName of dirNames) {
    if (dirName.startsWith('.')) continue
    const dir = resolve(teamsRoot, 'teams', dirName)
    if (seenDirs.has(dir)) continue
    if (!(await isDirectory(dir))) continue
    const team = await buildTeamFromDir(dir, dirName, teamsRoot)
    if (team !== null) {
      teams.push(team)
      seenDirs.add(dir)
    }
  }
  teams.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return teams
}

/**
 * Resolve the injected persona text for a team: the (truncated) lead persona
 * followed by the dispatch bridge. `maxBytes` applies to the lead persona only;
 * the bridge is always appended in full so member paths stay intact.
 */
export function teamPersonaText(team: TeamEntry, maxBytes: number): string {
  const lead = team.leadPersonaText
  const truncated = lead.length > maxBytes
    ? `${lead.slice(0, maxBytes)}\n\n[persona truncated at ${maxBytes} bytes]`
    : lead
  return `${truncated}\n\n${team.bridgeText}`
}

/** Neutralize `{{...}}` groups so strict prompt interpolation cannot throw. */
export function neutralizeTemplate(text: string): string {
  return text.replace(/\{\{([^{}]*)\}\}/g, (_m, inner: string) => `[literal:${inner.trim()}]`)
}

/**
 * Normalize a persona body written for the CodeBuddy/WorkBuddy runtime:
 * - `${CODEBUDDY_PLUGIN_ROOT}` (and a couple of near aliases) → the package
 *   root's absolute path, so `node "$CODEBUDDY_PLUGIN_ROOT/scripts/run.js"`
 *   becomes a runnable absolute command;
 * - any other `${UPPER_CASE_VAR}` placeholder → an explicit
 *   `[UNRESOLVED:<var>]` marker (never silently injected);
 * - any `{{...}}` double-brace group → neutralized to `[literal:<inner>]`.
 *   dsh's `renderPrompt` interpolates `{{variable}}` STRICTLY against the
 *   registered variables (model/cwd/...) and has no escape syntax: an unknown
 *   `{{x}}` in an injected persona would make prompt assembly throw. Because
 *   personas are arbitrary third-party text, we neutralise every double-brace
 *   group so a persona can never break assembly.
 */
export function normalizePersona(text: string, pkgRoot: string): string {
  const stripped = stripFrontmatter(String(text))
  return neutralizeTemplate(
    stripped
      .replace(/\$\{CODEBUDDY_PLUGIN_ROOT\}/gi, pkgRoot)
      .replace(/\$\{([A-Z][A-Z0-9_]*)\}/g, (_m, key: string) => `[UNRESOLVED:${key}]`),
  )
}

/**
 * Remove a leading YAML `---` frontmatter block. The WorkBuddy agent files
 * carry `name`/`description`/emoji/vibe metadata that is not meant for the
 * model; injecting it as a pseudo section header wastes tokens.
 */
export function stripFrontmatter(text: string): string {
  const match = /^\uFEFF?---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text)
  return match === null ? text : text.slice(match[0].length)
}
