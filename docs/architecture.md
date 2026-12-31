# dsh-workbuddy-experts 架构

> 复用本机 WorkBuddy 已下载的专家（`expertType: "agent"` 独立专家与 `"team"` 专家团），在 dsh Web 每个会话输入框旁提供「专家选择器」，并在侧边栏提供只读的「本地专家」页面（仅展示本地 `root` 下的专家库，不联网/不安装）。
> 选中条目 → 人设进入该会话 system prompt、技能进入该会话技能目录；两者跟随切换动态更新，选择跨刷新/重开持久化。连接器（connectors）不处理。

---

## 1. 总览（host / client 两端）

```
┌─ 浏览器 ────────────────────────────────────────────────┐
│ 客户端插件 @me9rez/dsh-workbuddy-experts                 │
│   ExpertSelect → 注入 slot: conversation.input.right     │
│   (portal + fixed 下拉, 分组/描述换行/打勾, 外点关闭护盾)    │
│   MarketPage   → main keyed 槽 workbuddy-expert-market    │
│                  + sidebar.panellist「本地专家」入口        │
│   数据通道: fetch /plugins/dsh-workbuddy-experts/{catalog, │
│             current,select,market/{catalog,detail,avatar,  │
│             skill,skill-file,member}}                       │
└──────────────┬──────────────────────────────────────────┘
               │ HTTP
┌─ 主机 ────────┼──────────────────────────────────────────┐
│ 宿主插件 @me9rez/dsh-workbuddy-experts                    │
│   inject: ['agents','systemPrompt','skills',...]         │
│   ├─ 目录扫描   loadCatalog(root)（仅本地 WorkBuddy 完整包） │
│   ├─ 持久化     SelectionStore(<dshHome>/workbuddy-experts/state.json)
│   ├─ 人设      全局 systemPrompt.section('expert:persona',
│   │              text 为函数: 每步按 context.agent.id 读内存表)
│   ├─ 技能       全局 scope 门控 SkillProvider:
│   │              list(options.scope)→sessionId→所选条目→其 skills
│   ├─ 本地专家库 本地 root 扫描结果 → 只读投影（元数据/成员/技能/头像）
│   ├─ HTTP       catalog / current / select / market/{catalog,detail,avatar,skill,skill-file,member}
│   └─ 日志        <dshHome>/workbuddy-experts/workbuddy-experts.log
└──────────────────────────────────────────────────────────┘
```

**核心循环**：用户点选专家/团队 → 客户端 POST `select {sessionId, kind, id}` → 主机
`select()` 持久化 + 更新内存人设表 + `providerControl.invalidate()` 刷技能缓存 →
下一模型步系统提示词/技能目录即反映（dsh 每步重组装）。本地专家库页面只读，不修改任何状态或文件。

---

## 2. 关键机制（每条都踩过坑，见 docs/debug-persona-skills.md）

### 2.1 人设：全局一段 + 函数式 text（不是 per-agent section）

- dsh 每模型步调用 `systemPrompt.assemble(context)`；段 `text` 可以是**函数**，
  以该步的组装上下文求值（`dsh-system-prompt` 源码：`typeof text === 'function' ? text(context) : text`）。
- 因此**注册一个全局段 `expert:persona`**（order 0），`text = ctx => 内存表[ctx.agent.id] ?? ''`。
  每步重新求值 → 切换专家下一步即生效，无需每次重注册；空则渲染时丢弃（未选专家不影响默认人格）。
- **为什么不用 per-agent `agent.ctx.systemPrompt.section`**：最初用这个，实测"切换后要重进会话才生效"（以及
  `deployment:persona` 全局槽已被 dsh 配置人格占用、同名段不能全局重复注册）。全局函数式最稳。
- 独立专家注入其 `agents/*.md` 人设；专家团注入主理人人设（`maxPersonaBytes` 只截它）+ 团队桥接段
  （成员表、人设文件绝对路径、`subagent`/`read`/`run_in_background: false`/`send_message` 调度规则），
  两段都做 `{{...}}` 中和；成员人设留在包内不复制。
- 0.5.2 起 `expert:persona` 注册带自定义 `replacement`/`retirement` 通知（中英双语），明确说明所有先前的
  专家/专家团人设与团队桥接内容（包括初始系统提示中的那一段）均被取代或撤销；清空选择时内存表写入明确的
  中文撤销指令（不再返回空字符串），`maxPersonaBytes` 不截通知与撤销文本，避免模型把初始人设当基础身份。

### 2.2 技能：全局层 + `options.scope` 门控（不是 per-agent provider）

- `agent.ctx.skills` 会抛 `cannot get property "skills" without inject`（agent 作用域 ctx 未注入 `skills`）。
- 于是**在宿主根 ctx（`inject:['skills']`）注册一个全局 provider**（`createExpertSkillProvider`），全局限所有人，
  但 `list(options)` 里按 **`options.scope`（即请求技能的 agent，`id`＝sessionId）** → `SelectionStore` → 该会话所选条目 →
  **只返回该条目的 `skills/`**；未选/无技能会话返回空。天然按会话隔离。团队返回主理人、成员与团队包 `skills/` 的并集去重。
- 0.4.1 子代理（`origin === 'subagent'`）经 `session.header.parentSession` 映射到直接父会话的选择；不向上回溯。
- 候选/定义的 `provider` 字段必须改写成外层名 `'experts'`（内层 `FileSystemSkillProvider` 自带 `experts:<id>`，会被
  `validateCandidate(candidate, provider.name)` 拒绝）。技能变更用 `providerControl.invalidate()` 刷缓存。

### 2.3 会话 id 即映射键

客户端 slot 注入的 `sessionId`、`agent.id`、`agent.session.id`、`SelectionStore` 的键是同一个值，
因此人设函数与技能门控都能精确落到对应会话。

### 2.4 本地专家库与预览（0.5.x）

- 只扫描配置的本地 `root`（WorkBuddy 已下载并解压的专家/团队完整包），不读写任何缓存或安装目录，
  不联网、不下载、不缓存、不安装/卸载。
- `src/market.ts` 是纯只读投影：把 `loadCatalog(root)` 的 `ExpertEntry`/`TeamEntry` 映射为页面元数据
  （`id`/`kind`/`name`/`profession`/`description`/`tags`/`categoryId`/`avatar`/`memberCount`/`leadName`/`skillCount` 等），
  detail 额外返回团队成员与技能列表（读取条目 `skillDirs` 下 `SKILL.md` 的 `name`/`description`，支持直接技能目录与
  `skills/` 容器，按名称去重）。
- HTTP 路由只读：`GET /market/catalog`（支持 `q`/`kind`/`category` 过滤）、`GET /market/detail?id=`、
  `GET /market/avatar?id=&member=`（只读取扫描到的包内头像，路径限制在 package root 内）；不含任何安装、
  卸载、刷新或联网路由。
- 预览读取（0.5.1，纯逻辑 `readMarketSkill` / `readMarketSkillFile` / `readMarketMember`，可离线测试）：
  - `GET /market/skill?plugin=&skill=`：按与 `listSkills` 一致的直接技能目录/容器子目录扫描定位技能（支持目录名或
    frontmatter `name`），返回技能 `id`/`name`/`description`、所属 `plugin`、SKILL.md `content` 与附件列表
    （相对路径、大小，按路径排序，最多 100 个，超出标记 `attachmentsTruncated`，跳过隐藏项与符号链接）。
  - `GET /market/skill-file?plugin=&skill=&path=`：仅允许技能目录内相对路径与文本后缀白名单，上限 256KB，
    拒绝 `..`、绝对路径、反斜杠、NUL 字节与二进制内容。
  - `GET /market/member?plugin=&member=`：返回团队成员人设 Markdown 原文
    `{ id, name, profession, role, content, path }`（`path` 相对本地 `root`）；单专家省略 `member` 返回主理人人设。
    人设上限 512KB。
  - 安全校验：插件/技能/成员标识只接受安全单段字符；候选目录、技能文件与人设文件都经 `realpath` 校验必须位于
    技能容器/包目录/本地 `root` 内，拒绝 `..`、绝对路径与符号链接逃逸；错误映射为 400/404/413 并带中文错误信息。
- 客户端「本地专家」页面展示本地专家/专家团，支持搜索与类型（全部/专家/专家团）筛选，详情展示团队成员、技能列表与
  单专家人设入口；技能卡片/成员卡片可点击打开复用的 portal 弹窗（不透明表面、z-index 1300，高于页面浮层）：
  轻量安全 Markdown 渲染、技能附件二级文件视图与返回、关闭按钮/遮罩/`Escape`、打开时锁定背景滚动、中文加载/失败/
  空状态。不显示安装/卸载/刷新按钮，也不发远程请求。

---

## 3. 模块划分

| 文件 | 职责 |
|---|---|
| `src/index.ts` | 宿主入口：Config/apply；目录扫描、持久化、人设段与撤销通知、技能门控 provider、本地专家库只读路由、HTTP、日志、启动恢复/卸载 |
| `src/catalog.ts` | 纯逻辑：扫描 `root` 下的专家/团队包、解析 `plugin.json`（含标签/分类/成员头像）、归一化人设（frontmatter 剥离、`${CODEBUDDY_PLUGIN_ROOT}` 绝对化、`${VAR}` 标记、`{{...}}` 中和）、生成团队桥接段 |
| `src/market.ts` | 纯逻辑：本地专家库只读投影 + 预览读取（列表/详情/筛选/技能扫描/头像路径安全/技能正文与附件/技能文本文件/成员人设，含路径穿越与符号链接校验），无网络无缓存无安装 |
| `src/persona.ts` | 人设段常量/登记助手（全局函数式段的 text 生成） |
| `src/expert-provider.ts` | scope 门控技能 provider：`createExpertSkillProvider` + `sessionIdOf` + provider 字段改写 |
| `src/state.ts` | 纯逻辑：SelectionStore（持久化）+ resolvePath + appendLogFile + `<dshHome>` 解析与旧状态迁移 |
| `src/client/*` | ExpertSelect（portal 下拉）、MarketPage（本地专家只读页 + 技能/成员预览弹窗）、service（HTTP 客户端）、index.tsx（slot 注入与侧边栏入口） |

---

## 4. 配置（cordis.patch.yml / Config）

| key | 默认 | 说明 |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | 本地 WorkBuddy 已下载专家/团队包目录（只扫描下一层子目录） |
| `stateFile` | `<dshHome>/workbuddy-experts/state.json` | 按会话选择持久化（`<dshHome>` = `$DSH_HOME`，否则 `~/.dsh`） |
| `logFile` | `<dshHome>/workbuddy-experts/workbuddy-experts.log` | 插件诊断日志 |
| `maxPersonaBytes` | `65536` | 人设超长截断（团队只截主理人） |
| `personaOrder` | `0` | `expert:persona` 段 order |

---

## 5. 边界 / 已知取舍

- 仅支持独立专家与专家团；连接器（connectors）忽略。
- **不 `complete` 接管**：人设并入（order 0 非 complete），保留 harness 身份与全部 dsh 工具。
- **人设按会话隔离，技能也按会话隔离**（scope 门控）；子代理仅映射直接父会话。跨会话互不泄漏。
- 技能 provider 内层用 `FileSystemSkillProvider` 做发现；候选/定义 `provider` 字段统一改写为 `'experts'`。
- 客户端下拉为 portal + fixed，规避通栏 dock 拉伸与外点吞点击（详见 docs/layout-debug.md）。
- 本地专家库只读：不联网、不下载、不安装/卸载/刷新，不创建/读写缓存或安装目录；新下载的包需重启 dsh 后出现。完整限制与验证记录见 README 与 docs/VERIFICATION.md。
