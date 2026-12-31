/**
 * Offline smoke test for dsh-workbuddy-experts pure logic.
 *
 * Imports the pure Node modules directly from TypeScript source (Node 26
 * strips types) so no dsh runtime, build, or network is needed:
 *   - catalog scanning (agent-only filter, persona read, path normalization)
 *   - local market projection (read-only, from the scanned local root)
 *   - selection persistence (file round-trip)
 *
 * Run: `node scripts/verify.mjs`
 */

import { mkdtemp, writeFile, rm, readFile, mkdir, stat, symlink } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import assert from 'node:assert/strict'

import {
  loadCatalog, buildTeamBridge, teamPersonaText,
  normalizePersona, stripFrontmatter, neutralizeTemplate, TEAM_BRIDGE_MARKER,
} from '../src/catalog.ts'
import {
  SelectionStore, encodeSelection, decodeSelection, resolvePath, resolveDshHome,
  defaultStateFile, defaultLogFile, expandHomePath, ensureParentDir, migrateLegacyState,
} from '../src/state.ts'
import { sessionIdOf } from '../src/expert-provider.ts'
import {
  createExpertPersonaSection, EXPERT_PERSONA_SECTION, EXPERT_PERSONA_REPLACEMENT,
  EXPERT_PERSONA_REVOKED_TEXT, EXPERT_PERSONA_RETIREMENT,
} from '../src/persona.ts'
import {
  MARKET_AVATAR_PATH, projectCatalog, toListItem, filterMarketEntries,
  resolveAvatarPath, listSkills, readMarketSkill, readMarketSkillFile, readMarketMember,
  MarketError, MAX_SKILL_ATTACHMENTS, MAX_SKILL_FILE_BYTES, MAX_PERSONA_PREVIEW_BYTES,
} from '../src/market.ts'
import * as marketModule from '../src/market.ts'

const root = await mkdtemp(join(tmpdir(), 'dsh-workbuddy-experts-'))
let passed = 0

async function check(name, fn) {
  try {
    await fn()
    passed += 1
    console.log(`ok - ${name}`)
  } catch (err) {
    console.error(`FAIL - ${name}`)
    console.error(err)
    process.exitCode = 1
  }
}

// ── catalog ────────────────────────────────────────────────────────────────
await check('catalog: scans agent experts and skips empty teams/unreadable', async () => {
  const senior = join(root, 'senior-expert')
  const team = join(root, 'some-team')
  await mkdir(join(senior, '.codebuddy-plugin'), { recursive: true })
  await mkdir(join(senior, 'agents'), { recursive: true })
  await mkdir(join(team, '.codebuddy-plugin'), { recursive: true })
  await Promise.all([
    writeFile(join(senior, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'senior-expert',
      expertType: 'agent',
      displayName: { zh: '吴八哥' },
      profession: { zh: '高级开发工程师' },
      agents: ['./agents/senior.md'],
    })),
    writeFile(join(senior, 'agents', 'senior.md'), '---\nname: senior\n---\n# 人格\n你好\n'),
    writeFile(join(team, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({ name: 'some-team', expertType: 'team', agents: [] })),
    writeFile(join(root, 'broken'), 'not a plugin at all'),
  ])

  const catalog = await loadCatalog(root)
  assert.equal(catalog.length, 1, 'only the non-empty agent expert is kept')
  const [entry] = catalog
  assert.equal(entry.kind, 'expert')
  assert.equal(entry.id, 'senior-expert')
  assert.equal(entry.name, '吴八哥')
  assert.equal(entry.personas.length, 1)
  assert.ok(entry.personas[0].text.includes('你好'))
})

await check('catalog: parses team packages from root (teamInfo/members/agents) and keeps experts', async () => {
  const pkgRoot = join(root, 'packages')
  const teamDir = join(pkgRoot, 'chat-team')
  const expertDir = join(pkgRoot, 'solo-expert')
  await mkdir(join(teamDir, '.codebuddy-plugin'), { recursive: true })
  await mkdir(join(teamDir, 'agents'), { recursive: true })
  await mkdir(join(expertDir, '.codebuddy-plugin'), { recursive: true })
  await mkdir(join(expertDir, 'agents'), { recursive: true })
  await Promise.all([
    writeFile(join(teamDir, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'chat-team',
      expertType: 'team',
      agentName: 'chat-team-lead',
      displayName: { zh: '测试专家团' },
      profession: { zh: '测试团队职责' },
      displayDescription: { zh: '测试团队描述' },
      defaultInitPrompt: { zh: '开始测试' },
      avatar: 'avatars/team.png',
      agents: ['./agents/chat-team-lead.md', './agents/worker-a.md'],
      teamInfo: { leadAgent: 'chat-team-lead', memberAgents: ['worker-a'] },
      members: [
        { id: 'chat-team-lead', name: { zh: '团长' }, profession: { zh: '主理人' }, role: 'lead' },
        { id: 'worker-a', name: { zh: '成员甲' }, profession: { zh: '分析师' }, role: 'member' },
      ],
    })),
    writeFile(join(teamDir, 'agents', 'chat-team-lead.md'), '---\nname: chat-team-lead\n---\n# 主理人\n你是团长\n保留 {{literal}} 原样\n'),
    writeFile(join(teamDir, 'agents', 'worker-a.md'), '---\nname: worker-a\ndisplayName: 成员甲\nprofession: 分析师\n---\n你是成员甲\n'),
    writeFile(join(expertDir, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'solo-expert', expertType: 'agent', displayName: { zh: '单专家' }, agents: ['./agents/solo.md'],
    })),
    writeFile(join(expertDir, 'agents', 'solo.md'), '你是单专家\n'),
  ])

  const catalog = await loadCatalog(pkgRoot)
  assert.equal(catalog.length, 2)
  const team = catalog.find((entry) => entry.kind === 'team')
  const expert = catalog.find((entry) => entry.kind === 'expert')
  assert.ok(team !== undefined, 'team package discovered')
  assert.ok(expert !== undefined && expert.id === 'solo-expert', 'single expert still discovered')

  assert.equal(team.id, 'chat-team')
  assert.equal(team.name, '测试专家团')
  assert.equal(team.description, '测试团队描述')
  assert.equal(team.defaultInitPrompt, '开始测试')
  assert.equal(team.members.length, 2)
  assert.equal(team.leadPersonaPath, resolve(teamDir, 'agents', 'chat-team-lead.md'))
  assert.ok(team.leadPersonaText.includes('你是团长'))
  assert.ok(team.leadPersonaText.includes('[literal:literal]'), 'lead persona {{ }} neutralized')
  const worker = team.members.find((member) => member.id === 'worker-a')
  assert.ok(worker !== undefined)
  assert.equal(worker.role, 'member')
  assert.equal(worker.name, '成员甲')
  assert.equal(worker.duty, '分析师')
  assert.ok(worker.personaPath !== null && isAbsolute(worker.personaPath))
  assert.ok(worker.personaPath.endsWith(join('agents', 'worker-a.md')))
  assert.ok(team.bridgeText.includes('worker-a'))
  assert.ok(team.bridgeText.includes(worker.personaPath))
  assert.ok(!team.bridgeText.includes('| `chat-team-lead` |'), 'lead excluded from member table')
  assert.ok(team.bridgeText.includes('subagent'))
  assert.ok(team.bridgeText.includes('run_in_background: false'))
  assert.ok(team.bridgeText.includes('send_message'))
  assert.ok(team.bridgeText.includes('read'))
  assert.ok(team.bridgeText.includes(TEAM_BRIDGE_MARKER))
})

await check('teams: root package fallback lead, skill dirs, bridge neutralization and truncation', async () => {
  const pkgRoot = join(root, 'team-fallback')
  const teamDir = join(pkgRoot, 'partial-team')
  await mkdir(join(teamDir, '.codebuddy-plugin'), { recursive: true })
  await mkdir(join(teamDir, 'agents'), { recursive: true })
  await mkdir(join(teamDir, 'skills', 'team-skill'), { recursive: true })
  await mkdir(join(teamDir, 'member-skills', 'member-skill'), { recursive: true })
  await Promise.all([
    writeFile(join(teamDir, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'partial-team',
      expertType: 'team',
      displayName: { zh: '兜底团' },
      profession: { zh: '兜底职责' },
      displayDescription: { zh: '兜底描述' },
      agents: ['./agents/partial-lead.md', './agents/partial-worker.md'],
      teamInfo: { leadAgent: 'partial-lead', memberAgents: ['partial-worker'] },
      members: [
        { id: 'partial-lead', role: 'lead', name: { zh: '组长' }, profession: { zh: '主理人' } },
        { id: 'partial-worker', role: 'member', name: { zh: '{{组员}}' }, profession: { zh: '执行' }, skills: ['./member-skills', './member-skills'] },
      ],
    })),
    // Lead md is intentionally missing to exercise the fallback lead persona.
    writeFile(join(teamDir, 'agents', 'partial-worker.md'), '---\nname: partial-worker\n---\n你是组员\n'),
    writeFile(join(teamDir, 'skills', 'team-skill', 'SKILL.md'), '---\nname: team-skill\ndescription: demo\n---\nbody\n'),
    writeFile(join(teamDir, 'member-skills', 'member-skill', 'SKILL.md'), '---\nname: member-skill\ndescription: demo\n---\nbody\n'),
  ])

  const entries = await loadCatalog(pkgRoot)
  assert.equal(entries.length, 1)
  const [team] = entries
  assert.equal(team.kind, 'team')
  assert.equal(team.id, 'partial-team')
  assert.equal(team.name, '兜底团')
  assert.equal(team.members.length, 2)
  assert.equal(team.leadPersonaPath, null)
  assert.ok(team.leadPersonaText.includes('兜底团'), 'lead fallback mentions team name')
  const worker = team.members.find((member) => member.id === 'partial-worker')
  assert.ok(worker !== undefined && worker.personaPath !== null)
  assert.ok(!team.bridgeText.includes('{{'), 'bridge neutralizes double braces')
  assert.ok(team.bridgeText.includes('[literal:组员]'))
  assert.ok(team.bridgeText.includes(worker.personaPath))
  assert.ok(team.skillDirs.includes(resolve(teamDir, 'skills')))
  assert.ok(team.skillDirs.includes(resolve(teamDir, 'member-skills')))
  assert.equal(team.skillDirs.length, 2, 'skill dirs deduped')

  const composed = teamPersonaText(team, 5)
  assert.ok(composed.startsWith(team.leadPersonaText.slice(0, 5)))
  assert.ok(composed.includes('[persona truncated at 5 bytes]'), 'only lead is truncated')
  assert.ok(composed.includes(worker.personaPath), 'bridge appended in full')
  assert.ok(composed.includes(TEAM_BRIDGE_MARKER))

  // Missing or empty root returns an empty catalog.
  assert.deepEqual(await loadCatalog(join(root, 'no-such-root')), [])
  const emptyDir = join(root, 'empty-root')
  await mkdir(emptyDir, { recursive: true })
  assert.deepEqual(await loadCatalog(emptyDir), [])
})

await check('teams: buildTeamBridge neutralizes member text and handles missing persona', () => {
  const bridge = buildTeamBridge([
    { id: 'lead', name: 'Lead', role: 'lead', duty: 'lead', personaPath: null, skillDirs: [] },
    { id: 'm1', name: '{{evil}}', role: 'member', duty: '分析', personaPath: null, skillDirs: [] },
  ])
  assert.ok(bridge.includes('[literal:evil]'))
  assert.ok(bridge.includes('人设文件缺失'))
  assert.ok(bridge.includes('| `m1` |'))
  assert.equal(neutralizeTemplate('a {{x}} b'), 'a [literal:x] b')
})

await check('catalog: normalizePersona expands CODEBUDDY_PLUGIN_ROOT and flags unknown vars', () => {
  const rootToken = '$' + '{CODEBUDDY_PLUGIN_ROOT}'
  const inText = `node "${rootToken}/scripts/run.js" init\nother ${'$'}{UNKNOWN_VAR}`
  const out = normalizePersona(inText, 'C:\\pkg')
  assert.ok(out.includes('C:\\pkg/scripts/run.js'), 'root expanded into the command')
  assert.ok(out.includes('[UNRESOLVED:UNKNOWN_VAR]'), 'unknown var is flagged, not injected silently')
  assert.ok(!out.includes(rootToken), 'no placeholder remains')
})

await check('catalog: strips YAML frontmatter from the injected persona', () => {
  const withFm = '---\nname: senior\ndescription: x\n---\n# 正文\n你好'
  assert.ok(!stripFrontmatter(withFm).includes('description: x'))
  assert.ok(stripFrontmatter(withFm).includes('# 正文'))
  assert.equal(stripFrontmatter('plain text'), 'plain text')
})

// ── selection persistence ──────────────────────────────────────────────────
await check('state: selection persists across store instances (file truth)', async () => {
  const file = join(root, 'state', 'selection.json')
  const s1 = new SelectionStore(file)
  await s1.set('session-alpha', 'senior-expert')
  await s1.set('session-beta', null)

  // A brand-new instance must read the same file back (survives restart).
  const s2 = new SelectionStore(file)
  assert.equal(await s2.get('session-alpha'), 'senior-expert')
  assert.equal(await s2.get('session-beta'), null)

  const onDisk = JSON.parse(await readFile(file, 'utf8'))
  assert.equal(onDisk['session-alpha'], 'senior-expert')
})

await check('state: team/expert selection encoding is backward compatible with legacy expert ids', async () => {
  assert.deepEqual(decodeSelection('senior-expert'), { kind: 'expert', id: 'senior-expert' })
  assert.deepEqual(decodeSelection('team:tax-compliance-team'), { kind: 'team', id: 'tax-compliance-team' })
  assert.equal(decodeSelection(null), null)
  assert.equal(decodeSelection(''), null)
  assert.equal(decodeSelection('team:'), null)
  assert.equal(encodeSelection({ kind: 'expert', id: 'senior-expert' }), 'senior-expert')
  assert.equal(encodeSelection({ kind: 'team', id: 'tax-compliance-team' }), 'team:tax-compliance-team')
  assert.equal(encodeSelection(null), null)

  // A legacy file with bare expert ids loads as experts; new writes encode teams.
  const file = join(root, 'state', 'legacy.json')
  await mkdir(join(root, 'state'), { recursive: true })
  await writeFile(file, JSON.stringify({ 'legacy-session': 'senior-expert' }))
  const store = new SelectionStore(file)
  assert.deepEqual(await store.getSelection('legacy-session'), { kind: 'expert', id: 'senior-expert' })
  await store.setSelection('team-session', { kind: 'team', id: 'chatlaw-team' })
  await store.setSelection('clear-session', null)

  const reread = new SelectionStore(file)
  assert.deepEqual(await reread.getSelection('legacy-session'), { kind: 'expert', id: 'senior-expert' })
  assert.deepEqual(await reread.getSelection('team-session'), { kind: 'team', id: 'chatlaw-team' })
  assert.equal(await reread.getSelection('clear-session'), null)
  const onDisk = JSON.parse(await readFile(file, 'utf8'))
  assert.equal(onDisk['legacy-session'], 'senior-expert')
  assert.equal(onDisk['team-session'], 'team:chatlaw-team')
  assert.equal(onDisk['clear-session'], undefined)
})

await check('skill provider: subagent scope maps to its parent session id', () => {
  const parent = { id: 'parent-session' }
  const subagent = {
    id: 'child-session',
    session: {
      id: 'child-session',
      header: { origin: 'subagent', parentSession: 'parent-session' },
    },
  }
  assert.equal(sessionIdOf(subagent), 'parent-session')
  assert.equal(sessionIdOf({ id: 'plain-session', session: { id: 'plain-session', header: {} } }), 'plain-session')
  assert.equal(sessionIdOf({ id: 'side-session', session: { id: 'side-session', header: { origin: 'side', parentSession: 'parent-session' } } }), 'side-session')
  assert.equal(sessionIdOf(parent), 'parent-session')
  assert.equal(sessionIdOf(null), null)
})

await check('catalog: neutralizes double-brace groups (strict interpolation safety)', () => {
  const out = normalizePersona('keep {{model}} literal and {{a b}} too', 'C:\\pkg')
  assert.ok(out.includes('[literal:model]'))
  assert.ok(out.includes('[literal:a b]'))
  assert.ok(!out.includes('{{'))
})

// ── local expert library projection ────────────────────────────────────────
const marketRoot = join(root, 'local-market-root')

async function writeLocalMarketFixture() {
  const expertDir = join(marketRoot, 'local-expert')
  const teamDir = join(marketRoot, 'local-team')
  await mkdir(join(expertDir, '.codebuddy-plugin'), { recursive: true })
  await mkdir(join(expertDir, 'agents'), { recursive: true })
  await mkdir(join(expertDir, 'assets'), { recursive: true })
  await mkdir(join(expertDir, 'skills', 'local-skill'), { recursive: true })
  await mkdir(join(teamDir, '.codebuddy-plugin'), { recursive: true })
  await mkdir(join(teamDir, 'agents'), { recursive: true })
  await mkdir(join(teamDir, 'avatars'), { recursive: true })
  await mkdir(join(teamDir, 'skills', 'declared-skill'), { recursive: true })
  await mkdir(join(teamDir, 'skills', 'container-skill'), { recursive: true })
  await Promise.all([
    writeFile(join(expertDir, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'local-expert',
      expertType: 'agent',
      displayName: { zh: '本地专家', en: 'Local Expert' },
      profession: { zh: '产品经理' },
      displayDescription: { zh: '本地专家描述' },
      tags: [{ zh: '需求' }, { en: 'PRD' }],
      categoryId: '01-ProductDesign',
      avatar: 'assets/avatar.png',
      agents: ['./agents/main.md'],
    })),
    writeFile(join(expertDir, 'agents', 'main.md'), '你是本地专家\n'),
    writeFile(join(expertDir, 'skills', 'local-skill', 'SKILL.md'), '---\nname: local-skill\ndescription: 本地技能描述\n---\nbody\n'),
    writeFile(join(expertDir, 'assets', 'avatar.png'), 'png'),
    writeFile(join(teamDir, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'local-team',
      expertType: 'team',
      agentName: 'local-lead',
      displayName: { zh: '本地专家团' },
      profession: { zh: '团队职责' },
      displayDescription: { zh: '团队描述' },
      tags: [{ zh: '协作' }],
      categoryId: '11-SecurityCompliance',
      avatar: 'avatars/team.png',
      agents: ['./agents/local-lead.md', './agents/local-member.md'],
      skills: ['./skills/declared-skill'],
      teamInfo: { leadAgent: 'local-lead', memberAgents: ['local-member'] },
      members: [
        { id: 'local-lead', name: { zh: '团长' }, profession: { zh: '主理人' }, role: 'lead', avatar: 'avatars/lead.png' },
        { id: 'local-member', name: { zh: '成员甲' }, profession: { zh: '分析师' }, role: 'member', avatar: 'avatars/member.png' },
      ],
    })),
    writeFile(join(teamDir, 'agents', 'local-lead.md'), '你是团长\n'),
    writeFile(join(teamDir, 'agents', 'local-member.md'), '你是成员甲\n'),
    writeFile(join(teamDir, 'skills', 'declared-skill', 'SKILL.md'), '---\nname: declared-skill\ndescription: 声明技能\n---\nbody\n'),
    writeFile(join(teamDir, 'skills', 'container-skill', 'SKILL.md'), '---\nname: container-skill\ndescription: 容器技能\n---\nbody\n'),
    writeFile(join(teamDir, 'avatars', 'team.png'), 'png'),
    writeFile(join(teamDir, 'avatars', 'lead.png'), 'png'),
    writeFile(join(teamDir, 'avatars', 'member.png'), 'png'),
  ])
}

await check('market: projects local experts/teams from the scanned root (tags, category, members, skills, avatars)', async () => {
  await writeLocalMarketFixture()
  const entries = await loadCatalog(marketRoot)
  assert.equal(entries.length, 2)
  const projected = await projectCatalog(entries)
  assert.equal(projected.length, 2)

  const expert = projected.find((e) => e.id === 'local-expert')
  assert.ok(expert !== undefined)
  assert.equal(expert.kind, 'agent')
  assert.equal(expert.name, '本地专家')
  assert.equal(expert.profession, '产品经理')
  assert.equal(expert.description, '本地专家描述')
  assert.deepEqual(expert.tags, ['需求', 'PRD'])
  assert.equal(expert.categoryId, '01-ProductDesign')
  assert.equal(expert.categoryName, 'ProductDesign')
  assert.equal(expert.memberCount, 0)
  assert.equal(expert.leadName, null)
  assert.equal(expert.skillCount, 1)
  assert.deepEqual(expert.skills, [{ name: 'local-skill', description: '本地技能描述' }])
  assert.ok(expert.avatar.startsWith(`${MARKET_AVATAR_PATH}?id=local-expert`))
  assert.deepEqual(expert.members, [])

  const team = projected.find((e) => e.id === 'local-team')
  assert.ok(team !== undefined)
  assert.equal(team.kind, 'team')
  assert.equal(team.name, '本地专家团')
  assert.equal(team.profession, '团队职责')
  assert.equal(team.description, '团队描述')
  assert.deepEqual(team.tags, ['协作'])
  assert.equal(team.categoryId, '11-SecurityCompliance')
  assert.equal(team.categoryName, 'SecurityCompliance')
  assert.equal(team.memberCount, 1)
  assert.equal(team.leadName, '团长')
  assert.equal(team.members.length, 2)
  assert.equal(team.members.find((m) => m.id === 'local-lead').role, 'lead')
  assert.equal(team.members.find((m) => m.id === 'local-lead').profession, '主理人')
  assert.ok(team.members.find((m) => m.id === 'local-member').avatar.includes('member=local-member'))
  assert.deepEqual(team.skills.map((s) => s.name), ['container-skill', 'declared-skill'], 'container + declared skills deduped/sorted')
  assert.equal(team.skillCount, 2)
  assert.ok(team.avatar.startsWith(`${MARKET_AVATAR_PATH}?id=local-team`))

  const listItem = toListItem(team)
  assert.equal(listItem.skills, undefined)
  assert.equal(listItem.members, undefined)
  assert.equal(listItem.skillCount, 2)

  // Avatar paths stay inside the package root.
  assert.equal(resolveAvatarPath(entries, 'local-expert'), resolve(marketRoot, 'local-expert', 'assets', 'avatar.png'))
  assert.equal(resolveAvatarPath(entries, 'local-team'), resolve(marketRoot, 'local-team', 'avatars', 'team.png'))
  assert.equal(resolveAvatarPath(entries, 'local-team', 'local-lead'), resolve(marketRoot, 'local-team', 'avatars', 'lead.png'))
  assert.equal(resolveAvatarPath(entries, 'local-team', 'missing-member'), null)
  assert.equal(resolveAvatarPath(entries, 'no-such-entry'), null)
  const escaped = {
    kind: 'expert', id: 'escaped', name: 'x', profession: '', description: '', tags: [], categoryId: '',
    packageRoot: join(marketRoot, 'local-expert'), personas: [], skillDirs: [],
    avatar: join(root, 'outside-avatar.png'),
  }
  assert.equal(resolveAvatarPath([escaped], 'escaped'), null, 'avatar outside package root is rejected')
})

await check('market: filterMarketEntries filters local entries by search text, kind and category', async () => {
  const entries = await projectCatalog(await loadCatalog(marketRoot))
  assert.deepEqual(filterMarketEntries(entries, { q: '需求' }).map((e) => e.id), ['local-expert'])
  assert.deepEqual(filterMarketEntries(entries, { q: '本地专家团' }).map((e) => e.id), ['local-team'])
  assert.deepEqual(filterMarketEntries(entries, { kind: 'team' }).map((e) => e.id), ['local-team'])
  assert.deepEqual(filterMarketEntries(entries, { kind: 'agent' }).map((e) => e.id), ['local-expert'])
  assert.deepEqual(filterMarketEntries(entries, { kind: 'expert' }).map((e) => e.id), ['local-expert'])
  assert.deepEqual(filterMarketEntries(entries, { category: '01-ProductDesign' }).map((e) => e.id), ['local-expert'])
})

await check('market: listSkills scans skill dirs directly and returns empty for missing dirs', async () => {
  const skills = await listSkills([
    join(marketRoot, 'local-expert', 'skills'),
    join(marketRoot, 'local-expert', 'skills', 'local-skill'),
    join(marketRoot, 'no-such-dir'),
  ])
  assert.deepEqual(skills, [{ name: 'local-skill', description: '本地技能描述' }])
})

await check('market: module is local-only (no remote download/install/cache exports)', () => {
  assert.equal(marketModule.installExpert, undefined)
  assert.equal(marketModule.uninstallExpert, undefined)
  assert.equal(marketModule.fetchExpertCatalog, undefined)
  assert.equal(marketModule.readCachedCatalog, undefined)
  assert.equal(marketModule.defaultMarketDir, undefined)
  assert.equal(marketModule.MARKET_CATALOG_URL, undefined)
  assert.equal(marketModule.MARKET_ORIGIN, undefined)
})

// ── skill & member preview (read-only local routes, offline) ───────────────
async function expectMarketError(fn, status, label) {
  try {
    await fn()
  } catch (err) {
    assert.ok(err instanceof MarketError, `${label}: expected MarketError, got ${err}`)
    assert.equal(err.status, status, `${label}: expected ${status}, got ${err.status} (${err.message})`)
    return err
  }
  assert.fail(`${label}: expected MarketError ${status}`)
}

const skillRoot = join(root, 'skill-preview-root')
const outsideSecret = join(root, 'outside-secret.md')
const symlinkFlags = { file: false, dir: false, persona: false }

async function writeSkillFixture() {
  const skillPkg = join(skillRoot, 'skill-pkg')
  const demoSkill = join(skillPkg, 'skills', 'demo-skill')
  const memberPkg = join(skillRoot, 'member-pkg')
  const escapePkg = join(skillRoot, 'escape-pkg')
  const bigPkg = join(skillRoot, 'big-pkg')
  await Promise.all([
    mkdir(join(skillPkg, '.codebuddy-plugin'), { recursive: true }),
    mkdir(join(skillPkg, 'agents'), { recursive: true }),
    mkdir(join(demoSkill, 'references'), { recursive: true }),
    mkdir(join(demoSkill, 'scripts'), { recursive: true }),
    mkdir(join(demoSkill, 'assets'), { recursive: true }),
    mkdir(join(skillPkg, 'skills', 'alias-dir'), { recursive: true }),
    mkdir(join(skillPkg, 'skills', 'many-skill', 'files'), { recursive: true }),
    mkdir(join(memberPkg, '.codebuddy-plugin'), { recursive: true }),
    mkdir(join(memberPkg, 'agents'), { recursive: true }),
    mkdir(join(memberPkg, 'skills', 'team-skill'), { recursive: true }),
    mkdir(join(escapePkg, '.codebuddy-plugin'), { recursive: true }),
    mkdir(join(bigPkg, '.codebuddy-plugin'), { recursive: true }),
    mkdir(join(bigPkg, 'agents'), { recursive: true }),
  ])
  await writeFile(outsideSecret, '# 外部机密\n不应被读取\n')
  await Promise.all([
    writeFile(join(skillPkg, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'skill-pkg', expertType: 'agent',
      displayName: { zh: '技能专家' }, profession: { zh: '测试职业' }, displayDescription: { zh: '技能测试专家' },
      agents: ['./agents/main.md'],
    })),
    writeFile(join(skillPkg, 'agents', 'main.md'), '---\nname: main\n---\n# 主理人\n你是技能测试专家\n'),
    writeFile(join(demoSkill, 'SKILL.md'), '---\nname: demo-skill\ndescription: 演示技能描述\n---\n# 演示技能\n\n正文段落\n\n```js\nconsole.log("hi")\n```\n\n- 条目一\n- 条目二\n'),
    writeFile(join(demoSkill, 'references', 'guide.md'), '# 指南\n参考内容\n'),
    writeFile(join(demoSkill, 'scripts', 'run.py'), 'print("hello")\n'),
    writeFile(join(demoSkill, 'assets', 'pic.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47])),
    writeFile(join(demoSkill, '.secret.md'), 'hidden file is not listed\n'),
    writeFile(join(skillPkg, 'skills', 'alias-dir', 'SKILL.md'), '---\nname: alias-name\ndescription: 别名技能\n---\n别名正文\n'),
    writeFile(join(skillPkg, 'skills', 'many-skill', 'SKILL.md'), '---\nname: many-skill\ndescription: 多附件技能\n---\n多附件\n'),
    writeFile(join(memberPkg, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'member-pkg', expertType: 'team',
      displayName: { zh: '预览团' }, profession: { zh: '团队' }, displayDescription: { zh: '团队描述' },
      agents: ['./agents/lead.md', './agents/worker.md'],
      teamInfo: { leadAgent: 'lead', memberAgents: ['worker', 'ghost'] },
      members: [
        { id: 'lead', role: 'lead', name: { zh: '团长' }, profession: { zh: '主理人' } },
        { id: 'worker', role: 'member', name: { zh: '成员甲' }, profession: { zh: '分析' } },
        { id: 'ghost', role: 'member', name: { zh: '幽灵' }, profession: { zh: '缺人设' } },
      ],
      skills: ['./skills/team-skill'],
    })),
    writeFile(join(memberPkg, 'agents', 'lead.md'), '---\nname: lead\n---\n你是团长\n'),
    writeFile(join(memberPkg, 'agents', 'worker.md'), '---\nname: worker\n---\n你是成员甲\n'),
    writeFile(join(memberPkg, 'skills', 'team-skill', 'SKILL.md'), '---\nname: team-skill\ndescription: 团队技能\n---\n团队技能正文\n'),
    writeFile(join(escapePkg, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'escape-pkg', expertType: 'agent', displayName: { zh: '越界专家' },
      agents: ['./../../outside-secret.md'],
    })),
    writeFile(join(bigPkg, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
      name: 'big-pkg', expertType: 'agent', displayName: { zh: '大人设' },
      agents: ['./agents/main.md'],
    })),
    writeFile(join(bigPkg, 'agents', 'main.md'), `# big\n${'x'.repeat(MAX_PERSONA_PREVIEW_BYTES)}`),
  ])
  await Promise.all(Array.from({ length: MAX_SKILL_ATTACHMENTS + 3 }, (_, index) =>
    writeFile(join(skillPkg, 'skills', 'many-skill', 'files', `f${String(index).padStart(3, '0')}.txt`), `file ${index}\n`)))

  try {
    await symlink(outsideSecret, join(demoSkill, 'references', 'leak.md'), 'file')
    symlinkFlags.file = true
  } catch { /* symlinks may need privileges on Windows */ }
  if (symlinkFlags.file) {
    try {
      const outsideSkill = join(root, 'outside-skill')
      await mkdir(outsideSkill, { recursive: true })
      await writeFile(join(outsideSkill, 'SKILL.md'), '---\nname: escape-link\n---\n外部技能\n')
      await symlink(outsideSkill, join(skillPkg, 'skills', 'escape-link'), 'dir')
      symlinkFlags.dir = true
    } catch { /* optional escape check */ }
    try {
      const symlinkPkg = join(skillRoot, 'symlink-pkg')
      await mkdir(join(symlinkPkg, '.codebuddy-plugin'), { recursive: true })
      await mkdir(join(symlinkPkg, 'agents'), { recursive: true })
      await writeFile(join(symlinkPkg, '.codebuddy-plugin', 'plugin.json'), JSON.stringify({
        name: 'symlink-pkg', expertType: 'agent', displayName: { zh: '符号链接专家' },
        agents: ['./agents/main.md'],
      }))
      await symlink(outsideSecret, join(symlinkPkg, 'agents', 'main.md'), 'file')
      symlinkFlags.persona = true
    } catch { /* optional escape check */ }
  }
}

await writeSkillFixture()
const skillEntries = await loadCatalog(skillRoot)

await check('market: readMarketSkill returns SKILL.md, attachments (sorted/capped) and safe lookup errors', async () => {
  const skill = await readMarketSkill(skillEntries, 'skill-pkg', 'demo-skill')
  assert.equal(skill.plugin, 'skill-pkg')
  assert.equal(skill.id, 'demo-skill')
  assert.equal(skill.name, 'demo-skill')
  assert.equal(skill.description, '演示技能描述')
  assert.ok(skill.content.includes('# 演示技能'))
  assert.ok(skill.content.includes('console.log("hi")'))
  assert.equal(skill.attachmentsTruncated, false)
  assert.deepEqual(skill.attachments, [
    { path: 'assets/pic.png', size: 4 },
    { path: 'references/guide.md', size: Buffer.byteLength('# 指南\n参考内容\n') },
    { path: 'scripts/run.py', size: Buffer.byteLength('print("hello")\n') },
  ], 'SKILL.md, hidden files and symlinks are excluded; attachments are path-sorted')

  const alias = await readMarketSkill(skillEntries, 'skill-pkg', 'alias-name')
  assert.equal(alias.id, 'alias-dir', 'frontmatter name resolves to its skill dir')
  assert.equal(alias.name, 'alias-name')
  assert.equal(alias.description, '别名技能')
  assert.ok(alias.content.includes('别名正文'))
  assert.deepEqual(alias.attachments, [])

  const teamSkill = await readMarketSkill(skillEntries, 'member-pkg', 'team-skill')
  assert.equal(teamSkill.plugin, 'member-pkg')
  assert.ok(teamSkill.content.includes('团队技能正文'))

  const many = await readMarketSkill(skillEntries, 'skill-pkg', 'many-skill')
  assert.equal(many.attachments.length, MAX_SKILL_ATTACHMENTS)
  assert.equal(many.attachmentsTruncated, true)
  const manyPaths = many.attachments.map((file) => file.path)
  assert.deepEqual(manyPaths, [...manyPaths].sort(), 'capped attachment list stays path-sorted')
  assert.equal(many.attachments[0].path, 'files/f000.txt')

  await expectMarketError(() => readMarketSkill(skillEntries, 'no-such-plugin', 'demo-skill'), 404, 'unknown plugin')
  await expectMarketError(() => readMarketSkill(skillEntries, 'skill-pkg', 'no-such-skill'), 404, 'unknown skill')
  await expectMarketError(() => readMarketSkill(skillEntries, '../skill-pkg', 'demo-skill'), 400, 'traversal plugin')
  await expectMarketError(() => readMarketSkill(skillEntries, 'skill-pkg', '../demo-skill'), 400, 'traversal skill')
  await expectMarketError(() => readMarketSkill(skillEntries, 'skill-pkg', 'C:\\demo-skill'), 400, 'absolute skill')
  if (symlinkFlags.dir) {
    await expectMarketError(() => readMarketSkill(skillEntries, 'skill-pkg', 'escape-link'), 404, 'symlink skill dir escape')
  }
})

await check('market: readMarketSkillFile previews text files and rejects traversal/binary/oversized/symlink', async () => {
  const guide = await readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'references/guide.md')
  assert.equal(guide.path, 'references/guide.md')
  assert.equal(guide.content, '# 指南\n参考内容\n')
  assert.equal(guide.size, Buffer.byteLength('# 指南\n参考内容\n'))

  const script = await readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'scripts/run.py')
  assert.equal(script.content, 'print("hello")\n')

  await mkdir(join(skillRoot, 'skill-pkg', 'skills', 'demo-skill', 'references'), { recursive: true })
  await writeFile(join(skillRoot, 'skill-pkg', 'skills', 'demo-skill', 'references', 'huge.txt'), 'x'.repeat(MAX_SKILL_FILE_BYTES + 1))
  await writeFile(join(skillRoot, 'skill-pkg', 'skills', 'demo-skill', 'references', 'bin.txt'), Buffer.from('abc\u0000def'))
  await writeFile(join(skillRoot, 'skill-pkg', 'skills', 'demo-skill', 'references', 'empty.txt'), '')
  const empty = await readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'references/empty.txt')
  assert.equal(empty.content, '')
  assert.equal(empty.size, 0)

  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', '../alias-dir/SKILL.md'), 400, 'dot-dot path')
  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'references/../../agents/main.md'), 400, 'nested dot-dot path')
  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'references\\guide.md'), 400, 'backslash path')
  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', '/etc/passwd'), 400, 'posix absolute path')
  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'C:/Windows/win.ini'), 400, 'windows absolute path')
  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'references/nope.md'), 404, 'missing file')
  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'assets/pic.png'), 400, 'binary extension')
  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'references/huge.txt'), 413, 'oversized file')
  await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'references/bin.txt'), 400, 'binary content')
  if (symlinkFlags.file) {
    await expectMarketError(() => readMarketSkillFile(skillEntries, 'skill-pkg', 'demo-skill', 'references/leak.md'), 400, 'symlink file escape')
  }
})

await check('market: readMarketMember reads team/expert personas and rejects unknown/traversal/oversized', async () => {
  const worker = await readMarketMember(skillEntries, skillRoot, 'member-pkg', 'worker')
  assert.equal(worker.id, 'worker')
  assert.equal(worker.name, '成员甲')
  assert.equal(worker.profession, '分析')
  assert.equal(worker.role, 'member')
  assert.ok(worker.content.includes('你是成员甲'))
  assert.equal(worker.path, 'member-pkg/agents/worker.md')

  const lead = await readMarketMember(skillEntries, skillRoot, 'member-pkg', 'lead')
  assert.equal(lead.role, 'lead')
  assert.equal(lead.name, '团长')
  assert.ok(lead.content.includes('你是团长'))

  const expert = await readMarketMember(skillEntries, skillRoot, 'skill-pkg')
  assert.equal(expert.id, 'skill-pkg')
  assert.equal(expert.name, '技能专家')
  assert.equal(expert.profession, '测试职业')
  assert.equal(expert.role, 'expert')
  assert.ok(expert.content.includes('你是技能测试专家'))
  assert.equal(expert.path, 'skill-pkg/agents/main.md')
  assert.equal((await readMarketMember(skillEntries, skillRoot, 'skill-pkg', 'skill-pkg')).role, 'expert')

  await expectMarketError(() => readMarketMember(skillEntries, skillRoot, 'no-such-plugin', 'worker'), 404, 'unknown plugin')
  await expectMarketError(() => readMarketMember(skillEntries, skillRoot, 'member-pkg', 'nope'), 404, 'unknown member')
  await expectMarketError(() => readMarketMember(skillEntries, skillRoot, 'member-pkg', '../worker'), 400, 'unsafe member id')
  await expectMarketError(() => readMarketMember(skillEntries, skillRoot, 'member-pkg', 'ghost'), 404, 'member without persona')
  await expectMarketError(() => readMarketMember(skillEntries, skillRoot, 'skill-pkg', 'ghost'), 404, 'unknown expert member')
  await expectMarketError(() => readMarketMember(skillEntries, skillRoot, 'escape-pkg'), 400, 'persona path traversal outside root')
  await expectMarketError(() => readMarketMember(skillEntries, skillRoot, 'big-pkg'), 413, 'oversized persona')
  if (symlinkFlags.persona) {
    await expectMarketError(() => readMarketMember(skillEntries, skillRoot, 'symlink-pkg'), 400, 'symlink persona escape')
  }
})

// ── expert persona section transition notices ─────────────────────────────
await check('persona: clear/switch notices explicitly revoke initial expert:persona and revocation text is never empty', () => {
  assert.equal(EXPERT_PERSONA_SECTION, 'expert:persona')
  for (const notice of [EXPERT_PERSONA_REPLACEMENT, EXPERT_PERSONA_RETIREMENT]) {
    assert.ok(notice.length > 0)
    assert.ok(notice.includes('expert:persona'), 'notice names the section')
    assert.ok(notice.includes('initial') && notice.includes('初始'), 'notice points at the initial system prompt persona')
  }
  for (const phrase of ['撤销', '初始系统提示', 'expert:persona', 'DeepSeek Harness', '不要沿用']) {
    assert.ok(EXPERT_PERSONA_REVOKED_TEXT.includes(phrase), `revocation text includes ${phrase}`)
  }

  let sessionText = ''
  const def = createExpertPersonaSection(0, () => sessionText)
  assert.equal(def.name, EXPERT_PERSONA_SECTION)
  assert.equal(def.replacement, EXPERT_PERSONA_REPLACEMENT)
  assert.equal(def.retirement, EXPERT_PERSONA_RETIREMENT)
  // Static notice is intentionally not maxPersonaBytes-truncated; nor is the revocation text.
  const maxBytes = 5
  assert.ok(def.replacement.length > maxBytes && EXPERT_PERSONA_REVOKED_TEXT.length > maxBytes)

  // Mirror DSH system-prompt's assembleSystemAdmission for this single active section.
  const render = (text) => ({
    kind: 'active', name: def.name, order: def.order,
    text: text.trim(), replacement: def.replacement.trim(), complete: false,
  })
  const admit = (committed, rendered) => {
    const previous = committed.find((section) => section.name === rendered.name)
    if (previous === undefined) {
      if (rendered.text.length === 0) return { committed, message: null }
      return {
        committed: [...committed, { name: rendered.name, order: rendered.order, text: rendered.text }],
        message: { content: [rendered.text], sections: [{ name: rendered.name, state: 'active', contentIndex: 0 }] },
      }
    }
    if (previous.text === rendered.text && previous.order === rendered.order) return { committed, message: null }
    const notice = rendered.replacement.length > 0
      ? rendered.replacement
      : (rendered.text.length === 0 ? `The earlier instructions from ${rendered.name} no longer apply.` : `The following replaces the earlier instructions from ${rendered.name}.`)
    return {
      committed: [...committed.filter((section) => section.name !== rendered.name), { name: rendered.name, order: rendered.order, text: rendered.text }],
      message: { content: [notice, rendered.text], sections: [{ name: rendered.name, state: 'active', contentIndex: 1, noticeIndex: [0] }] },
    }
  }

  let committed = []
  // Fresh session: empty text is not admitted as a section at all.
  assert.equal(def.text({}).trim(), '')
  const fresh = admit(committed, render(def.text({})))
  assert.equal(fresh.message, null)
  committed = fresh.committed

  // 空文本→非空: first expert selection is admitted without a misleading replacement notice.
  sessionText = '# 产品经理专家\n司南人设正文'
  const first = admit(committed, render(def.text({})))
  assert.deepEqual(first.message.content, [sessionText])
  assert.equal(first.message.sections[0].noticeIndex, undefined)
  committed = first.committed

  // Unchanged assembly emits nothing.
  assert.equal(admit(committed, render(def.text({}))).message, null)

  // 非空→非空: switching expert/team prepends a notice covering ALL earlier persona, including the initial one.
  sessionText = '# 林律师\n中文法律咨询团主理人人设'
  const switched = admit(committed, render(def.text({})))
  assert.equal(switched.message.content[0], EXPERT_PERSONA_REPLACEMENT)
  assert.equal(switched.message.content[1], sessionText)
  assert.deepEqual(switched.message.sections[0].noticeIndex, [0])
  assert.equal(switched.message.sections[0].contentIndex, 1)
  assert.ok(!switched.message.content[0].includes('The earlier instructions from expert:persona no longer apply.'))
  committed = switched.committed

  // 非空→撤销文本: clearing emits the custom notice plus the explicit revocation instruction (not empty).
  sessionText = EXPERT_PERSONA_REVOKED_TEXT
  const cleared = admit(committed, render(def.text({})))
  assert.equal(cleared.message.content[0], EXPERT_PERSONA_REPLACEMENT)
  assert.equal(cleared.message.content[1], EXPERT_PERSONA_REVOKED_TEXT)
  assert.ok(cleared.message.content[1].length > 0, 'clear text is an explicit revocation, not empty')
  assert.ok(cleared.message.content[0].includes('initial') && cleared.message.content[0].includes('初始'))
  committed = cleared.committed

  // Repeated clear stays quiet; selecting again after clear still carries the custom notice.
  assert.equal(admit(committed, render(def.text({}))).message, null)
  sessionText = '# 新专家'
  const again = admit(committed, render(def.text({})))
  assert.equal(again.message.content[0], EXPERT_PERSONA_REPLACEMENT)
  assert.equal(again.message.content[1], '# 新专家')
})

// ── DSH home defaults & legacy migration ──────────────────────────────────
await check('state: defaults live under DSH_HOME (or ~/.dsh) and explicit ~/abs paths still win', async () => {
  const dshHome = join(root, 'dsh-home')
  const env = { DSH_HOME: dshHome }
  assert.equal(resolveDshHome(env), resolve(dshHome))
  assert.equal(defaultStateFile(env), join(resolve(dshHome), 'workbuddy-experts', 'state.json'))
  assert.equal(defaultLogFile(env), join(resolve(dshHome), 'workbuddy-experts', 'workbuddy-experts.log'))
  // Blank DSH_HOME falls back to the DSH default home (~/.dsh).
  assert.equal(resolveDshHome({ DSH_HOME: '  ' }), resolve(join(homedir(), '.dsh')))
  assert.equal(resolveDshHome({}), resolve(join(homedir(), '.dsh')))
  // Expanded `~` and absolute explicit overrides.
  assert.equal(expandHomePath('~/x/y'), join(homedir(), 'x', 'y'))
  assert.equal(resolvePath('~/custom/state.json', defaultStateFile(env)), join(homedir(), 'custom', 'state.json'))
  assert.equal(resolvePath(join(root, 'abs', 'state.json'), defaultStateFile(env)), join(root, 'abs', 'state.json'))
  ensureParentDir(defaultStateFile(env))
  assert.ok(existsSync(join(dshHome, 'workbuddy-experts')))
})

await check('state: legacy home state migrates once to the new default without deleting the old file', async () => {
  const legacy = join(root, 'legacy-home', '.dsh-workbuddy-experts.json')
  const target = join(root, 'migrated-home', 'workbuddy-experts', 'state.json')
  await mkdir(dirname(legacy), { recursive: true })
  await writeFile(legacy, JSON.stringify({ 'old-session': 'team:chatlaw-team' }))
  assert.equal(migrateLegacyState(legacy, target), true)
  assert.equal(await readFile(target, 'utf8'), await readFile(legacy, 'utf8'))
  assert.ok(existsSync(legacy), 'legacy file is kept')
  const store = new SelectionStore(target)
  assert.deepEqual(await store.getSelection('old-session'), { kind: 'team', id: 'chatlaw-team' })
  // Existing new state is never overwritten by a second migration.
  await store.setSelection('new-session', { kind: 'expert', id: 'product-pm-expert' })
  assert.equal(migrateLegacyState(legacy, target), false)
  assert.deepEqual(await new SelectionStore(target).getSelection('new-session'), { kind: 'expert', id: 'product-pm-expert' })
  assert.deepEqual(await new SelectionStore(target).getSelection('old-session'), { kind: 'team', id: 'chatlaw-team' })
})

console.log(`\n${passed} checks passed.`)
await rm(root, { recursive: true, force: true })
