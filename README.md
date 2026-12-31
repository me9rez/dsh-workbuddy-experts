# dsh-workbuddy-experts

在 DeepSeek Harness（dsh）中使用**本机 WorkBuddy 已下载的专家与专家团**：每个会话在输入框旁选择独立专家或专家团，注入对应人设与技能；侧边栏「本地专家」只读展示本地专家库，支持技能、附件与成员人设预览。适配 DSH `^0.4.1-alpha.1`，当前版本 `0.5.2`。

## 功能特性

- **独立专家（`expertType: "agent"`）**：把 `agents/*.md` 人设以合并模式注入当前会话系统提示（保留 harness 身份与全部 dsh 工具）；技能取自清单 `skills` 字段与包内默认 `skills/` 目录。
- **专家团（`expertType: "team"`）**：注入主理人人设 + 团队桥接段（成员表、人设文件绝对路径与 `subagent` / `read` / `run_in_background: false` / `send_message` 调度规则）；成员人设不塞进主上下文，`maxPersonaBytes` 只截主理人；缺失主理人人设时回退到团队元数据兜底文本。
- **技能按会话隔离**：全局 scope 门控技能 provider 只返回当前会话所选条目的技能；专家团为主理人、成员与团队包 `skills/` 目录的并集去重；`origin: subagent` 的子代理经 `parentSession` 映射到直接父会话。
- **选择持久化**：按会话 id 存入 `stateFile`（默认 `<dshHome>/workbuddy-experts/state.json`），团队存 `team:<id>`、独立专家存裸 id，兼容旧状态文件，刷新/重启后自动恢复。
- **清空/切换显式撤销人设**：`expert:persona` 携带自定义 `replacement`/`retirement` 通知，明确说明所有先前的专家/专家团人设与团队桥接内容（包括初始系统提示中的那一段）均被取代或撤销；清空选择时注入明确的中文撤销指令而不再只返回空文本，避免模型继续沿用最初专家人设。
- **本地专家库（只读）**：侧边栏「本地专家」展示本地 `root` 下的单专家与专家团（头像、名称、职业、标签、简介、类型、成员数/技能数），支持搜索与按类型（全部/专家/专家团）筛选；数据完全来自本地扫描，不联网、不下载、不安装/卸载/刷新，也不读写缓存或安装目录。
- **技能与成员预览**：点击技能卡片预览 SKILL.md（轻量安全 Markdown 渲染）、所属专家/Plugin/来源信息与附件列表，附件可切到二级文本视图并返回；点击团队成员卡片或单专家「专家人设」预览成员人设 Markdown 原文、角色与来源路径。弹窗支持关闭按钮、遮罩点击、`Escape` 与背景滚动锁定。

## 安装与快速开始

1. 先在 WorkBuddy 桌面端下载/安装需要的专家或专家团，完整包位于 `root`（默认 `~/.workbuddy/plugins/marketplaces/experts/plugins`）。
2. 安装插件（`github:` 安装或本地路径 link，后者修改源码后需重新 `pnpm build` 并重启）：

```sh
dsh plugin --profile <name> add github:me9rez/dsh-workbuddy-experts
dsh plugin --profile <name> add /absolute/path/to/dsh-workbuddy-experts
```

3. 重启 dsh（web 或 headless）后，在输入框右侧点击「专家」选择专家/专家团，或在侧边栏打开「本地专家」。

> 要求 dsh `^0.4.1-alpha.1`、Node `^24.22.3 || >=26.13.1`；版本不匹配会被兼容性预检拒绝加载（`dsh plugin allow-version` 可强制，不建议）。

## 使用说明

- **选择、切换与清空**：点击输入框右侧「专家」打开下拉；「专家团」（带团队标签）与专家按职业分组，选择「无（不使用专家）」清空。选择、切换或清空后无需重开会话，下一次模型步骤生效；系统提示会附带明确通知/撤销文本，指明包括初始系统提示在内的旧专家人设不再适用。
- **本地专家库与预览**：侧边栏「本地专家」→ 搜索或按类型筛选 → 选中条目查看团队成员、技能列表与单专家人设入口。技能预览含 SKILL.md、附件列表与文本附件二级视图；成员/单专家人设预览展示 Markdown 原文、角色与来源路径。预览只读取本地包内文件，拒绝路径穿越与符号链接逃逸；`Escape`、遮罩或关闭按钮退出。未发现本地专家时提示「未发现本地 WorkBuddy 专家，请先在 WorkBuddy 中下载/安装专家」；如需更新或移除专家，请在 WorkBuddy 中操作后重启 dsh。
- **状态与迁移**：状态与日志默认在 `<dshHome>/workbuddy-experts/`（`<dshHome>` 为 `$DSH_HOME`，否则 `~/.dsh`）。默认位置首次启动时若存在旧 `~/.dsh-workbuddy-experts.json`，会一次性复制迁移到新位置（原文件保留）。

## 配置

默认值见 `cordis.patch.yml`；可在 profile 的 user patch 或 `--patch` 层按行 id `workbuddy-experts` 覆盖：

```yaml
- id: workbuddy-experts
  config:
    root: '~/.workbuddy/plugins/marketplaces/experts/plugins'
    stateFile: '<dshHome>/workbuddy-experts/state.json'
    logFile: '<dshHome>/workbuddy-experts/workbuddy-experts.log'
    maxPersonaBytes: 65536
    personaOrder: 0
```

| 键 | 默认值 | 含义 |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | 本地 WorkBuddy 已下载专家目录：只扫描下一层子目录，按 `.codebuddy-plugin/plugin.json` 的 `expertType` 区分 `agent`/`team`；包内 `skills/`、`agents/` 随包复用；不存在或为空时 catalog 为空 |
| `stateFile` | `<dshHome>/workbuddy-experts/state.json` | 按会话保存选择状态；支持绝对路径或 `~/...` 覆盖 |
| `logFile` | `<dshHome>/workbuddy-experts/workbuddy-experts.log` | 诊断日志（catalog 数量、选择/撤销/人设 staging、技能刷新、`agent/created` 重放） |
| `maxPersonaBytes` | `65536` | 专家/主理人人设截断上限；团队桥接段、通知与撤销文本不截断 |
| `personaOrder` | `0` | 全局 `expert:persona` 段 order |

`<dshHome>` 解析规则与 DSH 0.4.1 的 `dsh-home-paths` 一致：`DSH_HOME` 非空时取它（支持 `~` 展开），否则回退 `~/.dsh`；启动时确保 `<dshHome>/workbuddy-experts/` 目录存在。

## 兼容版本

| 插件版本 | 适配的 dsh | 运行要求 |
|---|---|---|
| `0.5.2`（当前） | `^0.4.1-alpha.1` | Node `^24.22.3 \|\| >=26.13.1` |

要求声明在 `package.json` 的 `engines.dsh` / `engines.node`，dsh 0.4.1 的兼容性预检据此判断。历史版本（0.1.0–0.5.1）见 [`CHANGELOG.md`](CHANGELOG.md)。

## 开发与测试

需要 Node `^24.22.3 || >=26.13.1` 与 pnpm；`devDependencies` 已固定 `@deepseek-ai/*@0.4.1-alpha.1` 类型，无需 DSH 源码 checkout。

```sh
pnpm install --frozen-lockfile
pnpm typecheck   # host（src）+ client（src/client）两套 tsc
pnpm build       # tsc host → tsc client → tsdown（lib/client.js）
pnpm verify      # 20 项离线冒烟测试（纯逻辑，无需 dsh 运行时）
```

源码结构：

```
src/
├── index.ts           宿主入口：配置接线、人设段与通知、技能门控、只读 HTTP 路由
├── catalog.ts         扫描 root 下的专家/团队包、规范化人设、生成团队桥接段
├── market.ts          本地专家库只读投影 + 技能/附件/成员人设安全读取
├── persona.ts         人设段常量、replacement/retirement 通知与撤销文本
├── expert-provider.ts 按会话门控的技能 provider
├── state.ts           按会话选择持久化与 <dshHome> 路径解析
└── client/            ExpertSelect（输入框选择器）+ MarketPage（本地专家页 + 预览弹窗）
scripts/verify.mjs     20 项离线冒烟测试（纯逻辑）
locale/、icon.svg      DSH 插件面板元数据与图标
docs/                  架构、面板概述、验证记录与排障笔记
```

当前验证：`pnpm typecheck`、`pnpm build`、`pnpm verify`（20 项离线冒烟）通过；已在隔离临时 `DSH_HOME` + 空闲端口实测启动、bundle 注入、只读路由、技能/成员预览与选择→切换→清空流程，详见 [`docs/VERIFICATION.md`](docs/VERIFICATION.md)。

## 已知限制

- 仅支持独立专家（`agent`）与专家团（`team`）；连接器（connectors）及其他类型忽略。
- 团队成员人设按包内绝对路径引用、不复制；团队包移动/删除后路径失效（桥接段会提示「人设文件缺失，按职责执行」）。子代理仅映射直接父会话，更深层嵌套与 side/rewind 会话不回溯。
- 只扫描 `root` 一个来源；在 WorkBuddy 中新下载的专家需重启 dsh 后出现，头像从包内只读读取，缺失时回退首字。
- 预览限制：SKILL.md ≤1MB；技能附件列表最多 100 个（按路径排序，超出标记截断）；文本附件仅支持 `.md`/`.txt`/`.json`/`.yaml`/`.yml`/`.js`/`.ts`/`.py`/`.sh`/`.ps1` 等后缀且 ≤256KB，二进制/超限返回明确错误；人设 ≤512KB；符号链接不列入附件并拒绝逃逸路径；Markdown 为内置轻量渲染（标题/列表/引用/代码块/行内代码与加粗），不渲染图片、HTML 或链接。
- 输入框插槽为 `conversation.input.right`，不同 profile 的输入座位布局可能需自行调整；HTTP 路由要求已登录的 Web 页面 Cookie，不暴露匿名访问。
- 未做真实浏览器内点击下拉/本地专家页面及预览弹窗的自动化验证（仅验证 bundle 注入、页面源码与全部 HTTP 路由）；未跑真实模型调用验证主理人按桥接段调度 subagent，也未在真实模型会话中复测清空后的模型回答。

## 文档

- [`docs/architecture.md`](docs/architecture.md) — 架构与关键机制
- [`docs/DETAIL.zh.md`](docs/DETAIL.zh.md) / [`docs/DETAIL.md`](docs/DETAIL.md) — 插件面板「概述」文档（中/英）
- [`docs/VERIFICATION.md`](docs/VERIFICATION.md) — 验证清单与实测记录
- [`CHANGELOG.md`](CHANGELOG.md) — 版本历史与更新要点
- [`docs/debug-persona-skills.md`](docs/debug-persona-skills.md)、[`docs/layout-debug.md`](docs/layout-debug.md) — 人设/技能与 UI 布局排障记录
