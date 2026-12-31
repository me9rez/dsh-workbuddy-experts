# dsh-workbuddy-experts

在 DeepSeek Harness（dsh）中复用 **WorkBuddy 专家市场**：每个会话在输入框旁选择**独立专家**或**专家团**——独立专家注入其人设，专家团注入主理人人设 + subagent 调度桥接段；技能按会话隔离；侧边栏内置**专家市场**页面可浏览、安装与卸载公开专家；选择跨刷新与重启持久化。适配 DSH `^0.4.1-alpha.1`（当前版本 0.4.0）。

## 功能特性

- **独立专家（`expertType: "agent"`）**：把 `agents/*.md` 人设以合并模式注入当前会话系统提示（保留 harness 身份与全部 dsh 工具）；技能取自清单 `skills` 字段。
- **专家团（`expertType: "team"`）**：注入主理人人设 + 团队桥接段（成员表、人设文件绝对路径与 `subagent` / `read` / `run_in_background: false` / `send_message` 调度规则）；成员人设不塞进主上下文，`maxPersonaBytes` 只截主理人；缺失主理人人设时回退到团队元数据兜底文本。
- **技能按会话隔离**：全局 scope 门控技能 provider 只返回当前会话所选条目的技能；专家团为主理人、成员与团队包 `skills/` 目录的并集去重；`origin: subagent` 的子代理经 `parentSession` 映射到直接父会话。
- **选择持久化**：按会话 id 存入 `stateFile`（默认 `<dshHome>/workbuddy-experts/state.json`），团队存 `team:<id>`、独立专家存裸 id，兼容旧状态文件。
- **专家市场页面**：侧边栏「专家市场」入口，支持搜索、类型/分类筛选、详情与团队成员、安装/卸载/刷新目录；目录来自 WorkBuddy 公开 `expert_center.json`（ETag 缓存、16MB 上限、超时、断网回落本地缓存）。
- **即装即用**：市场安装的专家/专家团落盘到 `<marketDir>/installed/`，与本地 `root` 扫描结果一起进入 `/catalog`、输入框选择器、人设注入与技能隔离。

## 安装与快速开始

```sh
# 从 GitHub 安装（pnpm 解析 github: 说明符；可加 #<branch> 指定分支）
dsh plugin --profile <name> add github:me9rez/dsh-workbuddy-experts

# 或从本地路径安装（link: 方式，修改源码后需重新 pnpm build 并重启）
dsh plugin --profile <name> add /absolute/path/to/dsh-workbuddy-experts
```

重启 dsh（web 或 headless）后：

1. 在输入框右侧点击「专家」按钮，选择独立专家或专家团（下一次模型步骤生效）。
2. 在侧边栏打开「专家市场」，浏览公开目录并安装需要的专家/专家团。

> `engines.dsh` 要求被安装的 dsh 为 `^0.4.1-alpha.1`；其他版本会被兼容性预检拒绝加载（可用 `dsh plugin allow-version` 强制，不建议）。

## 使用说明

- **选择专家/专家团**：点击输入框右侧「专家」按钮打开下拉；「专家团」（带团队标签）与专家按职业分组，选择「无（不使用专家）」清空。选择后无需重开会话，下一步生效。
- **市场安装/卸载**：侧边栏「专家市场」→ 搜索或按类型/分类筛选 → 选中条目查看详情与团队成员 → 点击「安装」或「卸载」。与本地 `root` 同 id 时本地包优先；卸载只删除市场安装目录与 `installed.json` 记录，不触碰 `root`。
- **刷新目录**：页面「刷新目录」按钮（`POST /market/refresh`）带 ETag 重新校验；未变化则复用缓存，网络失败回落本地缓存。
- **状态存放位置**：状态与日志默认在 `<dshHome>/workbuddy-experts/`（`<dshHome>` 为 `$DSH_HOME`，否则 `~/.dsh`）；市场缓存与安装包在 `<marketDir>`（默认 `<dshHome>/workbuddy-experts/market`）。默认位置首次启动时若存在旧 `~/.dsh-workbuddy-experts.json`，会一次性复制迁移到新位置（原文件保留）。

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
    marketUrl: 'https://acc-1258344699.cos.accelerate.myqcloud.com/workbuddy/expert-marketplace/expert_center.json'
    marketDir: '<dshHome>/workbuddy-experts/market'
```

| 键 | 默认值 | 含义 |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | 本地专家/团队包目录：只扫描下一层子目录，按 `.codebuddy-plugin/plugin.json` 的 `expertType` 区分 `agent`/`team`；不存在或为空时 catalog 仅含市场已安装项；市场安装不会写入此目录 |
| `stateFile` | `<dshHome>/workbuddy-experts/state.json` | 按会话保存选择状态；显式绝对路径或 `~/...` 覆盖默认 |
| `logFile` | `<dshHome>/workbuddy-experts/workbuddy-experts.log` | 插件诊断日志（追加写：catalog 数量、选择/人设、技能刷新、`agent/created` 重放、市场安装/卸载） |
| `maxPersonaBytes` | `65536` | 人设超过该大小会带标记截断；团队只截主理人人设，桥接段始终完整 |
| `personaOrder` | `0` | 全局 `expert:persona` 段 order |
| `marketUrl` | WorkBuddy 公开 `expert_center.json` 地址 | 市场目录 JSON 地址（`plugins/...`、`avatars/...` 按同前缀解析，可指向自建镜像） |
| `marketDir` | `<dshHome>/workbuddy-experts/market` | 市场缓存（`cache/catalog.json`、`cache/meta.json`）与安装目录（`installed/<plugin>/`、`installed.json`）；留空即默认 |

`<dshHome>` 解析规则与 DSH 0.4.1 的 `dsh-home-paths` 一致：`DSH_HOME` 环境变量非空时取它（支持 `~` 展开），否则回退 `~/.dsh`；启动时确保 `<dshHome>/workbuddy-experts/` 目录存在。

## 兼容版本

| 插件版本 | 适配的 dsh | 运行要求 |
|---|---|---|
| `0.4.0`（当前） | `^0.4.1-alpha.1` | Node `^24.22.3 \|\| >=26.13.1` |

要求声明在 `package.json` 的 `engines.dsh` / `engines.node`，dsh 0.4.1 的插件兼容性预检据此判断。历史版本（0.1.0–0.3.3）的兼容关系与更新要点见 [`CHANGELOG.md`](CHANGELOG.md)。

## 开发

需要 Node `^24.22.3 || >=26.13.1` 与 pnpm；`devDependencies` 已固定 `@deepseek-ai/*@0.4.1-alpha.1` 类型，无需 DSH 源码检出。

```sh
pnpm install
pnpm typecheck   # host（src）+ client（src/client）两套 tsc
pnpm build       # tsc host → tsc client → tsdown（lib/client.js）
pnpm verify      # 离线冒烟测试（纯逻辑，无需 dsh 运行时）
```

```
src/
├── index.ts          host 入口：配置/接线（目录、持久化、人设、技能、市场路由、选择恢复）
├── catalog.ts        扫描 root 下的专家/团队包、规范化人设、生成团队桥接段
├── market.ts         市场目录下载/ETag 缓存、映射、安装/卸载、路径安全
├── persona.ts        按 agent 的 systemPrompt.section 注入
├── expert-provider.ts  按会话门控的技能 provider
├── state.ts          按会话选择持久化（`team:<id>` 编码，兼容旧专家 id）
└── client/           输入框选择器 + 专家市场页面（ExpertSelect、MarketPage、service、index）
scripts/verify.mjs    离线冒烟测试
locale/、icon.svg     DSH 插件面板元数据与图标
docs/                架构、面板概述、验证记录与排障笔记
```

更多文档：

- [`docs/architecture.md`](docs/architecture.md) — 架构与关键机制
- [`docs/DETAIL.zh.md`](docs/DETAIL.zh.md) / [`docs/DETAIL.md`](docs/DETAIL.md) — 插件面板「概述」文档（中/英）
- [`docs/VERIFICATION.md`](docs/VERIFICATION.md) — 验证清单与实测记录
- [`CHANGELOG.md`](CHANGELOG.md) — 版本历史与更新要点
- [`docs/debug-persona-skills.md`](docs/debug-persona-skills.md)、[`docs/layout-debug.md`](docs/layout-debug.md) — 人设/技能与 UI 布局排障记录

## 已知限制

- 仅支持独立专家（`agent`）与专家团（`team`）；连接器（connectors）及其他类型忽略。
- 团队成员人设按包内绝对路径引用、不复制；团队包移动/删除后路径失效（桥接段会提示「人设文件缺失，按职责执行」）。子代理仅映射直接父会话，更深层嵌套与 side/rewind 会话不回溯。
- 市场安装只下载清单声明的各技能目录下的 `SKILL.md` 单文件（CDN 不支持目录枚举，附属脚本/资源跳过并在 `warnings` 标注）；必填人设 404/网络失败使整个安装原子失败并返回明确错误；`plugin.json` 缺失或无效时按目录条目合成。
- 市场列表/详情头像使用 CDN 绝对 URL，离线可能不显示（有首字兜底）；`/market/catalog` 与 `/market/detail` 优先读磁盘缓存，更新需刷新目录。
- 输入框插槽为 `conversation.input.right`，不同 profile 的输入座位布局可能需自行调整；HTTP 路由要求已登录的 Web 页面 Cookie，不暴露匿名访问。
- 未做真实浏览器内点击下拉/市场页面的自动化验证（仅验证 bundle 注入、页面源码与全部 HTTP 路由），也未跑真实模型调用验证主理人按桥接段调度 subagent 的行为。

验证摘要：`pnpm typecheck`、`pnpm build`、`pnpm verify`（16 项离线冒烟）通过，并在 dsh 0.4.1-alpha.1 web 实测了选择/持久化、专家市场安装卸载/刷新与 `<dshHome>` 路径迁移，详见 [`docs/VERIFICATION.md`](docs/VERIFICATION.md)。
