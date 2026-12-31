/**
 * Per-agent persona injection.
 *
 * dsh assembles the system prompt once per model step (see
 * `dsh-agent-loop/lib/index.js` `preStep` → `systemPrompt.assemble`). A prompt
 * section registered on an Agent's scoped context is included for that agent
 * and survives until its disposer runs — so registering the chosen expert's
 * persona here makes the next step carry the new identity, and re-registering
 * (after disposing the old one) switches it immediately.
 *
 * We register under the reserved `deployment:persona-prefix` section name at
 * order 0 (dsh 0.4.1 rename of `deployment:persona`), which dsh treats as
 * scoped-shadows-global: it replaces the deployment's default persona for this
 * agent without `complete: true`, so the harness identity, tool guidance and
 * runtime context are all preserved (the user's chosen "merge / keep dsh
 * tooling" mode).
 */
import type { Agent } from '@deepseek-ai/dsh-agent';
/** The reserved global persona section name; a scoped shadow overrides it. */
export declare const PERSONA_SECTION = "deployment:persona-prefix";
/** Prompt order of the persona slot (the first section a model reads). */
export declare const PERSONA_ORDER = 0;
/** Global prompt section name for the selected expert/team persona. */
export declare const EXPERT_PERSONA_SECTION = "expert:persona";
/**
 * Custom replacement notice for every change of `expert:persona`. DSH keeps
 * earlier system messages verbatim and only appends a delta notice; the
 * default notice ("The earlier instructions from expert:persona ...") made
 * models treat the initial persona text as the base identity, so spell out
 * that ALL earlier expert:persona text (including the initial system message)
 * is replaced/revoked.
 */
export declare const EXPERT_PERSONA_REPLACEMENT = "ALL earlier expert:persona expert/team persona and team-bridge instructions are replaced or revoked, including the expert/team persona injected in the initial system prompt (not only the most recent section). \u6B64\u524D\u6240\u6709 expert:persona \u4E13\u5BB6/\u4E13\u5BB6\u56E2\u4EBA\u8BBE\u4E0E\u56E2\u961F\u6865\u63A5\u5185\u5BB9\uFF08\u5305\u62EC\u521D\u59CB\u7CFB\u7EDF\u63D0\u793A\u4E2D\u7684\u90A3\u4E00\u6BB5\uFF09\u5747\u88AB\u53D6\u4EE3\u6216\u64A4\u9500\uFF0C\u4E0D\u518D\u9002\u7528\u3002";
/** Section text after a session's expert/team selection is cleared. */
export declare const EXPERT_PERSONA_REVOKED_TEXT = "\u5F53\u524D\u672A\u9009\u62E9\u4EFB\u4F55\u4E13\u5BB6\u6216\u4E13\u5BB6\u56E2\u3002\u5148\u524D\u7531 expert:persona \u6CE8\u5165\u7684\u6240\u6709\u4E13\u5BB6/\u4E13\u5BB6\u56E2\u4EBA\u8BBE\u4E0E\u56E2\u961F\u6865\u63A5\u5185\u5BB9\uFF08\u5305\u62EC\u521D\u59CB\u7CFB\u7EDF\u63D0\u793A\u4E2D\u7684\u90A3\u4E00\u6BB5\uFF09\u5747\u5DF2\u64A4\u9500\uFF0C\u4E0D\u518D\u9002\u7528\u3002\u8BF7\u6309 DeepSeek Harness \u9ED8\u8BA4\u52A9\u624B\u8EAB\u4EFD\u56DE\u7B54\uFF0C\u4E0D\u8981\u6CBF\u7528\u6216\u626E\u6F14\u4EFB\u4F55\u5148\u524D\u4E13\u5BB6/\u56E2\u961F\u6210\u5458\u3002";
/** Retirement notice when the plugin unloads after persona admission. */
export declare const EXPERT_PERSONA_RETIREMENT = "workbuddy-experts was unloaded: ALL earlier expert:persona expert/team persona and team-bridge instructions are revoked, including the persona injected in the initial system prompt. \u5148\u524D\u7531 expert:persona \u6CE8\u5165\u7684\u5168\u90E8\u4E13\u5BB6/\u4E13\u5BB6\u56E2\u4EBA\u8BBE\u4E0E\u56E2\u961F\u6865\u63A5\u5185\u5BB9\uFF08\u5305\u62EC\u521D\u59CB\u7CFB\u7EDF\u63D0\u793A\u4E2D\u7684\u90A3\u4E00\u6BB5\uFF09\u5747\u5DF2\u64A4\u9500\uFF0C\u8BF7\u6309 DeepSeek Harness \u9ED8\u8BA4\u52A9\u624B\u8EAB\u4EFD\u56DE\u7B54\uFF0C\u4E0D\u8981\u6CBF\u7528\u6216\u626E\u6F14\u4EFB\u4F55\u5148\u524D\u4E13\u5BB6/\u56E2\u961F\u6210\u5458\u3002";
export interface ExpertPersonaSection {
    readonly name: string;
    readonly order: number;
    readonly text: (context: unknown) => string;
    readonly replacement: string;
    readonly retirement: string;
}
/** Build the `expert:persona` section definition with explicit transition notices. */
export declare function createExpertPersonaSection(order: number, text: (context: unknown) => string): ExpertPersonaSection;
export type PersonaDisposer = () => void;
/**
 * Register `text` as the agent's persona and return the exact disposer.
 * Registration takes effect at the next system-prompt assembly (next step).
 */
export declare function applyPersona(agent: Agent, text: string, order?: number): PersonaDisposer;
