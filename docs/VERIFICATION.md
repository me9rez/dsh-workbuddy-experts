# 验证记录

按功能/版本整理的验证清单。实测均在隔离的临时 `DSH_HOME` 与临时端口上进行，测后清理，不触碰日常用户目录。

## 自动化检查（当前 0.4.0）

- `pnpm typecheck`、`pnpm build`、`pnpm verify` 通过（tsc host + tsc client + tsdown client bundle）；`lib/client.js` 为 `window.__ModuleLoader__.load(...)` 形态，仅外部依赖 `react` / `react-dom` / `react/jsx-runtime`（由 0.4.1 的 `@deepseek-ai/dsh-client-ui-react` 模块表提供）。
- `scripts/verify.mjs` 离线冒烟测试共 16 项（纯逻辑，无需 dsh 运行时、网络或构建）：
  - **catalog**：`root` 下独立专家与团队包扫描（`teamInfo`/`members`/`agents`）、损坏包/空团队跳过、`root` 不存在或为空返回空 catalog、`agents/*.md` 人设读取、frontmatter 剥离、`${CODEBUDDY_PLUGIN_ROOT}` 展开与未知变量标记、`{{...}}` 中和。
  - **团队**：缺失主理人 md 的兜底文本与技能目录去重；桥接文本包含成员表与 `subagent`/`read`/`run_in_background: false`/`send_message` 规则；成员文本中和；`maxPersonaBytes` 仅截主理人。
  - **状态与路径**：选择跨实例持久化；`team:<id>` 编码与旧状态文件向后兼容；`DSH_HOME` 下的默认状态/日志/市场路径及 `~/`、绝对路径覆盖；旧 `~/.dsh-workbuddy-experts.json` 一次性复制迁移（保留旧文件）。
  - **技能与子代理**：子代理 scope 经 `parentSession` 映射到直接父会话；团队技能并集去重。
  - **专家市场**：目录映射（字段/成员/头像 URL/分类/prompt 回退与筛选）；`defaultMarketDir`（`DSH_HOME` 优先）；ETag 缓存（200→304→断网回落磁盘、16MB 上限、无缓存时 404/网络错误）；安装/卸载（合成 `plugin.json`、团队技能 `SKILL.md` 与缺失告警、人设 404 原子失败、路径穿越/非法插件名拒绝、安装结果可被 `loadCatalog` 解析）。

## 功能验证记录

### 0.4.0 — 专家市场（dsh 0.4.1-alpha.1 web 实测）

- 真实公开目录 `GET /market/catalog` 返回 429 条（376 专家 + 53 专家团）、15 个分类，`source=network`；`q`/`category`/`kind` 过滤生效；`/market/detail?id=CloudOpsTeam` 返回 4 名成员且不含人设正文。
- `POST /market/install` 真实安装 `CloudOpsTeam`（4 份人设 + 3 个 `SKILL.md`）与 `ContentCreator`（1 份人设 + 5 个 `SKILL.md` + 本地头像）到 `<DSH_HOME>/workbuddy-experts/market/installed/`；安装后 `/catalog` 立即出现 `cloud-ops-team`（`leadName=首席技术支持官`，`memberCount=3`）与 `content-creator`。
- `POST /select` 选中 `cloud-ops-team` 成功；重启后 `/catalog` 仍含两者、日志 `startup restore: 1 session(s) restored`、`/current` 保持 `team:cloud-ops-team`。
- `POST /market/uninstall` 移除 `ContentCreator` 后 `/catalog` 立即只剩 `cloud-ops-team`；未知 id 安装/卸载分别返回 404 与清晰错误；`POST /market/refresh` ETag 命中返回 `source=not-modified`。
- 客户端 bundle 出现在 `__DSH_BOOT__`（inject 含 `ui-sidebar` / `ui-layout`），经 `/plugins/??@me9rez/dsh-workbuddy-experts/client.js` 返回 200，内容包含「专家市场」、`sidebar.panellist`、`workbuddy-expert-market`、`conversation.input.right`。

### 0.3.3 — state/log 路径迁移（dsh 0.4.1-alpha.1 web 实测）

- 启动时自动创建 `<DSH_HOME>/workbuddy-experts/`，默认 `state.json` 与 `workbuddy-experts.log` 写入该目录。
- 旧 `~/.dsh-workbuddy-experts.json` 一次性复制迁移并保留旧文件，日志记录 `state: migrated legacy ...`；`/select` 写入后重启选择仍可读取且不重复迁移。
- 显式配置绝对 `stateFile` 与 `~/...` `logFile` 生效，默认状态文件不变。

### 0.3.x — 独立专家与专家团（dsh 0.4.1-alpha.1 web 实测）

- `dsh plugin --profile <name> add <本地仓库>` 安装成功；启动无报错，日志出现 `catalog: 1 expert(s), 1 team(s)`（基于真实 WorkBuddy 市场数据，只读扫描）。
- `/catalog` 返回单专家与团队（含 `leadName`/`memberCount`）；`{kind:'team', id:'...'}` 与旧 `{expertId:'...'}` 两种选择形式均成功，`stateFile` 分别写入 `team:<id>` 与裸 id。
- 重启后 `/current` 仍返回对应 kind/id，日志显示 `startup restore: 2 session(s) restored`；`{expertId: null}` 清空生效；未知团队返回 `unknown team` 错误。
- 真实 WorkBuddy 市场数据扫描：团队包（6 成员含主理人）解析正确，人设路径真实存在，主理人人设约 7.2KB，桥接段包含成员绝对人设路径与调度规则；不再包含旧 wb-market 缓存中的团队。
- 团队技能并集 + 子代理映射探针（fixture 团队包 + 构建产物 `lib/expert-provider.js`）：父会话看到主理人/成员/团队技能并集去重后的技能，子代理（`origin: subagent`）通过 `parentSession` 得到同样技能，其他会话为空，`get` 可读取技能正文。
- 客户端 bundle 在 `__DSH_BOOT__` 中且经 `/plugins/??.../client.js` 返回 200（含「专家团」/`conversation.input.right`/`kindTag`）。

### 0.1.0–0.2.0 — 基础能力与 0.4.1 适配

- 历史版本通过 `pnpm typecheck` / `pnpm build` / `pnpm verify` 与其版本的离线测试；0.2.0 起适配 cordis 4.3、WebServer 路由、`agent/created` 事件负载、skill provider 契约与 0.4.1 客户端模块表（`client-runtime` 已移除）。

## 未覆盖项

- 未在真实浏览器内点击验证下拉渲染/切换与专家市场页面的交互（仅验证 bundle 注入、页面源码与全部 HTTP 路由）。
- 未跑真实模型调用验证主理人按桥接段调度 subagent 的行为。
- 历史版本（< 0.4.0）的实测记录已随版本更迭归档，不再复测旧版本。
