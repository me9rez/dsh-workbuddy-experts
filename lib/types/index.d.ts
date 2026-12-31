/**
 * dsh-workbuddy-experts host plugin.
 *
 * Reuses the WorkBuddy experts marketplace (`expertType: "agent"` and
 * `expertType: "team"` packages) in DeepSeek Harness. In the web GUI each
 * session gets an "expert/team" picker next to the composer; choosing a single
 * expert injects that expert's persona into the session's system prompt
 * (merge mode — no `complete`, dsh tooling intact), and choosing a team injects
 * the team lead's persona plus a DSH dispatch bridge (member table + subagent
 * rules) while exposing the team's skill dirs. Selections are persisted per
 * session and re-applied automatically when the agent is created/resumed, so
 * the choice survives refresh and full restarts.
 */
import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
/** Plugin identity / entry points. */
export declare const name = "workbuddy-experts";
export declare const inject: readonly ['agents', 'systemPrompt', 'skills'];
/** Plugin configuration. */
export interface Config {
    /** Where the WorkBuddy experts marketplace lives (single experts and team packages; default `~/.workbuddy/plugins/marketplaces/experts/plugins`). */
    root?: string;
    /** Absolute/`~` file for the per-session selection state (default `<dshHome>/workbuddy-experts/state.json`). */
    stateFile?: string;
    /** Absolute/`~` file for this plugin's own diagnostic log (default `<dshHome>/workbuddy-experts/workbuddy-experts.log`). */
    logFile?: string;
    /** Reject a persona larger than this many characters (applies to the lead persona only for teams). */
    maxPersonaBytes?: number;
    /** Prompt-section order override (default 0, the persona slot). */
    personaOrder?: number;
    /** WorkBuddy expert market catalog URL (default the public expert_center.json). */
    marketUrl?: string;
    /** Market cache + installed packages dir (default `<dshHome>/workbuddy-experts/market`). */
    marketDir?: string;
}
export declare const Config: z<Config>;
export declare function apply(ctx: Context, config: Config): void;
