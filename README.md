# dsh-workbuddy-experts

在 DeepSeek Harness（dsh）中复用 **WorkBuddy 专家市场**。每个会话在输入框旁边都会有一个 **专家** 选择器；选择一个专家后，该专家的「人设（persona）」会被注入到会话的系统提示中（**合并模式**——dsh 工具链保持不变），且 **无需为每个专家维护单独的预设**。选择状态按会话持久化，刷新和完整重启后依然保留。

本项目改编自可用的
[`dsh-agent-teams`](https://github.com/NanmiCoder/dsh-agent-teams) 插件结构
（host + client 打包），并遵循 DeepSeek Harness 插件契约
（`dsh.bundle.patch` + `dsh.client`）。

## 兼容版本

| 插件版本 | 适配的 dsh | 说明 |
|---|---|---|
| `0.2.0` | `0.4.1-alpha.1`（`^0.4.1-alpha.1`） | 适配 cordis 4.3、WebServer 路由、`agent/created` 事件负载、skill provider 契约与 0.4.1 客户端模块表（`client-runtime` 已移除） |
| `0.1.0` | `0.1.0-rc.8` | 旧版，不再兼容 |

`package.json` 通过 `engines.dsh: "^0.4.1-alpha.1"` 与 `engines.node: "^24.22.3 || >=26.13.1"` 声明运行要求，dsh 0.4.1 的插件兼容性预检会据此判断；旧版 dsh 会拒绝加载。

## 工作原理

| WorkBuddy 专家概念 | dsh 中的等价实现（本插件） |
|---|---|
| `plugin.json` 清单 + `agents/*.md` 人设 | 扫描进内存的 `ExpertEntry` 目录（仅 agent） |
| 在会话开始时注入人设 | **全局一段 `expert:persona`，`text` 为函数**：每步按 `assembleContext.agent.id` 读内存表返回该会话所选专家的人设（order 0，非 complete，保留 harness 身份 + 全部 dsh 工具；0.4.1 的保留人设段改名为 `deployment:persona-prefix`，本插件以独立段并入，不覆盖部署默认人设） |
| 「切换专家」 | 更新内存人设表 + 技能 provider `invalidate()` → **下一次模型调用步骤生效**（dsh 每个步骤都重新组装 system prompt） |
| 按会话状态在重启后保留 | `SelectionStore` ↔ `~/.dsh-workbuddy-experts.json`，以会话 id 为键；启动时预填人设表 + 刷技能目录；`agent/created`（0.4.1 为串行事件，负载为单个 `{ agent, source }` 参数）重放已持久化的选择 |
| 技能（该专家的 `skills/`） | **全局 scope 门控 provider**：`list(options.scope)` → 会话 → 所选专家 → 只返回其技能（按会话隔离，见 `<available_skills>`）；返回的候选/定义 `provider` 改名为外层 `'experts'` 以通过 0.4.1 的 provider 名校验 |
| Web GUI 开关 | `ExpertSelect` 注入 `conversation.input.right`（0.4.1 仍为 list/session 槽），通过 `/plugins/dsh-workbuddy-experts/*` 精确路由与 host 通信；路由使用 0.4.1 WebServer 的默认 `auth: 'required'`，浏览器登录页 Cookie 自动携带 |

范围（v1）：**仅支持独立专家**（`expertType: "agent"`）。团队（teams）和连接器（connectors）会被忽略。

## 更多文档

- [`docs/architecture.md`](docs/architecture.md) — 最终架构
- [`docs/layout-debug.md`](docs/layout-debug.md) — UI 布局/交互排查记录（下拉定位、input 槽位、portal 外点关闭）
- [`docs/debug-persona-skills.md`](docs/debug-persona-skills.md) — 人设/技能"跟随切换"排障记录

## 目录结构

```
src/
├── index.ts            host 入口：配置/注入/应用 + 接线
├── catalog.ts          纯逻辑：扫描市场、解析清单、规范化人设
├── persona.ts          按 agent 的 systemPrompt.section 注入
├── state.ts            纯逻辑：按会话的选择持久化
└── client/
    ├── index.tsx       client 入口：插槽注入
    ├── ExpertSelect.tsx
    ├── ExpertSelect.module.css
    └── service.ts      host HTTP 客户端
cordis.patch.yml        将插件挂载进某个 profile 的 host 组合
scripts/verify.mjs      纯逻辑的离线冒烟测试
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
    root: 'C:/path/to/experts/plugins'
    stateFile: 'C:/path/to/state.json'
    logFile: 'C:/path/to/plugin.log'
```

| 键 | 默认值 | 含义 |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | **直接包含各专家包目录**的路径（每个子目录带 `.codebuddy-plugin/plugin.json`）；不是市场父目录。`expertType !== "agent"` 的团队/连接器目录会被跳过 |
| `stateFile` | `~/.dsh-workbuddy-experts.json` | 用于按会话保存选择状态的绝对/`~` 文件（跨重启持久化） |
| `logFile` | `~/.dsh-workbuddy-experts.log` | 插件自身诊断日志文件（追加写，含选择/注入/技能挂载/`agent/created` 重放等 `[workbuddy-experts]` 记录） |
| `maxPersonaBytes` | `65536` | 人设超过该大小会被带标记地截断 |
| `personaOrder` | `0` | 全局 `expert:persona` 段的 order（同 order 时 `deployment:persona-prefix` 排在其前） |

### `root` 路径注意事项

- 本机常见 WorkBuddy 市场目录为
  `~/.workbuddy/plugins/marketplaces/experts/plugins`（默认值，本机可能不存在）与
  `~/.workbuddy/plugins/marketplaces/cb_teams_marketplace/plugins`、
  `~/.workbuddy/plugins/marketplaces/codebuddy-plugins-official/plugins`；
  `~/.dsh/wb-market/experts` 是 dsh 侧的市场缓存（含 `teams/` 与
  `expert_center.json`，没有可按包扫描的专家目录），不要把它当作 `root`。
  若默认目录不存在，请把 `root` 改为实际存放专家包的 `.../plugins` 目录或自建目录。
- `root` 只扫描**下一层子目录**，不会递归找 `plugins/`。如果指向了市场父目录
  （其子目录是 `plugins/`、`teams/` 等容器），将找不到任何专家——此时目录选择器里
  只会显示「无（不使用专家）」。
- 该目录不存在不会报错，插件正常加载但 catalog 为空（日志文件会记录启动恢复结果）。

## 已验证内容

- ✅ `pnpm typecheck`、`pnpm build`、`pnpm verify` 通过（tsc host + tsc client + tsdown
  client bundle）；`lib/client.js` 为正确的 `window.__ModuleLoader__.load(...)` 形态，
  仅外部依赖 `react` / `react-dom` / `react/jsx-runtime`（由 0.4.1 的
  `@deepseek-ai/dsh-client-ui-react` 模块表行提供）。
- ✅ 离线：市场扫描（仅 agent 过滤、清单/agenda 解析、人设 + 技能目录发现）、
  人设规范化（去除 frontmatter、`${CODEBUDDY_PLUGIN_ROOT}` 展开、
  未知变量标记）、选择持久化的往返测试（`scripts/verify.mjs`，`node scripts/verify.mjs`）。
- ✅ 面向真实市场：扫描 `...\experts\plugins` → 找到 5 个独立专家
  （aihot、fbsir-super-partner、meituan-living-assistant、
  remotion-video-generator、senior-developer）；团队/不可读目录被排除。
- ✅ **已在 dsh 0.4.1-alpha.1 web 实跑验证**（独立 `DSH_HOME`、临时端口与 fixture 专家
  目录）：`dsh plugin --profile web add <本地仓库>` 安装成功；启动无报错，插件日志出现
  `skills: scope-gated global provider registered` 与 `startup restore`；客户端 bundle 出现在
  `window.__DSH_BOOT__` 条目中且经 `/plugins/??.../client.js` 正常 200 返回；
  `/plugins/dsh-workbuddy-experts/{catalog,current,select}` 路由鉴权（无 Cookie 401，登录
  Cookie 200）正常；`select` 写入 `stateFile`，重启后 `current` 仍返回所选专家且日志显示
  `startup restore: 1 session(s) restored`；scope 门控技能 provider 对所选会话返回其技能、
  其他会话返回空。
- ✅ 0.4.1 的 skill provider 契约（`SkillLookupOptions`、`SkillProviderObservation`、
  候选/定义 provider 名校验）与 `FileSystemSkillProvider` 构造参数已按 0.4.1 适配。

## 已知边界（v1）

- **仅单专家**：`expertType === "agent"`；专家团（team）与连接器（connectors）本期忽略。
- **人设合并注入，不 `complete` 接管**：用一个全局段 `expert:persona`（order 0，
  `text` 为函数、每步按会话读内存表返回），非完整覆盖 → 保留 harness 身份与全部
  dsh 工具；切换专家下一步即生效。
- **技能按会话隔离**：全局 scope 门控 provider，`list(options.scope)` → 会话 → 所选专家
  → 只返回其技能；`providerControl.invalidate()` 刷缓存。选中专家的技能进入该会话
  `<available_skills>`，其它会话不可见。
- **会话 id 作为持久化键**：`~/.dsh-workbuddy-experts.json`，重启间会话 id 稳定。
- **输入框插槽** `conversation.input.right`（`EXPERT_SLOT` 常量，0.4.1 仍为
  list/session 槽，输入卡内侧右侧、紧挨模型座）；不同 profile 暴露的输入座位需自行调整。
- **插件 HTTP 路由**默认要求已登录的 Web 页面 Cookie（`auth: 'required'`）；不暴露
  匿名访问。客户端 bundle 依赖 `@deepseek-ai/dsh-client-ui-react` 已在模块表中提供
  React 运行时。

> 完整设计见 [`docs/architecture.md`](docs/architecture.md)。
> 人设/技能与 UI 的排障记录见 [`docs/debug-persona-skills.md`](docs/debug-persona-skills.md)、[`docs/layout-debug.md`](docs/layout-debug.md)。
