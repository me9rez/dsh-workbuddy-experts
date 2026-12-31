# 验证记录

按功能/版本整理的验证清单。实测均在隔离的临时 `DSH_HOME` 与临时端口上进行，测后清理，不触碰日常用户目录。

## 自动化检查（当前 0.5.0）

- `pnpm typecheck`、`pnpm build`、`pnpm verify` 通过（tsc host + tsc client + tsdown client bundle）；`lib/client.js` 为 `window.__ModuleLoader__.load(...)` 形态，仅外部依赖 `react` / `react-dom` / `react/jsx-runtime`（由 0.4.1 的 `@deepseek-ai/dsh-client-ui-react` 模块表提供）。
- `scripts/verify.mjs` 离线冒烟测试共 16 项（纯逻辑，无需 dsh 运行时、网络或构建）：
  - **catalog**：`root` 下独立专家与团队包扫描（`teamInfo`/`members`/`agents`）、损坏包/空团队跳过、`root` 不存在或为空返回空 catalog、`agents/*.md` 人设读取、frontmatter 剥离、`${CODEBUDDY_PLUGIN_ROOT}` 展开与未知变量标记、`{{...}}` 中和。
  - **团队**：缺失主理人 md 的兜底文本与技能目录去重；桥接文本包含成员表与 `subagent`/`read`/`run_in_background: false`/`send_message` 规则；成员文本中和；`maxPersonaBytes` 仅截主理人。
  - **状态与路径**：选择跨实例持久化；`team:<id>` 编码与旧状态文件向后兼容；`DSH_HOME` 下的默认状态/日志路径及 `~/`、绝对路径覆盖；旧 `~/.dsh-workbuddy-experts.json` 一次性复制迁移（保留旧文件）。
  - **技能与子代理**：子代理 scope 经 `parentSession` 映射到直接父会话；团队技能并集去重。
  - **本地专家库（只读投影）**：本地 `root` 扫描结果投影为单专家/专家团元数据（标签、分类、成员数/主理人、技能数量与列表、成员头像 URL）；`toListItem` 省略详情字段；头像路径限制在 package root 内；按搜索词/类型/分类筛选；`listSkills` 支持直接技能目录、`skills/` 容器、缺失目录与按名称去重；模块无远程下载/安装/缓存导出。

## 功能验证记录

### 0.5.0 — 只读本地专家库（dsh 0.4.1-alpha.1 web 实测）

环境：临时 `DSH_HOME`、空闲端口 `60697`、临时 fixture `root`（含单专家 `local-expert` 与专家团 `local-team`，带标签、分类、头像、成员与技能），不触碰 `C:\dsh\home`、运行中的 dsh 与用户 `~/.workbuddy` 文件。

- `dsh plugin --profile web add <本地仓库>` 初始化临时 profile 成功；`dsh web --no-open --port 60697 --host 127.0.0.1 --patch <root 覆盖>` 启动无报错，日志出现 `catalog: 1 expert(s), 1 team(s)`；`<DSH_HOME>/workbuddy-experts/` 下只生成 `state.json` 与 `workbuddy-experts.log`，未创建市场缓存或 `installed/` 目录。
- 页面 bundle 注入：`__DSH_BOOT__` 含 `@me9rez/dsh-workbuddy-experts/client.js`；经 `/plugins/??@me9rez/dsh-workbuddy-experts/client.js&rev=...` 返回 200，内容包含「本地专家」、空状态文案「未发现本地 WorkBuddy 专家，请先在 WorkBuddy 中下载/安装专家」、`sidebar.panellist`、`workbuddy-expert-market`、`conversation.input.right`；不包含 `market/install`、`market/uninstall`、`market/refresh`、`expert_center.json`、`myqcloud`、`modelscope`、`flowy`。
- `GET /plugins/dsh-workbuddy-experts/market/catalog` 返回本地 `local-team`（`kind=team`、`memberCount=1`、`leadName=团长`、`skillCount=2`、`tags`/`categoryName`/本地头像 URL）与 `local-expert`（`kind=agent`、`skillCount=1`、`tags`/`categoryName`）；`q=本地&kind=team` 与 `kind=agent` 过滤生效；`GET /market/detail?id=local-team` 返回 2 名成员（含主理人/成员头像 URL）与 `container-skill`、`declared-skill` 技能列表，不含人设正文；`GET /market/avatar?id=local-expert` 返回 200 `image/png`（包内头像）；`GET /market/install`、`/market/uninstall`、`/market/refresh` 均返回 404（POST 由服务器回退返回 405），路由已移除。
- `POST /select` 选择 `{kind:'team', id:'local-team'}` 与 `{kind:'expert', id:'local-expert'}` 均 `ok=true, applied=true`；`/current` 返回对应 kind/id；未知团队返回 400 `unknown team "nope"`；`state.json` 写入 `team:local-team` 与裸 `local-expert`。
- 重启同一临时 `DSH_HOME` 后 `/current` 保持原选择，日志显示 `startup restore: 2 session(s) restored`，启动无报错。
- 只读扫描真实本机 WorkBuddy 包（不修改文件）：3 个包投影正常——`chatlaw-team`（6 成员、3 标签、0 技能）、`product-pm-expert`（单专家、自动发现 `skills/product-pm`）、`talking-head-video`（5 成员、`oral-video-production` 技能）。

### 0.3.x — 独立专家与专家团（dsh 0.4.1-alpha.1 web 实测）

- `dsh plugin --profile <name> add <本地仓库>` 安装成功；启动无报错，日志出现 `catalog: 1 expert(s), 1 team(s)`（基于本地 WorkBuddy 包，只读扫描）。
- `/catalog` 返回单专家与团队（含 `leadName`/`memberCount`）；`{kind:'team', id:'...'}` 与旧 `{expertId:'...'}` 两种选择形式均成功，`stateFile` 分别写入 `team:<id>` 与裸 id。
- 重启后 `/current` 仍返回对应 kind/id，日志显示 `startup restore: 2 session(s) restored`；`{expertId: null}` 清空生效；未知团队返回 `unknown team` 错误。
- 团队包解析：成员人设路径真实存在，桥接段包含成员绝对人设路径与调度规则。
- 团队技能并集 + 子代理映射探针（fixture 团队包 + 构建产物 `lib/expert-provider.js`）：父会话看到主理人/成员/团队技能并集去重后的技能，子代理（`origin: subagent`）通过 `parentSession` 得到同样技能，其他会话为空，`get` 可读取技能正文。
- 客户端 bundle 在 `__DSH_BOOT__` 中且经 `/plugins/??.../client.js` 返回 200（含「专家团」/`conversation.input.right`/`kindTag`）。

### 0.3.3 — state/log 路径迁移（dsh 0.4.1-alpha.1 web 实测）

- 启动时自动创建 `<DSH_HOME>/workbuddy-experts/`，默认 `state.json` 与 `workbuddy-experts.log` 写入该目录。
- 旧 `~/.dsh-workbuddy-experts.json` 一次性复制迁移并保留旧文件，日志记录 `state: migrated legacy ...`；`/select` 写入后重启选择仍可读取且不重复迁移。
- 显式配置绝对 `stateFile` 与 `~/...` `logFile` 生效，默认状态文件不变。

### 0.1.0–0.2.0 — 基础能力与 0.4.1 适配

- 历史版本通过 `pnpm typecheck` / `pnpm build` / `pnpm verify` 与其版本的离线测试；0.2.0 起适配 cordis 4.3、WebServer 路由、`agent/created` 事件负载、skill provider 契约与 0.4.1 客户端模块表（`client-runtime` 已移除）。

## 未覆盖项

- 未在真实浏览器内点击验证下拉渲染/切换与本地专家页面的交互（仅验证 bundle 注入、页面源码与全部 HTTP 路由）。
- 未跑真实模型调用验证主理人按桥接段调度 subagent 的行为。
- 历史版本（< 0.5.0）的实测记录已随版本更迭归档，不再复测旧版本。
