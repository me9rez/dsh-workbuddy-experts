# dsh-workbuddy-experts

在 DeepSeek Harness（dsh）中复用 **WorkBuddy 专家市场**。每个会话在输入框旁边都会有一个 **专家 / 专家团** 选择器：选择一个 **独立专家** 时，该专家的「人设（persona）」会被注入到会话的系统提示中（**合并模式**——dsh 工具链保持不变）；选择一个 **专家团（team）** 时，主理人人设 + 成员表与 subagent 调度桥接段进入系统提示，成员人设文件只以绝对路径出现在桥接段里（不塞进主上下文，主理人按需 `read` 给子代理）。选择状态按会话持久化，刷新和完整重启后依然保留。

0.4.0 起，dsh web 侧边栏新增 **「专家市场」** 页面：直接从 WorkBuddy 公开专家市场目录（`expert_center.json`）浏览、搜索、按分类/类型筛选专家与专家团，在线安装/卸载（人设、清单、可拉取技能落盘到 `<dshHome>/workbuddy-experts/market/`），安装后的专家与本地 `root` 扫描结果一起进入 `/catalog` 与输入框选择器。

本项目改编自可用的
[`dsh-agent-teams`](https://github.com/NanmiCoder/dsh-agent-teams) 插件结构
（host + client 打包），并遵循 DeepSeek Harness 插件契约
（`dsh.bundle.patch` + `dsh.client`）。

## 兼容版本

| 插件版本 | 适配的 dsh | 说明 |
|---|---|---|
| `0.4.0` | `0.4.1-alpha.1`（`^0.4.1-alpha.1`） | 新增「专家市场」：侧边栏入口 + 市场页面、`/market/*` HTTP 路由、公开目录 ETag 缓存、专家/专家团在线安装与卸载，安装内容落盘到 `<dshHome>/workbuddy-experts/market/`；同时包含 0.3.3 的 state/log 默认迁移到 `<dshHome>/workbuddy-experts/`（`state.json` 与 `workbuddy-experts.log`，支持旧 `~/.dsh-workbuddy-experts.json` 一次性复制迁移与显式路径覆盖） |
| `0.3.3` | `0.4.1-alpha.1`（`^0.4.1-alpha.1`） | `stateFile`/`logFile` 默认移到 DSH home 下的 `workbuddy-experts/` 目录（`<dshHome>/workbuddy-experts/state.json` 与 `workbuddy-experts.log`，`<dshHome>` 为 `$DSH_HOME`，否则 `~/.dsh`）；启动时创建目录，并把旧的 `~/.dsh-workbuddy-experts.json` 一次性复制迁移到新位置（保留旧文件） |
| `0.3.2` | `0.4.1-alpha.1`（`^0.4.1-alpha.1`） | 增加 DSH 官方插件面板展示元数据：`locale/{zh,en}.json`（中文标题/简介/概述）、`icon.svg` 与 `docs/DETAIL*.md` |
| `0.3.1` | `0.4.1-alpha.1`（`^0.4.1-alpha.1`） | 只从配置的 `root` 目录发现单专家与专家团（按 `expertType` 区分），彻底移除 `teamsRoot` 与 wb-market 缓存兜底 |
| `0.3.0` | `0.4.1-alpha.1`（`^0.4.1-alpha.1`） | 支持独立专家 + **专家团（team）**：团队 catalog、主理人+桥接注入、团队技能并集、子代理 scope 映射、选择/持久化兼容 |
| `0.2.0` | `0.4.1-alpha.1`（`^0.4.1-alpha.1`） | 适配 cordis 4.3、WebServer 路由、`agent/created` 事件负载、skill provider 契约与 0.4.1 客户端模块表（`client-runtime` 已移除） |
| `0.1.0` | `0.1.0-rc.8` | 旧版，不再兼容 |

`package.json` 通过 `engines.dsh: "^0.4.1-alpha.1"` 与 `engines.node: "^24.22.3 || >=26.13.1"` 声明运行要求，dsh 0.4.1 的插件兼容性预检会据此判断；旧版 dsh 会拒绝加载。

## 工作原理

| WorkBuddy 专家概念 | dsh 中的等价实现（本插件） |
|---|---|
| `plugin.json` 清单 + `agents/*.md` 人设 | 扫描进内存的统一目录：`ExpertEntry`（`expertType: "agent"`，`kind: 'expert'`）与 `TeamEntry`（`expertType: "team"`，`kind: 'team'`）。团队包按 `teamInfo`（`leadAgent`/`memberAgents`）、`members` 元数据与 `agents/<id>.md` 解析；找不到/读不了的包跳过，不影响独立专家 |
| 在会话开始时注入人设 | **全局一段 `expert:persona`，`text` 为函数**：每步按 `assembleContext.agent.id` 读内存表返回该会话所选条目的人设（order 0，非 complete，保留 harness 身份 + 全部 dsh 工具）。独立专家=其 `agents/*.md` 人设；专家团=**主理人人设**（`maxPersonaBytes` 只截它；缺失时用基于团队元数据的兜底文本）+ **团队桥接段**（成员 ID/花名/职责/人设文件绝对路径表 + 调度规则：`subagent`、`read` 成员人设原文拼在 prompt 最前、顺序 SOP 用 `run_in_background: false`、追问用 `send_message`、成员产出原文转交）。两段都做 `{{...}}` 中和，避免严格插值报错 |
| 「切换专家/专家团」 | 更新内存人设表 + 技能 provider `invalidate()` → **下一次模型调用步骤生效**（dsh 每个步骤都重新组装 system prompt） |
| 按会话状态在重启后保留 | `SelectionStore` ↔ `<dshHome>/workbuddy-experts/state.json`，以会话 id 为键；独立专家存裸 id，团队存 `team:<id>`（旧的裸 id 状态文件按独立专家读取，无需迁移）；启动时预填人设表 + 刷技能目录；`agent/created`（0.4.1 为串行事件，负载为单个 `{ agent, source }` 参数）重放已持久化的选择 |
| 技能（专家/团队的 `skills/`） | **全局 scope 门控 provider**：`list(options.scope)` → 会话 → 所选条目 → 只返回其技能（按会话隔离，见 `<available_skills>`）。独立专家=其 manifest `skills` 目录；专家团=主理人 + 成员 + 团队包 `skills` 目录的**并集去重**。子代理 scope（`origin: 'subagent'`）会通过 `session.header.parentSession` 映射到父会话的选择；返回的候选/定义 `provider` 改名为外层 `'experts'` 以通过 0.4.1 的 provider 名校验 |
| Web GUI 开关 | `ExpertSelect` 注入 `conversation.input.right`（0.4.1 仍为 list/session 槽），通过 `/plugins/dsh-workbuddy-experts/*` 精确路由与 host 通信；下拉中「专家团」单独分组并带「团队」标记，选中团队后触发器显示团队名。路由使用 0.4.1 WebServer 的默认 `auth: 'required'`，浏览器登录页 Cookie 自动携带 |
| HTTP 接口 | `GET /catalog` 返回 `{ experts: [...], teams: [...] }`（每项带 `kind`；团队含 `leadName`/`memberCount`；包含已安装的市场专家）；`GET /current?id=<sessionId>` 返回 `{ sessionId, kind, expertId, teamId }`；`POST /select` 接受 `{ sessionId, kind: 'expert'|'team', id }`、`{ sessionId, expertId }`、`{ sessionId, teamId }`，字段为 `null` 清空 |
| 专家市场（0.4.0） | 目录来自 `marketUrl`（默认 WorkBuddy 公开 `expert_center.json`，约 1.1MB / 429 条），带 ETag `meta.json` 缓存、16MB 上限、超时与 UA，网络失败回落磁盘缓存；`installExpert` 把 `plugin.json`（缺失时由目录条目合成）、主理人/成员人设 md、`plugin.json` 可声明的 `skills/<name>/SKILL.md` 与本地头像原子写入 `<marketDir>/installed/<plugin>/`，并记录到 `installed.json`；市场安装目录由 `loadInstalledCatalog` 交给同一个 catalog 扫描器，因而与本地 `root` 专家一起出现在 `/catalog`、选择器、人设注入与技能隔离中 |
| 市场 HTTP 路由 | 前缀 `/plugins/dsh-workbuddy-experts`：`GET /market/catalog?q=&category=&kind=&installed=1`（优先读磁盘缓存，未缓存才联网）、`GET /market/detail?id=`（元数据 + 成员列表，不返回人设正文）、`POST /market/install {id}`、`POST /market/uninstall {id}`、`POST /market/refresh`（带 ETag 重新校验，304 时用缓存），安装/卸载后立即重载 catalog 并刷新技能目录 |
| 侧边栏入口与页面（0.4.0） | 客户端在 `main` keyed 槽注册 `workbuddy-expert-market` 页面，并在 `sidebar.panellist` 注册「专家市场」图标行；页面为中文三栏布局（搜索 + 类型/分类筛选、专家/专家团列表、详情 + 团队成员 + 安装/卸载按钮），显示加载/错误/空状态与刷新按钮 |

范围：支持独立专家与专家团；连接器（connectors）仍不处理。

## 更多文档

- [`docs/DETAIL.zh.md`](docs/DETAIL.zh.md) / [`docs/DETAIL.md`](docs/DETAIL.md) — 插件面板「概述」文档（中/英）
- [`docs/architecture.md`](docs/architecture.md) — 最终架构
- [`docs/layout-debug.md`](docs/layout-debug.md) — UI 布局/交互排查记录（下拉定位、input 槽位、portal 外点关闭）
- [`docs/debug-persona-skills.md`](docs/debug-persona-skills.md) — 人设/技能"跟随切换"排障记录

## 目录结构

```
src/
├── index.ts            host 入口：配置/注入/应用 + 接线（专家/团队统一选择与恢复、市场路由）
├── catalog.ts          纯逻辑：扫描 root 下的专家/团队包、规范化人设、生成团队桥接段
├── market.ts           纯逻辑：专家市场目录下载/ETag 缓存、映射、安装/卸载、路径安全
├── persona.ts          按 agent 的 systemPrompt.section 注入
├── state.ts            纯逻辑：按会话的选择持久化（`team:<id>` 编码，兼容旧专家 id）
└── client/
    ├── index.tsx       client 入口：输入框选择器 + 侧边栏「专家市场」入口/页面插槽
    ├── ExpertSelect.tsx
    ├── ExpertSelect.module.css
    ├── MarketPage.tsx          专家市场页面（筛选/列表/详情/安装卸载）
    ├── MarketPage.module.css
    └── service.ts      host HTTP 客户端（含 /market/*）
locale/{en,zh}.json     DSH 插件面板元数据（title/description/detail）
icon.svg                插件面板图标（package.json icon）
docs/DETAIL*.md         「概述」长文档（中/英）
cordis.patch.yml        将插件挂载进某个 profile 的 host 组合
scripts/verify.mjs      纯逻辑的离线冒烟测试（catalog/团队/桥接/状态/子代理映射）
```

## 构建

要求：Node `^24.22.3 || >=26.13.1`（与 dsh 0.4.1 一致）与 pnpm。**不需要 DSH 源码检出**：`devDependencies` 已固定安装 `@deepseek-ai/*@0.4.1-alpha.1` 的类型（以及它们需要的对等依赖），`pnpm install` 会从 npm 镜像解析这些包：

```sh
pnpm install
pnpm typecheck   # 两个 tsc 程序：host（src）+ client（src/client）
pnpm build       # tsc host → tsc client → tsdown（lib/client.js CJS 闭包工厂）
pnpm verify      # 离线冒烟测试（纯逻辑，无需 dsh 运行时）
```

> **使用本机已安装 DSH 的类型（离线/无镜像时）**：0.4.1 的 npm 包自带
> `lib/types/**/*.d.ts` 与 `src`，与已安装 dsh 的
> `<DSH 安装目录>/node_modules/@deepseek-ai/*`（本机为 `C:\dsh\node_modules\@deepseek-ai`）
> 内容一致。若无法联网安装 `devDependencies`，可以将该目录临时链接为
> `node_modules/@deepseek-ai`（或把 `node_modules/@deepseek-ai/*` 中
> `dsh-session`、`dsh-system-prompt`、`dsh-agent`、`dsh-skill`、`dsh-skill-filesystem`、
> `dsh-host-webserver`、`dsh-client-ui-slots`、`dsh-client-ui-renderer`、
> `dsh-client-ui-conversation`、`dsh-client-store`、`dsh-client-config`、`dsh-scope`、
> `dsh-llm` 等连同传递依赖复制进 `node_modules`）；也可以用 `tsconfig*.json` 的
> `compilerOptions.paths` 把 `@deepseek-ai/*` 指向
> `<DSH 安装目录>/node_modules/@deepseek-ai/*`。注意 0.4.1 已不存在
> `@deepseek-ai/dsh-client-runtime`，客户端类型改从 `@deepseek-ai/dsh-client-ui-slots/client`
> 与 `@deepseek-ai/dsh-client-ui-renderer/client` 解析。

## 安装到 profile 后重启

`dsh plugin add` 底层用 pnpm 安装，因此可以直接从 **GitHub 仓库**安装：

```sh
# 从 GitHub 仓库安装（pnpm 会解析 github: 说明符）
dsh plugin --profile <name> add github:me9rez/dsh-workbuddy-experts

# 或指定分支：github:me9rez/dsh-workbuddy-experts#master
# 本地开发/离线场景可用本地路径：
dsh plugin --profile <name> add /absolute/path/to/dsh-workbuddy-experts
# 重启 dsh（web 或 headless）—— 新会话会显示专家选择器
```

> 插件包的 `engines.dsh` 要求被安装的 dsh 为 `^0.4.1-alpha.1`；若运行其他版本，
> dsh 的兼容性预检会拒绝加载并提示使用 `dsh plugin allow-version`（不建议）。
> 本地路径安装会以 `link:` 方式链接仓库，修改源码后需重新 `pnpm build` 并重启 dsh。

## 配置（cordis.patch.yml）

默认配置写在插件的 `cordis.patch.yml` 中；可在 profile 的 user patch 或 `--patch`
层按行 id `workbuddy-experts` 覆盖：

```yaml
- id: workbuddy-experts
  config:
    root: 'C:/Users/<user>/.workbuddy/plugins/marketplaces/experts/plugins'
    stateFile: '<dshHome>/workbuddy-experts/state.json'
    logFile: '<dshHome>/workbuddy-experts/workbuddy-experts.log'
    marketUrl: 'https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace/expert_center.json'
    marketDir: 'C:/path/to/market'
```

| 键 | 默认值 | 含义 |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | 本地专家/团队包目录：直接包含各包目录（每个子目录带 `.codebuddy-plugin/plugin.json`）；按 `expertType` 区分：`agent` → 独立专家；`team` → 专家团。目录不存在或为空时 catalog 仅含市场已安装项。市场下载/安装不会写入此目录 |
| `stateFile` | `<dshHome>/workbuddy-experts/state.json` | 用于按会话保存选择状态的绝对/`~` 文件（跨重启持久化）；团队存为 `team:<id>`，独立专家存裸 id。显式配置绝对路径或 `~/...` 会覆盖默认位置 |
| `logFile` | `<dshHome>/workbuddy-experts/workbuddy-experts.log` | 插件自身诊断日志文件（追加写，含 catalog 数量、选择/人设 staging、技能挂载、`agent/created` 重放、市场安装/卸载等 `[workbuddy-experts]` 记录）。显式配置绝对路径或 `~/...` 会覆盖默认位置 |
| `maxPersonaBytes` | `65536` | 人设超过该大小会被带标记地截断；**团队只截主理人人设**，桥接段始终完整追加 |
| `personaOrder` | `0` | 全局 `expert:persona` 段的 order（同 order 时 `deployment:persona-prefix` 排在其前） |
| `marketUrl` | 公开 `expert_center.json` 地址 | 专家市场目录 JSON 地址（也可指向自建镜像；`plugins/...`、`avatars/...` 按同前缀解析） |
| `marketDir` | `<dshHome>/workbuddy-experts/market`（`$DSH_HOME` 优先，否则 `~/.dsh`） | 市场缓存与安装目录：`cache/catalog.json`、`cache/meta.json`（ETag）、`installed/<plugin>/`、`installed.json`。留空/省略即为默认，不在用户根目录散落文件 |

`<dshHome>` 解析规则与 DSH 0.4.1 的 `@deepseek-ai/dsh-home-paths` 一致：`DSH_HOME` 环境变量非空时取它（支持 `~` 展开），否则回退到 `~/.dsh`；`cordis.patch.yml` 中通过 `dshHomePath` 表达式引用同一规则，插件实现也保持同样逻辑（不依赖该内部包）。启动时会确保 `<dshHome>/workbuddy-experts/` 目录存在。

**旧版本迁移**：若使用默认位置且旧的 `~/.dsh-workbuddy-experts.json` 存在、而新默认文件不存在，启动时会把旧状态文件复制到 `<dshHome>/workbuddy-experts/state.json` 并在日志中记录一条 `state: migrated legacy ...`；旧文件保留不删除，之后只读写新位置。若新文件已存在或显式配置了 `stateFile`，则不迁移。

### 团队数据来源与路径说明

1. **只扫描 `root` 下的团队包**：
   `~/.workbuddy/plugins/marketplaces/experts/plugins/<plugin>/.codebuddy-plugin/plugin.json`
   中 `expertType: "team"`；成员来自 `members[]`（`{id, name, profession, role}`）、
   `teamInfo`（`leadAgent` / `memberAgents`）与 `agents[]`（`./agents/<id>.md`，首个/标记为
   lead 的是主理人）。成员人设直接读包内 `agents/<id>.md`，头像读 `avatar` 相对路径。
   不再读取 `~/.dsh/wb-market/experts`（`expert_center.json`/`teams/`）或任何其它外部缓存，
   因此本机默认 `root` 下只会出现 `product-pm-expert`（单专家）与 `chatlaw-team`（团队）。
2. 若团队包的成员人设文件缺失（例如 `agents/` 中缺少主理人或某成员 md），主理人使用
   基于团队名/职责/描述的兜底文本，桥接段中对缺失成员标注「人设文件缺失，按职责执行」。
3. 本机验证时无需修改用户目录：设置独立的 `DSH_HOME`（状态/日志自动落在
   `<dshHome>/workbuddy-experts/`）或显式覆盖 `stateFile`/`logFile`，并把 `root` 指到
   `C:/Users/<user>/.workbuddy/plugins/marketplaces/experts/plugins` 即可（只读）。
4. `root` 只扫描**下一层子目录**，不会递归找 `plugins/`。如果指向了市场父目录
   （其子目录是 `plugins/`、`teams/` 等容器），将找不到任何专家/团队。
5. 找不到/读不了的包会被跳过，不会影响其他专家/团队；`root` 不存在或为空时 catalog 为空，
   插件仍正常加载（日志会记录 catalog 数量与恢复结果）。

## 已验证内容

- ✅ `pnpm typecheck`、`pnpm build`、`pnpm verify` 通过（tsc host + tsc client + tsdown
  client bundle）；`lib/client.js` 为正确的 `window.__ModuleLoader__.load(...)` 形态，
  仅外部依赖 `react` / `react-dom` / `react/jsx-runtime`（由 0.4.1 的
  `@deepseek-ai/dsh-client-ui-react` 模块表行提供）。
- ✅ 离线冒烟测试（`scripts/verify.mjs`，16 项）：`root` 下独立专家与团队包扫描
  （`teamInfo`/`members`/`agents`）、团队包缺失主理人 md 的兜底文本与技能目录去重、
  `root` 不存在/为空返回空 catalog、损坏包跳过、桥接文本（成员表 + `subagent`/`read`/
  `run_in_background: false`/`send_message` + `{{ }}` 中和）、`maxPersonaBytes` 仅截主理人、
  选择编码 `team:<id>` 与旧状态文件向后兼容、子代理 scope 经 `parentSession` 映射到父会话、
  `DSH_HOME` 下的默认状态/日志路径与 `~/`/绝对路径覆盖、旧 home 状态文件一次性复制迁移（保留旧文件）；
  市场映射（字段/成员/头像 URL/分类/prompt 回退与筛选）、`defaultMarketDir`（`DSH_HOME` 优先）、
  ETag 缓存（200→304→断网回落缓存、16MB 上限、无缓存 404/网络错误报错）、安装/卸载
  （合成 plugin.json、团队技能 `SKILL.md` 与缺失告警、人设 404 原子失败、路径穿越/非法插件名拒绝、
  团队与单专家重新被 `loadCatalog` 解析）。
- ✅ 面向真实本机数据（只读）：`root` 扫描到 `product-pm-expert`（单专家）与
  `chatlaw-team`（团队，6 成员含主理人，人设路径真实存在，主理人人设 7.2KB，桥接段包含
  5 个成员绝对人设路径与调度规则）；不再包含 wb-market 缓存中的团队。
- ✅ **已在 dsh 0.4.1-alpha.1 web 实跑验证**（独立 `DSH_HOME`、临时端口 3182，测后清理）：
  `dsh plugin --profile web add <本地仓库>` 安装成功；启动无报错，日志出现
  `catalog: 1 expert(s), 1 team(s)`；`/catalog` 只返回 `product-pm-expert` 与
  `chatlaw-team`（含 `leadName`/`memberCount`）；用 `{kind:'team', id:'chatlaw-team'}` 与旧
  `{expertId:'product-pm-expert'}` 选择成功，`stateFile` 写入 `team:chatlaw-team` 与裸
  `product-pm-expert`；重启后 `current` 仍返回对应 kind/id，日志显示
  `startup restore: 2 session(s) restored`；`{expertId: null}` 清空生效；未知团队返回
  `unknown team` 错误；客户端 bundle 在 `__DSH_BOOT__` 中且经 `/plugins/??.../client.js`
  200 返回（含「专家团」/`conversation.input.right`/`kindTag`）。
- ✅ **0.3.3 路径迁移实跑验证**（隔离 `DSH_HOME` 与 `USERPROFILE` 临时目录、空闲端口，测后清理）：
  启动时自动创建 `<DSH_HOME>/workbuddy-experts/`，默认 `state.json`/`workbuddy-experts.log`
  写入该目录；旧 `~/.dsh-workbuddy-experts.json` 一次性复制迁移并保留旧文件，日志记录
  `state: migrated legacy ...`；`/select` 写入后重启（`startup restore: 2 session(s) restored`）
  选择仍可读取且不重复迁移；显式配置绝对 `stateFile` 与 `~/...` `logFile` 生效，默认状态文件不变。
- ✅ 团队技能并集 + 子代理映射探针（fixture 团队包 + 构建产物 `lib/expert-provider.js`）：
  父会话看到主理人/成员/团队技能并集去重后的 `member-skill`/`root-skill`，子代理
  (`origin: subagent`) 通过 `parentSession` 得到同样技能，其他会话为空，`get` 可读取技能正文。
- ✅ **专家市场已在 dsh 0.4.1-alpha.1 web 实跑验证**（0.4.0；独立 `DSH_HOME=C:/temp/dsh-wbe-market-001`、
  临时端口 3185，测后清理，未触碰 `C:\dsh\home`）：
  - 真实公开目录 `GET /market/catalog` 返回 429 条（376 专家 + 53 专家团）、15 个分类，`source=network`；
    `q`/`category`/`kind` 过滤生效；`/market/detail?id=CloudOpsTeam` 返回 4 名成员且不含人设正文。
  - `POST /market/install` 真实安装 `CloudOpsTeam`（4 份人设 + 3 个 `SKILL.md`）与 `ContentCreator`
    （1 份人设 + 5 个 `SKILL.md` + 本地头像）到 `<DSH_HOME>/workbuddy-experts/market/installed/`；
    安装后 `/catalog` 立即出现 `cloud-ops-team`（leadName=首席技术支持官，memberCount=3）与
    `content-creator`；`/select` 选中 `cloud-ops-team` 成功；重启后 `/catalog` 仍含两者、
    `startup restore: 1 session(s) restored`、`/current` 保持 `team:cloud-ops-team`。
  - `POST /market/uninstall` 移除 `ContentCreator` 后 `/catalog` 立即只剩 `cloud-ops-team`；
    未知 id 安装/卸载分别返回 404 + 清晰错误；`POST /market/refresh` ETag 命中返回
    `source=not-modified`。
  - 客户端 bundle 出现在 `__DSH_BOOT__`（inject 含 ui-sidebar / ui-layout），经
    `/plugins/??@me9rez/dsh-workbuddy-experts/client.js` 200 返回，包含「专家市场」、
    `sidebar.panellist`、`workbuddy-expert-market`、`conversation.input.right`。

## 已知边界（v1）

- **连接器不处理**：`expertType` 为 `agent` 与 `team` 以外的包（如连接器）跳过。
- **仅 `root` 一个数据来源**：不从 `~/.dsh/wb-market` 或其它外部缓存读取团队；没有 `teamsRoot` 配置。
- **人设合并注入，不 `complete` 接管**：用一个全局段 `expert:persona`（order 0，
  `text` 为函数、每步按会话读内存表返回），非完整覆盖 → 保留 harness 身份与全部
  dsh 工具；切换专家/团队下一步即生效。
- **团队主理人人设兜底**：团队包缺少主理人人设 md 时，主理人人设是基于团队名/职责/描述的
  通用兜底文本（桥接段仍完整）；包内提供 `agents/<lead>.md`（如 `chatlaw-team`）时使用原文。
- **成员人设不复制**：桥接段引用成员人设文件的绝对路径（包内 `agents/<id>.md`），不复制到
  插件自己的目录；若团队包被移动/删除，对应路径会失效，提示「人设文件缺失，按职责执行」。
- **团队技能发现**：合并团队包 `skills/` 目录、manifest `skills` 字段及成员 `skills`
  字段指定的目录（去重）。
- **子代理 scope 映射**：0.4.1 子代理通过 `session.header.parentSession`（仅
  `origin === 'subagent'`）映射到直接父会话的选择；更深层嵌套或 side/rewind 会话不向上回溯。
- **技能按会话隔离**：全局 scope 门控 provider，`list(options.scope)` → 会话 → 所选专家/团队
  → 只返回其技能；`providerControl.invalidate()` 刷缓存。选中条目的技能进入该会话
  `<available_skills>`，其它会话不可见。
- **会话 id 作为持久化键**：`<dshHome>/workbuddy-experts/state.json`，重启间会话 id 稳定；团队值带
  `team:` 前缀，旧版裸 expert id 直接兼容；旧默认 `~/.dsh-workbuddy-experts.json` 会在首次启动时复制迁移（保留原文件）。
- **输入框插槽** `conversation.input.right`（`EXPERT_SLOT` 常量，0.4.1 仍为
  list/session 槽，输入卡内侧右侧、紧挨模型座）；不同 profile 暴露的输入座位需自行调整。
- **插件 HTTP 路由**默认要求已登录的 Web 页面 Cookie（`auth: 'required'`）；不暴露
  匿名访问。客户端 bundle 依赖 `@deepseek-ai/dsh-client-ui-react` 已在模块表中提供
  React 运行时。
- **未在真实浏览器中点击下拉渲染/切换团队**（只验证了 bundle 注入与接口/编译），
  也未跑真实模型调用验证主理人按桥接段调度 subagent 的行为。
- **专家市场（0.4.0）仍有限制**：
  - 技能只下载 `plugin.json` 中 `skills` 声明的 `SKILL.md` 单文件（CDN 禁止目录枚举，无法列出技能附属脚本/资源）；缺失的 `SKILL.md` 会在安装结果 `warnings` 中标注并跳过，不失败。
  - 人设文件按目录的 `promptFile` / 成员 `promptFile` 下载；任一必填人设 404/网络失败会使整个安装失败并返回明确错误（原子写入，不留半成品，也不生成假人设）。`plugin.json` 404 或无效时按目录条目合成最小清单并给出 warning。
  - 列表/详情中的头像使用 CDN 绝对 URL；离线时图片可能无法加载（列表有首字兜底）。安装时若 `plugin.json` 声明的本地头像可下载则落到包内并写入 catalog。
  - `/market/catalog` 与 `/market/detail` 优先读磁盘缓存（首次无缓存时才联网）；需要更新目录时调用 `POST /market/refresh`（或页面上的「刷新目录」），ETag 未变则 304 复用缓存，网络失败时带 warning 回落本地缓存。
  - 已安装市场专家与本地 `root` 同 id 时本地包优先（按 `kind:id` 去重）；卸载只删除 `<marketDir>/installed/<plugin>/` 与 `installed.json` 记录，不触碰 `root`。
  - 真实浏览器内点击侧栏入口/安装按钮的交互渲染未做自动化验证（仅验证了 bundle 注入、页面源码与全部 HTTP 路由）；未跑真实模型调用。

> 完整设计见 [`docs/architecture.md`](docs/architecture.md)。
> 人设/技能与 UI 的排障记录见 [`docs/debug-persona-skills.md`](docs/debug-persona-skills.md)、[`docs/layout-debug.md`](docs/layout-debug.md)。
