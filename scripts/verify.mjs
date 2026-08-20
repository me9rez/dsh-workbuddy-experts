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

import { mkdtemp, writeFile, rm, readFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import assert from 'node:assert/strict'

import { loadCatalog, normalizePersona, stripFrontmatter } from '../src/catalog.ts'
import { SelectionStore } from '../src/state.ts'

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
await check('catalog: scans agent experts and ignores teams/unreadable', async () => {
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
  assert.equal(catalog.length, 1, 'only the agent expert is kept')
  const [entry] = catalog
  assert.equal(entry.id, 'senior-expert')
  assert.equal(entry.name, '吴八哥')
  assert.equal(entry.personas.length, 1)
  assert.ok(entry.personas[0].text.includes('你好'))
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

await check('catalog: neutralizes double-brace groups (strict interpolation safety)', () => {
  const out = normalizePersona('keep {{model}} literal and {{a b}} too', 'C:\\pkg')
  assert.ok(out.includes('[literal:model]'))
  assert.ok(out.includes('[literal:a b]'))
  assert.ok(!out.includes('{{'))
})

console.log(`\n${passed} checks passed.`)
await rm(root, { recursive: true, force: true })
