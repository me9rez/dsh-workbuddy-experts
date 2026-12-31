# WorkBuddy Experts

Reuse the WorkBuddy experts marketplace beside the DeepSeek Harness (dsh) composer: pick a **single expert** or a **team** per session without maintaining per-expert presets.

## Features

- **Single expert (`expertType: "agent"`)**: injects the `agents/*.md` persona into the session system prompt in merge mode (harness identity and all dsh tools stay intact); skills come from the manifest `skills` field.
- **Team (`expertType: "team"`)**: injects the lead persona plus a team dispatch bridge. The bridge lists members (id, display name, duty, absolute persona file path) and rules: dispatch with `subagent`, `read` the member persona into the front of the prompt, use `run_in_background: false` for sequential SOP steps, follow up with `send_message`, and forward member output verbatim. Member personas stay out of the main context; `maxPersonaBytes` truncates only the lead persona.
- **Per-session skills**: the skill provider exposes only the selected entry's skills; teams expose the deduplicated union of team, lead and member `skills/` dirs. Subagent scopes (`origin: subagent`) map to the direct parent session via `parentSession`.
- **Persistence**: selections are stored per session id in `stateFile` (default `<dshHome>/workbuddy-experts/state.json`), restored across refresh and restart; teams use `team:<id>`, single experts use a bare id (legacy state files remain compatible).
- **Picker**: the composer-right dropdown groups teams (with a team badge) and single experts by profession, with "no expert", selected/hover states, outside-click close and `Escape` close.
- **Expert market (0.4.0)**: a sidebar "专家市场" entry opens a Chinese market page (search + type/category filters, list, detail with team members, install/uninstall/refresh, loading/error/empty states). It reads the public WorkBuddy `expert_center.json` (ETag-cached, 16MB cap, cache fallback when offline), installs plugins/personas/fetchable `SKILL.md`s into `<dshHome>/workbuddy-experts/market/installed/`, and installed entries join `/catalog`, the composer picker, persona injection and per-session skill isolation. Shared uninstall removes the market package and record only.

## Install

```sh
dsh plugin --profile <name> add github:me9rez/dsh-workbuddy-experts
# or a local path:
dsh plugin --profile <name> add /absolute/path/to/dsh-workbuddy-experts
# restart dsh (web or headless)
```

Requires dsh `^0.4.1-alpha.1` and Node `^24.22.3 || >=26.13.1`.

## Configuration

Override row id `workbuddy-experts` in the profile `cordis.patch.yml` (or a `--patch` layer):

```yaml
- id: workbuddy-experts
  config:
    root: '~/.workbuddy/plugins/marketplaces/experts/plugins'
    stateFile: '<dshHome>/workbuddy-experts/state.json'
    logFile: '<dshHome>/workbuddy-experts/workbuddy-experts.log'
    maxPersonaBytes: 65536
    personaOrder: 0
    marketUrl: 'https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace/expert_center.json'
    marketDir: '<dshHome>/workbuddy-experts/market'
```

| Key | Default | Meaning |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | Local catalog source: immediate subdirectories are expert/team packages (`.codebuddy-plugin/plugin.json`), split by `expertType`. Missing or empty root yields an empty catalog (market installs never write here) |
| `stateFile` | `<dshHome>/workbuddy-experts/state.json` | Per-session selection persistence (explicit absolute/`~` path overrides) |
| `logFile` | `<dshHome>/workbuddy-experts/workbuddy-experts.log` | Plugin diagnostics (catalog count, persona staging, skill refresh, `agent/created` replay, market install/uninstall; explicit absolute/`~` path overrides) |
| `maxPersonaBytes` | `65536` | Persona truncation limit (lead persona only for teams) |
| `personaOrder` | `0` | Global `expert:persona` section order |
| `marketUrl` | public `expert_center.json` | Expert market catalog URL (`plugins/...` and `avatars/...` resolve against the same base) |
| `marketDir` | `<dshHome>/workbuddy-experts/market` (`$DSH_HOME`, else `~/.dsh`) | Market cache (`cache/catalog.json`, `cache/meta.json`) and installs (`installed/<plugin>/`, `installed.json`) |

`<dshHome>` resolves like DSH 0.4.1's `dsh-home-paths`: `$DSH_HOME` when non-blank, otherwise `~/.dsh`; the `workbuddy-experts/` folder is created at startup. If the default location is used and the legacy `~/.dsh-workbuddy-experts.json` exists while the new state file is missing, startup copies it once to the new location (old file kept) and logs the migration.

## Usage

Open the picker from the "专家" button on the right of the composer and choose a team or expert. The choice takes effect on the next model step without reopening the session; choose "无（不使用专家）" to clear it.

Open "专家市场" in the sidebar to browse the public catalog, filter by search/type/category, view team members, and install or uninstall entries. Installed experts/teams appear in the composer picker immediately after installation. HTTP routes under `/plugins/dsh-workbuddy-experts`: `GET /market/catalog?q=&category=&kind=&installed=1`, `GET /market/detail?id=`, `POST /market/install {id}`, `POST /market/uninstall {id}`, `POST /market/refresh`.

## Known limitations

- Only `root` is scanned; teams are not read from wb-market or other external caches, and connector packages are ignored.
- A team package missing its lead persona markdown falls back to metadata-based lead text; member persona files are referenced by absolute path (not copied), so moving/removing the package breaks those paths.
- Subagent mapping covers direct parent sessions only (`origin === 'subagent'`); deeper nesting and side/rewind sessions are not walked.
- HTTP routes require the authenticated Web page cookie; anonymous access is not exposed.
- Market installs fetch only the manifest's declared `SKILL.md` per skill dir (CDN has no directory listing, so extra skill files are skipped with warnings); a missing/404 required persona fails the install atomically with an explicit error; a missing plugin.json is synthesized from the center entry; avatars in the list/detail use CDN URLs and a local copy is stored when the manifest declares one.
- `/market/catalog` and `/market/detail` read the on-disk cache first; use `/market/refresh` (or the page refresh button) to revalidate with ETag. Real-browser click-through of the sidebar entry/page was not automated in this environment (bundle injection and all HTTP routes were verified).
