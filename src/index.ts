/**
 * dsh-workbuddy-experts host plugin.
 *
 * Reuses the WorkBuddy experts marketplace (`expertType: "agent"` packages) in
 * DeepSeek Harness. In the web GUI each session gets an "expert" picker next
 * to the composer; choosing an expert injects that expert's persona into the
 * session's system prompt (merge mode — no `complete`, dsh tooling intact)
 * with no per-expert preset to maintain. Selections are persisted per session
 * and re-applied automatically when the agent is created/resumed, so the
 * choice survives refresh and full restarts.
 *
 * Scope (v1): single agents only — teams and connectors are ignored.
 */

import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { SessionId } from '@deepseek-ai/dsh-session/types'
// Declaration merge only: makes ctx.agents, ctx.systemPrompt and ctx.skills visible.
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-skill'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { loadCatalog, type ExpertEntry } from './catalog.ts'
import { SelectionStore, resolvePath, appendLogFile } from './state.ts'
import type { PersonaDisposer } from './persona.ts'
import { createExpertSkillProvider, sessionIdOf } from './expert-provider.ts'
import type {} from '@deepseek-ai/dsh-skill'

/** Plugin identity / entry points. */
export const name = 'workbuddy-experts'
export const inject = ['agents', 'systemPrompt', 'skills'] as const

/** Plugin configuration. */
export interface Config {
  /** Where the WorkBuddy experts marketplace lives (default `~/.workbuddy/plugins/marketplaces/experts/plugins`). */
  root?: string
  /** Absolute/`~` file for the per-session selection state. */
  stateFile?: string
  /** Absolute/`~` file for this plugin's own diagnostic log (default `~/.dsh-workbuddy-experts.log`). */
  logFile?: string
  /** Reject a persona larger than this many characters. */
  maxPersonaBytes?: number
  /** Prompt-section order override (default 0, the persona slot). */
  personaOrder?: number
}

export const Config: z<Config> = z.object({
  root: z.string().default('~/.workbuddy/plugins/marketplaces/experts/plugins'),
  stateFile: z.string().default('~/.dsh-workbuddy-experts.json'),
  logFile: z.string().default('~/.dsh-workbuddy-experts.log'),
  maxPersonaBytes: z.natural().default(65536),
  personaOrder: z.natural().default(0),
})

/** Structural slice of the web server service across the `httpServer`→`webServer` rename. */
interface WebRouteHost {
  register(route: {
    kind: 'exact' | 'prefix'
    path: string
    handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>
  }): () => void
}

/** Web-server service key candidates, newest first. */
const WEB_SERVER_KEYS = ['webServer', 'httpServer'] as const

const PLUGIN_BASE = '/plugins/dsh-workbuddy-experts'

/** Small JSON body reader for the POST endpoint. */
function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => { chunks.push(c) })
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim()
        resolve(text.length === 0 ? {} : JSON.parse(text))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

function json(res: ServerResponse, code: number, body: unknown): void {
  const text = JSON.stringify(body)
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(text)
}

function personaLabels(expert: ExpertEntry): { displayName: string; profession: string; description: string } {
  return {
    displayName: expert.name,
    profession: expert.profession,
    description: expert.description,
  }
}

export function apply(ctx: Context, config: Config): void {
  const root = resolvePath(config.root, '~/.workbuddy/plugins/marketplaces/experts/plugins')
  const stateFile = resolvePath(config.stateFile, '~/.dsh-workbuddy-experts.json')
  const logFile = resolvePath(config.logFile, '~/.dsh-workbuddy-experts.log')
  const maxBytes = config.maxPersonaBytes ?? 65536
  const order = config.personaOrder ?? 0

  /** Plugin diagnostic logger: writes to a dedicated file AND the host console. */
  const log = (line: string): void => {
    void appendLogFile(logFile, line)
    try { ctx.logger.info(`[workbuddy-experts] ${line}`) } catch { /* console best-effort */ }
  }

  const catalogPromise = loadCatalog(root)
  const store = new SelectionStore(stateFile)

  // Per-session persona TEXT, kept in memory and read synchronously at prompt
  // assembly. dsh renders the system prompt once per model step and a section's
  // `text` may be a function evaluated with that step's assembly context, so we
  // register ONE global persona section whose text resolves the CURRENT agent's
  // session → here map. This makes the system prompt follow an expert switch on
  // the very next step with no per-agent re-registration (the old per-agent
  // `agent.ctx.systemPrompt.section` path proved unreliable).
  const personaTextBySession = new Map<string, string>()
  const disposePersonaSection = ctx.systemPrompt.section({
    name: 'expert:persona',
    order,
    text: (assemblyContext) => {
      const agentId = (assemblyContext as { agent?: { id?: unknown } } | undefined)?.agent?.id
      return typeof agentId === 'string' ? (personaTextBySession.get(agentId) ?? '') : ''
    },
  })

  // ONE scope-gated skill provider in the GLOBAL layer. `agent.ctx.skills`
  // throws ("not injected"), so we can't register per-agent scope layers; a
  // global provider is consulted by every session's `skills.snapshot({scope})`,
  // and its `list` filters by the requesting session's selected expert, so
  // only THAT expert's skills surface for that session.
  let expertProviderControl: { invalidate(): void } | null = null
  let skillProviderDispose: PersonaDisposer | null = null
  try {
    skillProviderDispose = ctx.skills.registerProvider((control) => {
      const provider = createExpertSkillProvider(ctx, control, async (scope) => {
        const sessionId = sessionIdOf(scope)
        if (sessionId === null) return null
        const expertId = await store.get(sessionId)
        if (expertId === null) return null
        const catalog = await catalogPromise
        return catalog.find((e) => e.id === expertId) ?? null
      })
      expertProviderControl = provider as { invalidate(): void }
      return provider as never
    }) as unknown as PersonaDisposer
    log('skills: scope-gated global provider registered')
  } catch (error) {
    log(`skills: registerProvider threw: ${String(error)}`)
    skillProviderDispose = null
  }

  // Selection changes just invalidate the skill catalog cache; the provider is
  // up-to-date because it reads the store per request.
  async function refreshExpertSkills(): Promise<void> {
    if (expertProviderControl === null) return
    expertProviderControl.invalidate()
    log('skills: catalog invalidated (selection/cleared changed)')
  }

  /** Look up an expert by id (awaiting the catalog). */
  async function findExpert(expertId: string): Promise<ExpertEntry | undefined> {
    const catalog = await catalogPromise
    return catalog.find((e) => e.id === expertId)
  }

  /**
   * Apply (or clear) an expert for a session. Persists the selection, updates
   * the in-memory persona table (read synchronously by the global persona
   * section at the next assembly), and refreshes the skill catalog cache.
   */
  async function select(sessionId: SessionId, expertId: string | null): Promise<{ ok: boolean; applied: boolean; error?: string }> {
    await store.set(sessionId, expertId)
    if (expertId === null) {
      personaTextBySession.delete(String(sessionId))
      await refreshExpertSkills()
      return { ok: true, applied: false }
    }

    const expert = await findExpert(expertId)
    if (expert === undefined) return { ok: false, applied: false, error: `unknown expert "${expertId}"` }
    const primary = expert.personas[0]
    if (primary === undefined) return { ok: false, applied: false, error: `expert "${expertId}" has no readable persona` }

    const text = primary.text.length > maxBytes ? `${primary.text.slice(0, maxBytes)}\n\n[persona truncated at ${maxBytes} bytes]` : primary.text
    personaTextBySession.set(String(sessionId), text)
    log(`select "${expertId}": persona text staged (${text.length} chars); next assembly reflects it`)

    await refreshExpertSkills()
    return { ok: true, applied: true }
  }

  // Re-apply persisted selections when an agent is created/resumed. Swapping is
  // a dispose-then-register pair, so a late duplicate of the same selection is
  // idempotent.
  ctx.on('agent/created', (_subject: unknown, payload?: { agent?: { id?: string } }) => {
    const agent = payload?.agent
    const rawId = agent?.id
    if (typeof rawId !== 'string') return
    const id = SessionId(rawId)
    void store.get(rawId).then((expertId) => {
      if (expertId === null) return
      log(`agent/created ${rawId} -> replay persisted expert "${expertId}"`)
      void select(id, expertId).catch((error: unknown) => {
        log(`re-apply for "${rawId}" failed: ${String(error)}`)
      })
    })
  })

  // ── HTTP data channel (the browser select reads/writes through this) ──────
  let webRegistered = false
  const registerWebSurface = (): void => {
    if (webRegistered) return
    const webServer = (ctx.get(WEB_SERVER_KEYS[0]) ?? ctx.get(WEB_SERVER_KEYS[1])) as WebRouteHost | undefined
    if (webServer === undefined) return
    webRegistered = true

    // Expert catalog (metadata only — no persona bodies over the wire).
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: `${PLUGIN_BASE}/catalog`,
      handler: async (_req, res) => {
        const catalog = await catalogPromise
        json(res, 200, {
          experts: catalog.map((e) => ({ id: e.id, ...personaLabels(e), avatar: e.avatar, defaultInitPrompt: e.defaultInitPrompt })),
        })
      },
    }), 'workbuddy-experts: catalog route')

    // Current selection for a session (`?id=<sessionId>`).
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: `${PLUGIN_BASE}/current`,
      handler: async (req, res) => {
        const id = new URL(req.url ?? '/', 'http://x').searchParams.get('id')
        if (id === null) return json(res, 400, { error: 'missing session id' })
        json(res, 200, { sessionId: id, expertId: await store.get(id) })      },
    }), 'workbuddy-experts: current route')

    // Select/clear an expert for a session (`{ sessionId, expertId }`, null clears).
    ctx.effect(() => webServer.register({
      kind: 'exact',
      path: `${PLUGIN_BASE}/select`,
      handler: async (req, res) => {
        if (req.method !== 'POST') return json(res, 405, { error: 'use POST' })
        let body: { sessionId?: unknown; expertId?: unknown }
        try {
          body = (await readJsonBody(req)) as { sessionId?: unknown; expertId?: unknown }
        } catch {
          return json(res, 400, { error: 'invalid JSON body' })
        }
        const sessionId = typeof body.sessionId === 'string' ? body.sessionId : null
        const expertId = body.expertId === null || body.expertId === undefined ? null : typeof body.expertId === 'string' ? body.expertId : null
        if (sessionId === null) return json(res, 400, { error: 'missing sessionId' })
        const result = await select(SessionId(sessionId), expertId)
        json(res, result.ok ? 200 : 400, result)
      },
    }), 'workbuddy-experts: select route')
  }

  registerWebSurface()
  ctx.on('internal/service', (serviceName: unknown) => {
    if (WEB_SERVER_KEYS.includes(serviceName as (typeof WEB_SERVER_KEYS)[number])) registerWebSurface()
  })

  // Clean up the global persona section + skill provider on plugin unload/HMR.
  ctx.effect(() => () => {
    disposePersonaSection()
    personaTextBySession.clear()
    if (skillProviderDispose !== null) {
      skillProviderDispose()
      skillProviderDispose = null
    }
  }, 'workbuddy-experts: persona section + skills teardown')

  // Restore persisted selections (persona table + skills) at startup.
  void (async () => {
    try {
      const entries = await store.entries()
      const catalog = await catalogPromise
      for (const [sessionId, expertId] of entries) {
        if (expertId === null) continue
        const expert = catalog.find((e) => e.id === expertId)
        if (expert === undefined || expert.personas[0] === undefined) continue
        const primary = expert.personas[0]
        const text = primary.text.length > maxBytes ? `${primary.text.slice(0, maxBytes)}\n\n[persona truncated at ${maxBytes} bytes]` : primary.text
        personaTextBySession.set(sessionId, text)
      }
      await refreshExpertSkills()
      log(`startup restore: ${personaTextBySession.size} session(s) restored`)
    } catch (error) {
      log(`startup restore failed: ${String(error)}`)
    }
  })()
}
