/**
 * Read-only local WorkBuddy expert library projection.
 *
 * Pure Node module (node:fs/promises + node:path only, no dsh imports, no
 * network, no cache, no installs): projects the packages scanned from the
 * local `root` catalog into the metadata shape the sidebar page consumes.
 */

import { readdir, readFile } from 'node:fs/promises'
import { basename, isAbsolute, join, relative, resolve } from 'node:path'
import type { CatalogEntry } from './catalog.ts'

export const MARKET_AVATAR_PATH = '/plugins/dsh-workbuddy-experts/market/avatar'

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
