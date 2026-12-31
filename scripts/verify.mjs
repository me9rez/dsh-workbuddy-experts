/**
 * Offline smoke test for dsh-workbuddy-experts pure logic.
 *
 * Imports the pure Node modules directly from TypeScript source (Node 26
 * strips types) so no dsh runtime, build, or network is needed:
 *   - catalog scanning (agent-only filter, persona read, path normalization)
 *   - selection persistence (file round-trip)
 *
 * Run: `node scripts/verify.mjs`
 */

import { mkdtemp, writeFile, rm, readFile, mkdir, stat } from 'node:fs/promises'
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
  mapCenterCatalog, fetchExpertCatalog, readCachedCatalog, installExpert, uninstallExpert,
  readInstalledRecords, loadInstalledCatalog, packageRelPath, validatePluginName,
  defaultMarketDir, filterMarketEntries, MarketError,
} from '../src/market.ts'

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

// ── expert market ──────────────────────────────────────────────────────────
const MARKET_BASE = 'http://fake.test/workbuddy/expert-marketplace'
const MARKET_URL = `${MARKET_BASE}/expert_center.json`
const marketFixture = {
  version: '1.0.0',
  categories: [
    { id: '02-Engineering', name: { zh: '技术工程', en: 'Engineering' }, description: { zh: '工程类' } },
    { id: '06-ContentCreative', name: { zh: '内容创作', en: 'Content' }, description: { zh: '内容类' } },
  ],
  experts: [
    {
      id: 'AlphaExpert', plugin: 'alpha-expert', expertType: 'agent', agentName: 'alpha',
      displayName: { zh: '阿尔法', en: 'Alpha' }, profession: { zh: '工程师', en: 'Engineer' },
      description: { zh: '负责工程设计', en: 'Does engineering' },
      tags: [{ zh: '工程', en: 'Engineering' }, { zh: '测试', en: 'Test' }],
      categoryId: '02-Engineering', avatar: '/avatars/Alpha.png',
      promptFile: '/plugins/alpha-expert/agents/alpha.md',
      defaultInitPrompt: { zh: '开始工程' }, quickPrompts: [{ zh: '帮我设计' }],
    },
    {
      id: 'BetaTeam', plugin: 'beta-team', expertType: 'team', agentName: 'beta-lead',
      displayName: { zh: '贝塔团', en: 'Beta Team' }, profession: { zh: '协作团队' },
      description: { zh: '团队描述' }, tags: [{ zh: '协作' }],
      categoryId: '02-Engineering', avatar: '/avatars/Beta.png',
      promptFile: '/plugins/beta-team/agents/beta-lead.md',
      members: [
        { id: 'beta-lead', displayName: { zh: '团长' }, profession: { zh: '主理人' }, role: 'lead', promptFile: '/plugins/beta-team/agents/beta-lead.md', avatar: '/avatars/lead.png' },
        { id: 'beta-dev', displayName: { zh: '开发' }, profession: { zh: '开发工程师' }, role: 'member', promptFile: '/plugins/beta-team/agents/beta-dev.md' },
      ],
    },
    {
      id: 'MissingPersona', plugin: 'missing-persona', expertType: 'agent', agentName: 'ghost',
      displayName: { zh: '幽灵' }, promptFile: '/plugins/missing-persona/agents/ghost.md',
    },
    {
      id: 'WeirdPlugin', plugin: '../evil', expertType: 'agent', agentName: 'evil',
      displayName: { zh: '坏插件' }, promptFile: '/plugins/../evil/agents/evil.md',
    },
    {
      id: 'NoPrompt', plugin: 'vocab', expertType: 'agent', agentName: 'vocab-coach',
      displayName: { zh: '词汇' }, profession: { zh: '词汇教练' }, categoryId: '06-ContentCreative',
    },
  ],
}

function jsonResponse(body, init = {}) {
  const headers = { 'content-type': 'application/json', ...(init.headers ?? {}) }
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: init.status ?? 200, headers })
}

function routeFetch(routes) {
  return async (url) => {
    const path = new URL(url).pathname
    const handler = routes[path]
    if (handler === undefined) return new Response('not found', { status: 404 })
    return handler(url)
  }
}

await check('market: mapCenterCatalog projects display fields, team members and prompt fallback', () => {
  const mapped = mapCenterCatalog(marketFixture, MARKET_BASE)
  assert.equal(mapped.categories.length, 2)
  assert.equal(mapped.entries.length, 5)
  const alpha = mapped.entries.find((e) => e.id === 'AlphaExpert')
  assert.ok(alpha !== undefined)
  assert.equal(alpha.plugin, 'alpha-expert')
  assert.equal(alpha.kind, 'agent')
  assert.equal(alpha.name, '阿尔法')
  assert.equal(alpha.profession, '工程师')
  assert.equal(alpha.description, '负责工程设计')
  assert.deepEqual(alpha.tags, ['工程', '测试'])
  assert.equal(alpha.categoryName, '技术工程')
  assert.equal(alpha.avatar, `${MARKET_BASE}/avatars/Alpha.png`)
  assert.equal(alpha.memberCount, 0)
  assert.equal(alpha.promptFile, '/plugins/alpha-expert/agents/alpha.md')

  const beta = mapped.entries.find((e) => e.id === 'BetaTeam')
  assert.ok(beta !== undefined)
  assert.equal(beta.kind, 'team')
  assert.equal(beta.members.length, 2)
  assert.equal(beta.members.find((m) => m.id === 'beta-lead').role, 'lead')
  assert.equal(beta.members.find((m) => m.id === 'beta-dev').role, 'member')
  assert.equal(beta.memberCount, 1)
  assert.equal(beta.leadName, '团长')
  assert.equal(beta.members[0].avatar, `${MARKET_BASE}/avatars/lead.png`)

  const noPrompt = mapped.entries.find((e) => e.id === 'NoPrompt')
  assert.ok(noPrompt !== undefined)
  assert.equal(noPrompt.promptFile, '/plugins/vocab/agents/vocab-coach.md')
  assert.equal(noPrompt.categoryName, '内容创作')

  // Filtering by q/kind/category/installed.
  const decorated = mapped.entries.map((e) => ({ ...e, installed: e.id === 'AlphaExpert' }))
  assert.deepEqual(filterMarketEntries(decorated, { q: '工程' }).map((e) => e.id).sort(), ['AlphaExpert'])
  assert.deepEqual(filterMarketEntries(decorated, { q: '协作' }).map((e) => e.id), ['BetaTeam'])
  assert.deepEqual(filterMarketEntries(decorated, { kind: 'team' }).map((e) => e.id), ['BetaTeam'])
  assert.deepEqual(filterMarketEntries(decorated, { category: '06-ContentCreative' }).map((e) => e.id), ['NoPrompt'])
  assert.deepEqual(filterMarketEntries(decorated, { installed: true }).map((e) => e.id), ['AlphaExpert'])
})

await check('market: defaultMarketDir uses DSH_HOME and never the user root', () => {
  assert.equal(defaultMarketDir({ DSH_HOME: 'C:/temp/dsh-home-x' }), join('C:/temp/dsh-home-x', 'workbuddy-experts', 'market'))
  assert.ok(defaultMarketDir({ DSH_HOME: '   ' }).endsWith(join('.dsh', 'workbuddy-experts', 'market')))
  assert.ok(!defaultMarketDir({}).includes('.workbuddy'))
})

await check('market: ETag cache, 304 revalidation, disk fallback and 16MB cap', async () => {
  const cacheDir = join(root, 'market-cache')
  let mode = 'ok'
  const seenIfNoneMatch = []
  const seenUa = []
  const fetchImpl = async (requestUrl, init = {}) => {
    assert.equal(requestUrl, MARKET_URL)
    const headers = new Headers(init.headers)
    seenIfNoneMatch.push(headers.get('if-none-match'))
    seenUa.push(headers.get('user-agent'))
    if (mode === 'ok') return jsonResponse(marketFixture, { headers: { etag: '"v1"' } })
    if (mode === '304') return new Response(null, { status: 304, headers: { etag: '"v1"' } })
    if (mode === 'fail') throw new Error('offline')
    if (mode === 'huge') return new Response('{}', { status: 200, headers: { 'content-length': String(16 * 1024 * 1024 + 1) } })
    throw new Error(`unexpected mode ${mode}`)
  }

  const first = await fetchExpertCatalog({ cacheDir, url: MARKET_URL, fetchImpl })
  assert.equal(first.source, 'network')
  assert.equal(first.etag, '"v1"')
  assert.equal(first.entries.length, 5)
  assert.equal(seenIfNoneMatch[0], null)
  assert.ok(seenUa[0].includes('dsh-workbuddy-experts'))
  const disk = await readCachedCatalog(cacheDir, MARKET_URL)
  assert.ok(disk !== null)
  assert.equal(disk.source, 'cache')
  assert.equal(disk.entries.find((e) => e.id === 'BetaTeam').memberCount, 1)

  mode = '304'
  const second = await fetchExpertCatalog({ cacheDir, url: MARKET_URL, fetchImpl })
  assert.equal(seenIfNoneMatch[1], '"v1"')
  assert.equal(second.source, 'not-modified')
  assert.equal(second.entries.length, 5)

  mode = 'fail'
  const third = await fetchExpertCatalog({ cacheDir, url: MARKET_URL, fetchImpl })
  assert.equal(third.source, 'cache')
  assert.equal(third.entries.length, 5)
  assert.ok(third.warning.includes('offline'))

  const emptyCache = join(root, 'market-cache-empty')
  await assert.rejects(fetchExpertCatalog({ cacheDir: emptyCache, url: MARKET_URL, fetchImpl }), /专家目录下载失败/)
  mode = 'huge'
  await assert.rejects(fetchExpertCatalog({ cacheDir: emptyCache, url: MARKET_URL, fetchImpl }), /超过上限/)
  await assert.rejects(fetchExpertCatalog({ cacheDir: emptyCache, url: MARKET_URL, fetchImpl: routeFetch({}) }), /HTTP 404/)
})

await check('market: install/uninstall agent + team, synthetic manifest, skills warning, atomic failure', async () => {
  const marketDir = join(root, 'market-install')
  const catalog = mapCenterCatalog(marketFixture, MARKET_BASE)
  const routes = {
    [`/workbuddy/expert-marketplace/plugins/alpha-expert/.codebuddy-plugin/plugin.json`]: () => new Response('missing', { status: 404 }),
    [`/workbuddy/expert-marketplace/plugins/alpha-expert/agents/alpha.md`]: () => new Response('# Alpha persona\n你是阿尔法\n', { status: 200 }),
    [`/workbuddy/expert-marketplace/plugins/beta-team/.codebuddy-plugin/plugin.json`]: () => jsonResponse({
      name: 'beta-team', expertType: 'team', agentName: 'beta-lead',
      displayName: { zh: '贝塔团' }, agents: ['./agents/beta-lead.md', './agents/beta-dev.md'],
      skills: ['./skills/skill-a', './skills/missing'],
      teamInfo: { leadAgent: 'beta-lead', memberAgents: ['beta-dev'] },
      members: [{ id: 'beta-lead', role: 'lead' }, { id: 'beta-dev', role: 'member' }],
    }),
    [`/workbuddy/expert-marketplace/plugins/beta-team/agents/beta-lead.md`]: () => new Response('# Beta lead\n你是团长\n', { status: 200 }),
    [`/workbuddy/expert-marketplace/plugins/beta-team/agents/beta-dev.md`]: () => new Response('# Beta dev\n你是开发\n', { status: 200 }),
    [`/workbuddy/expert-marketplace/plugins/beta-team/skills/skill-a/SKILL.md`]: () => new Response('---\nname: skill-a\ndescription: demo\n---\nbody\n', { status: 200 }),
    // missing SKILL.md and missing-persona prompt fall through to 404.
  }
  const fetchImpl = routeFetch(routes)
  const base = { marketDir, catalogUrl: MARKET_URL, fetchImpl, catalog }

  const alpha = await installExpert({ id: 'AlphaExpert', ...base })
  assert.equal(alpha.ok, true)
  assert.equal(alpha.plugin, 'alpha-expert')
  assert.deepEqual(alpha.personaFiles, ['agents/alpha.md'])
  assert.ok(alpha.warnings.some((w) => w.includes('plugin.json 不存在')))
  const manifest = JSON.parse(await readFile(join(alpha.packageRoot, '.codebuddy-plugin', 'plugin.json'), 'utf8'))
  assert.equal(manifest.name, 'alpha-expert')
  assert.equal(manifest.expertType, 'agent')
  assert.deepEqual(manifest.agents, ['./agents/alpha.md'])

  const beta = await installExpert({ id: 'BetaTeam', ...base })
  assert.equal(beta.kind, 'team')
  assert.equal(beta.personaFiles.length, 2)
  assert.deepEqual(beta.skills, ['skills/skill-a'])
  assert.ok(beta.warnings.some((w) => w.includes('missing')), 'missing skill is reported, not fatal')
  assert.ok(await stat(join(beta.packageRoot, 'skills', 'skill-a', 'SKILL.md')).then(() => true))

  const records = await readInstalledRecords(marketDir)
  assert.deepEqual(Object.keys(records).sort(), ['AlphaExpert', 'BetaTeam'])

  const installed = await loadInstalledCatalog(marketDir)
  const expertEntry = installed.find((e) => e.id === 'alpha-expert')
  assert.ok(expertEntry !== undefined && expertEntry.kind === 'expert')
  assert.ok(expertEntry.personas[0].text.includes('你是阿尔法'))
  assert.equal(expertEntry.name, '阿尔法')
  const teamEntry = installed.find((e) => e.id === 'beta-team')
  assert.ok(teamEntry !== undefined && teamEntry.kind === 'team')
  assert.equal(teamEntry.members.length, 2)
  assert.ok(teamEntry.leadPersonaText.includes('你是团长'))
  assert.ok(teamEntry.bridgeText.includes('beta-dev'))
  const dev = teamEntry.members.find((m) => m.id === 'beta-dev')
  assert.ok(dev.personaPath !== null && await stat(dev.personaPath).then(() => true))
  assert.ok(teamEntry.skillDirs.some((dir) => dir.endsWith(join('skills', 'skill-a'))))

  // Missing required persona -> explicit error, no partial install.
  await assert.rejects(installExpert({ id: 'MissingPersona', ...base }), (error) => {
    assert.ok(error instanceof MarketError)
    assert.match(error.message, /下载人设失败/)
    assert.match(error.message, /HTTP 404/)
    return true
  })
  const afterFail = await readInstalledRecords(marketDir)
  assert.equal(afterFail.MissingPersona, undefined)
  await assert.rejects(stat(join(marketDir, 'installed', 'missing-persona')), /ENOENT/)

  // Path safety: bad plugin names and traversal prompt paths are rejected.
  await assert.rejects(installExpert({ id: 'WeirdPlugin', ...base }), /非法插件名/)
  assert.equal(packageRelPath('/plugins/alpha-expert/agents/alpha.md', 'alpha-expert'), 'agents/alpha.md')
  assert.equal(packageRelPath('/plugins/alpha-expert/../../evil.md', 'alpha-expert'), null)
  assert.equal(packageRelPath('/plugins/alpha-expert/agents/../../evil.md', 'alpha-expert'), null)
  assert.equal(packageRelPath('/plugins/alpha-expert/agents\\evil.md', 'alpha-expert'), null)
  assert.equal(packageRelPath('/plugins/other/agents/x.md', 'alpha-expert'), null)
  assert.equal(packageRelPath('/plugins/alpha-expert/agents/C:/x.md', 'alpha-expert'), null)
  assert.equal(packageRelPath('https://cdn.test/plugins/alpha-expert/agents/alpha.md', 'alpha-expert'), 'agents/alpha.md')
  assert.throws(() => validatePluginName('../evil'), /非法插件名/)
  assert.throws(() => validatePluginName('a/b'), /非法插件名/)
  assert.equal(validatePluginName('cloud-ops-team'), 'cloud-ops-team')

  // Uninstall removes the package dir + record only for the requested id.
  const removed = await uninstallExpert({ id: 'BetaTeam', marketDir })
  assert.equal(removed.ok, true)
  assert.equal(removed.plugin, 'beta-team')
  await assert.rejects(stat(join(marketDir, 'installed', 'beta-team')), /ENOENT/)
  const afterUninstall = await loadInstalledCatalog(marketDir)
  assert.deepEqual(afterUninstall.map((e) => e.id), ['alpha-expert'])
  assert.equal((await readInstalledRecords(marketDir)).AlphaExpert.id, 'AlphaExpert')
  await assert.rejects(uninstallExpert({ id: 'BetaTeam', marketDir }), /未安装/)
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
