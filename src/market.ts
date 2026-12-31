/**
 * Read-only local WorkBuddy expert library projection.
 *
 * Pure Node module (node:fs/promises + node:path only, no dsh imports, no
 * network, no cache, no installs): projects the packages scanned from the
 * local `root` catalog into the metadata shape the sidebar page consumes.
 */

import { readdir, readFile, realpath, stat } from 'node:fs/promises'
import { basename, extname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { CatalogEntry } from './catalog.ts'

export const MARKET_AVATAR_PATH = '/plugins/dsh-workbuddy-experts/market/avatar'

/** Limits for the read-only skill preview endpoints. */
export const MAX_SKILL_CONTENT_BYTES = 1024 * 1024
export const MAX_SKILL_FILE_BYTES = 256 * 1024
export const MAX_SKILL_ATTACHMENTS = 100
export const MAX_PERSONA_PREVIEW_BYTES = 512 * 1024

/** Text extensions that `/market/skill-file` may preview. */
export const SKILL_TEXT_EXTENSIONS: ReadonlySet<string> = new Set([
  '.md', '.markdown', '.txt', '.json', '.yaml', '.yml', '.js', '.mjs', '.cjs', '.jsx',
  '.ts', '.tsx', '.py', '.sh', '.bash', '.ps1', '.css', '.html', '.htm', '.xml', '.csv',
  '.toml', '.ini', '.cfg', '.conf', '.sql', '.bat', '.cmd',
])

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

/** Error carrying the HTTP status the read-only skill routes should return. */
export class MarketError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'MarketError'
    this.status = status
  }
}

const SAFE_NAME = /^[\p{L}\p{N}][\p{L}\p{N}._-]{0,127}$/u
const UNSAFE_PATH_PART = /[\u0000-\u001f<>:"|?*\\]/

/** A plugin/skill query value must be a single safe path segment. */
export function isSafeMarketName(value: string): boolean {
  return SAFE_NAME.test(value) && !value.includes('..')
}

function isInside(parent: string, child: string): boolean {
  const rel = relative(parent, child)
  return rel.length > 0 && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}

function normalizeRelativePath(raw: string): string | null {
  if (raw.length === 0 || raw.length > 512) return null
  if (raw.includes('\0') || raw.startsWith('/') || isAbsolute(raw)) return null
  const parts = raw.split('/')
  for (const part of parts) {
    if (part.length === 0 || part === '.' || part === '..') return null
    if (UNSAFE_PATH_PART.test(part) || part.trim() !== part) return null
  }
  return parts.join('/')
}

export type MarketKind = 'agent' | 'team'

export interface MarketSkill {
  name: string
  description: string
}

export interface MarketMember {
  id: string
  name: string
  profession: string
  role: string
  avatar?: string
}

/** One local expert/team as presented to the web UI (no persona bodies). */
export interface MarketEntry {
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
  skills: MarketSkill[]
  members: MarketMember[]
}

/** List projection (members and skill details omitted; `/market/detail` returns them). */
export type MarketListItem = Omit<MarketEntry, 'members' | 'skills'>

export interface MarketFilter {
  q?: string
  kind?: string
  category?: string
}

function categoryName(categoryId: string): string {
  return categoryId.replace(/^\d+-/, '')
}

function parseSkillFrontmatter(text: string): { name: string; description: string } {
  const match = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(text)
  if (match === null) return { name: '', description: '' }
  const body = match[1] ?? ''
  const field = (key: string): string => {
    const line = new RegExp(`^${key}:\\s*(.+)$`, 'm').exec(body)
    return line === null ? '' : (line[1] ?? '').trim().replace(/^(['"])(.*)\1$/, '$2')
  }
  return { name: field('name'), description: field('description') }
}

async function readSkill(skillDir: string): Promise<MarketSkill | null> {
  let raw: string
  try {
    raw = await readFile(join(skillDir, 'SKILL.md'), 'utf8')
  } catch {
    return null
  }
  const meta = parseSkillFrontmatter(raw)
  return { name: meta.name || basename(skillDir), description: meta.description }
}

async function isFile(path: string): Promise<boolean> {
  try {
    await readFile(path)
    return true
  } catch {
    return false
  }
}

/**
 * Collect skills from the catalog entry's skill dirs. A dir may itself be a
 * skill (`SKILL.md` inside) or a container whose immediate children are skills.
 */
export async function listSkills(skillDirs: readonly string[]): Promise<MarketSkill[]> {
  const byName = new Map<string, MarketSkill>()
  const add = async (dir: string): Promise<void> => {
    const skill = await readSkill(dir)
    if (skill !== null && !byName.has(skill.name)) byName.set(skill.name, skill)
  }
  for (const raw of skillDirs) {
    const dir = resolve(raw)
    if (await isFile(join(dir, 'SKILL.md'))) {
      await add(dir)
      continue
    }
    let children: string[]
    try {
      children = await readdir(dir)
    } catch {
      continue
    }
    for (const child of children) {
      if (child.startsWith('.')) continue
      await add(join(dir, child))
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** Project one scanned catalog entry into local market metadata. */
export async function projectEntry(entry: CatalogEntry): Promise<MarketEntry> {
  const skills = await listSkills(entry.skillDirs)
  const encodedId = encodeURIComponent(entry.id)
  const avatar = entry.avatar !== undefined ? `${MARKET_AVATAR_PATH}?id=${encodedId}` : ''
  if (entry.kind === 'expert') {
    return {
      id: entry.id,
      plugin: entry.id,
      kind: 'agent',
      name: entry.name,
      profession: entry.profession,
      description: entry.description,
      tags: entry.tags,
      categoryId: entry.categoryId,
      categoryName: categoryName(entry.categoryId),
      avatar,
      memberCount: 0,
      leadName: null,
      skillCount: skills.length,
      defaultInitPrompt: entry.defaultInitPrompt,
      skills,
      members: [],
    }
  }
  const lead = entry.members.find((member) => member.role === 'lead')
  return {
    id: entry.id,
    plugin: entry.plugin,
    kind: 'team',
    name: entry.name,
    profession: entry.profession,
    description: entry.description,
    tags: entry.tags,
    categoryId: entry.categoryId,
    categoryName: categoryName(entry.categoryId),
    avatar,
    memberCount: entry.members.filter((member) => member.role !== 'lead').length,
    leadName: lead?.name ?? null,
    skillCount: skills.length,
    defaultInitPrompt: entry.defaultInitPrompt,
    skills,
    members: entry.members.map((member) => ({
      id: member.id,
      name: member.name,
      profession: member.duty,
      role: member.role,
      avatar: member.avatar !== undefined
        ? `${MARKET_AVATAR_PATH}?id=${encodedId}&member=${encodeURIComponent(member.id)}`
        : undefined,
    })),
  }
}

export async function projectCatalog(entries: readonly CatalogEntry[]): Promise<MarketEntry[]> {
  return Promise.all(entries.map(projectEntry))
}

export function toListItem(entry: MarketEntry): MarketListItem {
  const { members: _members, skills: _skills, ...item } = entry
  return item
}

/** Filter projected local entries by search text, kind and category. */
export function filterMarketEntries(entries: readonly MarketEntry[], filter: MarketFilter): MarketEntry[] {
  const q = filter.q?.trim().toLowerCase() ?? ''
  const kind = filter.kind === 'expert' ? 'agent' : filter.kind
  const category = filter.category?.trim() ?? ''
  return entries.filter((entry) => {
    if ((kind === 'agent' || kind === 'team') && entry.kind !== kind) return false
    if (category.length > 0 && entry.categoryId !== category) return false
    if (q.length > 0) {
      const haystack = [entry.id, entry.name, entry.profession, entry.description, entry.categoryName, ...entry.tags]
        .join('\n')
        .toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })
}

/** Resolve an entry/member avatar file path, restricted to the package root. */
export function resolveAvatarPath(entries: readonly CatalogEntry[], id: string, memberId?: string | null): string | null {
  const entry = entries.find((candidate) => candidate.id === id)
  if (entry === undefined) return null
  let avatar: string | undefined
  if (entry.kind === 'team' && typeof memberId === 'string' && memberId.length > 0) {
    avatar = entry.members.find((member) => member.id === memberId)?.avatar
  } else {
    avatar = entry.avatar
  }
  if (avatar === undefined) return null
  const abs = resolve(avatar)
  const rel = relative(resolve(entry.packageRoot), abs)
  if (rel.length === 0 || rel.startsWith('..') || isAbsolute(rel)) return null
  return abs
}

/** Public plugin id of an entry, as accepted by the skill preview routes. */
export function marketPluginOf(entry: CatalogEntry): string {
  return entry.kind === 'team' ? entry.plugin : entry.id
}

interface LocatedSkill {
  entry: CatalogEntry
  dir: string
  dirName: string
  meta: MarketSkill
  content: string
}

async function safeRealpath(path: string): Promise<string | null> {
  try {
    return await realpath(path)
  } catch {
    return null
  }
}

async function regularFileInfo(path: string): Promise<{ size: number } | null> {
  try {
    const info = await stat(path)
    return info.isFile() ? { size: info.size } : null
  } catch {
    return null
  }
}

/**
 * Locate one skill directory inside an entry's packages: same direct-dir /
 * container-child scan as `listSkills`, but every candidate and SKILL.md is
 * realpath-checked to stay inside the skill container and package root.
 */
async function locateSkill(entries: readonly CatalogEntry[], plugin: string, skill: string): Promise<LocatedSkill> {
  if (!isSafeMarketName(plugin)) throw new MarketError(400, '非法的专家标识')
  if (!isSafeMarketName(skill)) throw new MarketError(400, '非法的技能标识')
  const entry = entries.find((candidate) => marketPluginOf(candidate) === plugin)
  if (entry === undefined) throw new MarketError(404, `未找到本地专家 "${plugin}"`)
  const packageRoot = await safeRealpath(entry.packageRoot)
  if (packageRoot === null) throw new MarketError(404, `未找到本地专家 "${plugin}"`)

  const visited = new Set<string>()
  let frontmatterMatch: LocatedSkill | null = null

  const consider = async (container: string, candidate: string): Promise<LocatedSkill | null> => {
    const realCandidate = await safeRealpath(candidate)
    if (realCandidate === null) return null
    if (realCandidate !== container && !isInside(container, realCandidate)) return null
    if (!isInside(packageRoot, realCandidate)) return null
    if (visited.has(realCandidate)) return null
    visited.add(realCandidate)
    const realMd = await safeRealpath(join(realCandidate, 'SKILL.md'))
    if (realMd === null || !isInside(realCandidate, realMd)) return null
    const mdInfo = await regularFileInfo(realMd)
    if (mdInfo === null) return null
    const dirName = basename(candidate)
    if (mdInfo.size > MAX_SKILL_CONTENT_BYTES) {
      if (dirName === skill) throw new MarketError(413, '技能说明 SKILL.md 超过预览大小上限')
      return null
    }
    let raw: string
    try {
      raw = await readFile(realMd, 'utf8')
    } catch {
      return null
    }
    const parsed = parseSkillFrontmatter(raw)
    const meta: MarketSkill = { name: parsed.name || dirName, description: parsed.description }
    const located: LocatedSkill = { entry, dir: realCandidate, dirName, meta, content: raw }
    if (dirName === skill) return located
    if (frontmatterMatch === null && meta.name === skill) frontmatterMatch = located
    return null
  }

  for (const rawDir of entry.skillDirs) {
    const container = await safeRealpath(resolve(rawDir))
    if (container === null || !isInside(packageRoot, container)) continue
    const isDirect = (await regularFileInfo(join(container, 'SKILL.md'))) !== null
    const direct = await consider(container, container)
    if (direct !== null) return direct
    if (isDirect) continue
    let children: string[]
    try {
      children = await readdir(container)
    } catch {
      continue
    }
    children.sort()
    for (const child of children) {
      if (child.startsWith('.')) continue
      const found = await consider(container, join(container, child))
      if (found !== null) return found
    }
  }
  if (frontmatterMatch !== null) return frontmatterMatch
  throw new MarketError(404, `未找到技能 "${skill}"`)
}

async function listSkillAttachments(skillDir: string): Promise<{ attachments: MarketSkillFile[]; truncated: boolean }> {
  const files: MarketSkillFile[] = []
  let truncated = false
  const walk = async (dir: string, prefix: string): Promise<void> => {
    if (truncated) return
    const items = await readdir(dir, { withFileTypes: true }).catch(() => null)
    if (items === null) return
    items.sort((a, b) => a.name.localeCompare(b.name))
    for (const item of items) {
      if (truncated) return
      if (item.name.startsWith('.')) continue
      const abs = join(dir, item.name)
      const rel = prefix.length > 0 ? `${prefix}/${item.name}` : item.name
      if (item.isDirectory()) {
        await walk(abs, rel)
        continue
      }
      // Symlinks are skipped outright, so they can never escape the skill dir.
      if (!item.isFile() || rel === 'SKILL.md') continue
      if (files.length >= MAX_SKILL_ATTACHMENTS) {
        truncated = true
        return
      }
      const info = await regularFileInfo(abs)
      if (info === null) continue
      files.push({ path: rel, size: info.size })
    }
  }
  await walk(skillDir, '')
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0))
  return { attachments: files, truncated }
}

/** Read one skill's SKILL.md content and its attachment list (read-only, local). */
export async function readMarketSkill(
  entries: readonly CatalogEntry[],
  plugin: string,
  skill: string,
): Promise<MarketSkillDetail> {
  const located = await locateSkill(entries, plugin, skill)
  const { attachments, truncated } = await listSkillAttachments(located.dir)
  return {
    plugin: marketPluginOf(located.entry),
    id: located.dirName,
    name: located.meta.name,
    description: located.meta.description,
    content: located.content,
    attachments,
    attachmentsTruncated: truncated,
  }
}

/** Read one text attachment inside a skill directory, with path/size/type checks. */
export async function readMarketSkillFile(
  entries: readonly CatalogEntry[],
  plugin: string,
  skill: string,
  rawPath: string,
): Promise<MarketSkillFileContent> {
  const normalized = normalizeRelativePath(rawPath)
  if (normalized === null) throw new MarketError(400, '非法的文件路径')
  const located = await locateSkill(entries, plugin, skill)
  const abs = resolve(located.dir, normalized)
  if (!isInside(located.dir, abs)) throw new MarketError(400, '非法的文件路径')
  const realFile = await safeRealpath(abs)
  if (realFile === null) throw new MarketError(404, `未找到文件 "${normalized}"`)
  if (!isInside(located.dir, realFile)) throw new MarketError(400, '文件路径超出技能目录')
  const info = await regularFileInfo(realFile)
  if (info === null) throw new MarketError(404, `未找到文件 "${normalized}"`)
  if (!SKILL_TEXT_EXTENSIONS.has(extname(normalized).toLowerCase())) {
    throw new MarketError(400, '该文件类型不支持文本预览')
  }
  if (info.size > MAX_SKILL_FILE_BYTES) throw new MarketError(413, '文件超过预览大小上限（256 KB）')
  let data: Buffer
  try {
    data = await readFile(realFile)
  } catch {
    throw new MarketError(404, `未找到文件 "${normalized}"`)
  }
  if (data.length > MAX_SKILL_FILE_BYTES) throw new MarketError(413, '文件超过预览大小上限（256 KB）')
  if (data.includes(0)) throw new MarketError(400, '该文件不是文本文件')
  return { path: normalized, content: data.toString('utf8').replace(/^\uFEFF/, ''), size: data.length }
}

/**
 * Read one team member's persona markdown (or a single expert's primary
 * persona) from the local package. Paths are realpath-checked against both the
 * package root and the configured catalog root.
 */
export async function readMarketMember(
  entries: readonly CatalogEntry[],
  root: string,
  plugin: string,
  member?: string | null,
): Promise<MarketMemberDetail> {
  if (!isSafeMarketName(plugin)) throw new MarketError(400, '非法的专家标识')
  const entry = entries.find((candidate) => marketPluginOf(candidate) === plugin)
  if (entry === undefined) throw new MarketError(404, `未找到本地专家 "${plugin}"`)
  const realRoot = await safeRealpath(root)
  const realPackage = await safeRealpath(entry.packageRoot)
  if (realRoot === null || realPackage === null || !isInside(realRoot, realPackage)) {
    throw new MarketError(404, `未找到本地专家 "${plugin}"`)
  }

  let id: string
  let name: string
  let profession: string
  let role: string
  let personaPath: string
  if (entry.kind === 'team') {
    const requested = typeof member === 'string' ? member : ''
    if (requested.length === 0) throw new MarketError(400, '缺少成员 id')
    if (!isSafeMarketName(requested)) throw new MarketError(400, '非法的成员标识')
    const found = entry.members.find((candidate) => candidate.id === requested)
    if (found === undefined) throw new MarketError(404, `未找到成员 "${requested}"`)
    if (found.personaPath === null) throw new MarketError(404, `成员 "${requested}" 未提供本地人设文件`)
    id = found.id
    name = found.name
    profession = found.duty
    role = found.role
    personaPath = found.personaPath
  } else {
    if (typeof member === 'string' && member.length > 0) {
      if (!isSafeMarketName(member)) throw new MarketError(400, '非法的成员标识')
      if (member !== entry.id) throw new MarketError(404, `未找到成员 "${member}"`)
    }
    const primary = entry.personas[0]
    if (primary === undefined) throw new MarketError(404, `专家 "${plugin}" 未提供本地人设文件`)
    id = entry.id
    name = entry.name
    profession = entry.profession
    role = 'expert'
    personaPath = primary.path
  }

  const abs = await safeRealpath(resolve(personaPath))
  if (abs === null) throw new MarketError(404, '未找到人设文件')
  if (!isInside(realPackage, abs) || !isInside(realRoot, abs)) throw new MarketError(400, '人设路径超出本地专家目录')
  const info = await regularFileInfo(abs)
  if (info === null) throw new MarketError(404, '未找到人设文件')
  if (info.size > MAX_PERSONA_PREVIEW_BYTES) throw new MarketError(413, '人设文件超过预览大小上限（512 KB）')
  let data: Buffer
  try {
    data = await readFile(abs)
  } catch {
    throw new MarketError(404, '未找到人设文件')
  }
  if (data.length > MAX_PERSONA_PREVIEW_BYTES) throw new MarketError(413, '人设文件超过预览大小上限（512 KB）')
  if (data.includes(0)) throw new MarketError(400, '人设文件不是文本文件')
  return {
    id,
    name,
    profession,
    role,
    content: data.toString('utf8').replace(/^\uFEFF/, ''),
    path: relative(realRoot, abs).split(sep).join('/'),
  }
}
