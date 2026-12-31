# WorkBuddy Experts

Reuse the WorkBuddy experts and teams already downloaded locally on this machine beside the DeepSeek Harness (dsh) composer: pick a **single expert** or a **team** per session without maintaining per-expert presets.

## Features

- **Single expert (`expertType: "agent"`)**: injects the `agents/*.md` persona into the session system prompt in merge mode (harness identity and all dsh tools stay intact); skills come from the manifest `skills` field and the package's default `skills/` directory.
- **Team (`expertType: "team"`)**: injects the lead persona plus a team dispatch bridge. The bridge lists members (id, display name, duty, absolute persona file path) and rules: dispatch with `subagent`, `read` the member persona into the front of the prompt, use `run_in_background: false` for sequential SOP steps, follow up with `send_message`, and forward member output verbatim. Member personas stay out of the main context; `maxPersonaBytes` truncates only the lead persona.
- **Per-session skills**: the skill provider exposes only the selected entry's skills; teams expose the deduplicated union of team, lead and member `skills/` dirs. Subagent scopes (`origin: subagent`) map to the direct parent session via `parentSession`.
- **Persistence**: selections are stored per session id in `stateFile` (default `<dshHome>/workbuddy-experts/state.json`), restored across refresh and restart; teams use `team:<id>`, single experts use a bare id (legacy state files remain compatible).
- **Persona revocation and switch notices (0.5.2)**: the `expert:persona` section carries custom `replacement`/`retirement` notices stating that ALL earlier expert/team persona and team-bridge instructions — including the persona injected in the initial system prompt — are replaced or revoked. Clearing the selection ("无（不使用专家）") injects an explicit revocation instruction instead of only empty text so the model does not keep acting as the first expert. `maxPersonaBytes` truncates only the expert/lead persona body, never the notices or revocation text.
- **Picker**: the composer-right dropdown groups teams (with a team badge) and single experts by profession, with "no expert", selected/hover states, outside-click close and `Escape` close.
- **Local expert library (read-only, 0.5.x)**: a sidebar "本地专家" entry opens a read-only page showing the single experts and teams downloaded by WorkBuddy under the local `root` (avatar, name, profession, tags, description, type, member/skill counts), with search and type filters (all / expert / team); the detail pane lists team members, skills and a single-expert persona entry. Clicking a skill card opens a skill preview dialog (SKILL.md content, owning expert/plugin/source info, attachment list; clicking an attachment switches to an in-dialog text-file view with a back button). Clicking a team member card or the single-expert "专家人设" card opens a persona preview dialog (Markdown source, name/profession/role/source path). Dialogs are opaque and fixed-position, close via button, overlay click or `Escape`, and show Chinese loading/error/empty states. Data comes only from the local `root` scan — no network, no download, no install/uninstall/refresh, and no cache or install directories are read/written; the empty state says "未发现本地 WorkBuddy 专家，请先在 WorkBuddy 中下载/安装专家".

## Install

```sh
dsh plugin --profile <name> add github:me9rez/dsh-workbuddy-experts
# or a local path:
dsh plugin --profile <name> add /absolute/path/to/dsh-workbuddy-experts
# restart dsh (web or headless)
```

Requires dsh `^0.4.1-alpha.1` and Node `^24.22.3 || >=26.13.1`. Download/install the desired experts or teams in WorkBuddy first (the full packages are unzipped under the default `root`).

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
```

| Key | Default | Meaning |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | Local WorkBuddy experts directory: immediate subdirectories are expert/team packages (`.codebuddy-plugin/plugin.json`), split by `expertType`; the full package's `skills/`, `agents/` etc. are reused; missing or empty root yields an empty catalog |
| `stateFile` | `<dshHome>/workbuddy-experts/state.json` | Per-session selection persistence (explicit absolute/`~` path overrides) |
| `logFile` | `<dshHome>/workbuddy-experts/workbuddy-experts.log` | Plugin diagnostics (catalog count, persona staging, skill refresh, `agent/created` replay; explicit absolute/`~` path overrides) |
| `maxPersonaBytes` | `65536` | Persona truncation limit (lead persona only for teams) |
| `personaOrder` | `0` | Global `expert:persona` section order |

`<dshHome>` resolves like DSH 0.4.1's `dsh-home-paths`: `$DSH_HOME` when non-blank, otherwise `~/.dsh`; the `workbuddy-experts/` folder is created at startup. If the default location is used and the legacy `~/.dsh-workbuddy-experts.json` exists while the new state file is missing, startup copies it once to the new location (old file kept) and logs the migration.

## Usage

Open the picker from the "专家" button on the right of the composer and choose a team or expert. The choice takes effect on the next model step without reopening the session; choose "无（不使用专家）" to clear it.

Open "本地专家" in the sidebar to browse the experts and teams downloaded under the local `root`, search, filter by type, and view team members and skills; click a skill card to preview SKILL.md and text attachments, or click a team member / single-expert persona card to preview the persona Markdown source (`Escape`, overlay click or the close button exits; attachment views have a back button). The page is read-only (no install/uninstall/refresh buttons); download or remove experts in the WorkBuddy desktop app and restart dsh to see changes. Local read-only HTTP routes under `/plugins/dsh-workbuddy-experts`: `GET /market/catalog?q=&kind=&category=`, `GET /market/detail?id=`, `GET /market/avatar?id=&member=`, `GET /market/skill?plugin=&skill=` (SKILL.md content + attachments), `GET /market/skill-file?plugin=&skill=&path=` (text attachment, ≤256KB), `GET /market/member?plugin=&member=` (member persona source; omit `member` for a single expert). All routes only read the local `root` scan and package files, never the network, and enforce path-traversal/symlink-escape checks.

## Known limitations

- Only `root` is scanned; no network, downloads or installs, and no cache or install directories are read or written; connector packages are ignored.
- A team package missing its lead persona markdown falls back to metadata-based lead text; member persona files are referenced by absolute path (not copied), so moving/removing the package breaks those paths.
- Subagent mapping covers direct parent sessions only (`origin === 'subagent'`); deeper nesting and side/rewind sessions are not walked.
- HTTP routes require the authenticated Web page cookie; anonymous access is not exposed.
- The local library shows packages discovered by the scan; newly downloaded packages appear after restarting dsh. Avatars are served by a local read-only route from inside the package and fall back to the initial when missing. Real-browser click-through of the sidebar entry/page and preview dialogs was not automated in this environment (bundle injection and all HTTP routes were verified).
- Preview limits: SKILL.md ≤1MB; skill attachment list capped at 100 entries (path-sorted, with a truncation flag); text attachment preview supports common text extensions up to 256KB (binaries/oversized files return explicit errors); persona preview ≤512KB; symlinks are excluded from attachments and escaping paths are rejected; Markdown rendering is a built-in lightweight renderer (headings, lists, quotes, code blocks, inline code/bold) without images, HTML or links.
