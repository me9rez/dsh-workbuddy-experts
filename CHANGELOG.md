# Changelog

按版本倒序记录兼容关系与更新要点。

## 0.5.2 — 清空/切换专家后的明确人设撤销通知

- 修复先选专家、再切专家团、最后切回「无（不使用专家）」后模型仍沿用最初专家人设的问题：DSH 会保留历史 system/message 原文，默认通知 `The earlier instructions from expert:persona no longer apply.` 不足以让模型意识到初始系统消息里的大段人设也已被撤销。
- `expert:persona` 全局 section 注册改用自定义 `replacement` 通知（中英双语）：明确说明所有先前的 `expert:persona` 专家/专家团人设与团队桥接内容——包括初始系统提示中的那一段，而非仅最近一段——均被取代或撤销；同时提供 `retirement` 通知用于插件卸载/HMR 场景。
- 清空选择时不再只返回空字符串：section 文本改为明确的撤销指令（`EXPERT_PERSONA_REVOKED_TEXT`），指明此前注入的所有专家/专家团人设与团队桥接内容（含初始系统提示中的那一段）均已撤销，并要求按 DeepSeek Harness 默认助手身份回答；`maxPersonaBytes` 只截专家/主理人人设正文，不截通知或撤销文本。
- 兼容 DSH admission 的全部动态转换：空文本→非空（首次选择不带替换通知）、非空→非空（切换专家/团队带自定义替换通知）、非空→撤销文本（清空带自定义通知与撤销指令）；切换/清空下一步生效、团队桥接、技能隔离、按会话持久化均保持不变。
- `scripts/verify.mjs` 新增 1 组离线回归用例（共 20 项），按 DSH `assembleSystemAdmission` 语义断言三态通知/文本、未变时不重复发送与 retirement 通知。

## 0.5.1 — 技能与成员人设预览

- 新增只读技能预览路由：`GET /market/skill?plugin=&skill=` 返回技能 id/name、description、所属专家 plugin、SKILL.md 正文 `content` 与附件列表（技能目录内除 SKILL.md 外的相对路径与大小，按路径排序，最多 100 个，超出标记 `attachmentsTruncated`）；`GET /market/skill-file?plugin=&skill=&path=` 预览技能内单个文本文件（仅允许技能目录内相对路径、文本后缀白名单、256KB 上限、二进制拒绝）。
- 新增只读成员人设路由：`GET /market/member?plugin=&member=` 返回团队成员人设 Markdown 原文 `{ id, name, profession, role, content, path }`（`path` 为相对本地 `root` 的路径）；单专家可省略 `member` 预览其主理人人设。插件/成员标识只接受安全字符，人设路径经 realpath 校验必须位于包目录与本地 `root` 内（拒绝 `..`、绝对路径与符号链接逃逸），人设文件上限 512KB。
- 本地专家页面：技能卡片与团队成员卡片改为可点击按钮（hover 态、右侧「预览 →」提示、键盘可访问），点击打开不透明固定定位弹窗（portal 到 body，z-index 1300，高于现有浮层）；顶部展示技能名/成员名、描述、所属专家、角色/Plugin/来源路径等元信息；正文以轻量安全 Markdown 渲染（标题、列表、引用、代码块预格式化、行内代码/加粗，无第三方依赖）；技能附件列表可点击进入二级文件视图并返回；支持关闭按钮、遮罩点击与 `Escape` 关闭、打开时锁定背景滚动，加载中/失败/空状态均有中文提示。单专家详情新增「专家人设」预览入口。
- 页面轻量观感优化：筛选栏卡片化、列表卡片 hover/focus 态、详情分区分隔与间距层次、技能/成员/附件卡片视觉统一。
- `scripts/verify.mjs` 新增 3 组离线用例（共 19 项）：技能读取（内容/附件排序与上限/frontmatter 别名/团队技能/未知与非法标识）、技能文件预览（文本内容/路径穿越/反斜杠/绝对路径/二进制后缀与内容/超限/缺失/符号链接）、成员人设读取（团队主理人与成员/单专家主理人/安全路径/未知成员/越界路径/超限/符号链接）。
- 仍为纯本地只读：不新增任何联网、下载、安装或刷新能力。

## 0.5.0 — 只读本地 WorkBuddy 专家库

- 专家市场不再联网下载/安装/卸载/刷新：移除远程目录下载、ETag 缓存与安装逻辑；不再请求 WorkBuddy CDN / Flowy / ModelScope / 任何远程地址，不再创建或读写 `<marketDir>` 下的缓存与 `installed/`。
- 移除配置项 `marketUrl`、`marketDir`（`cordis.patch.yml`、Config schema、类型、文档同步）；保留 `root`、`stateFile`、`logFile`、`maxPersonaBytes`、`personaOrder`。
- 专家市场页面改为只读「本地专家」库：展示本地 `root` 下已下载的单专家与专家团（头像、名称、职业、标签、简介、类型、成员数/技能数），支持搜索与按类型（全部/专家/专家团）筛选，右侧详情展示成员列表与技能列表；不显示安装/卸载/刷新按钮，空状态提示先在 WorkBuddy 中下载/安装。
- HTTP 路由改为只读本地接口：`/market/catalog`、`/market/detail`、`/market/avatar` 仅从本地 `root` 扫描结果投影；移除 `/market/install`、`/market/uninstall`、`/market/refresh`。
- catalog 只扫描本地 `root`，不再加载 `<marketDir>/installed`；专家包也自动复用默认 `skills/` 目录，投影返回本地标签/分类/成员头像与技能列表。
- 输入框「专家」选择器、人设注入、团队桥接、技能隔离与选择持久化保持不变。
- `scripts/verify.mjs` 去掉市场下载/缓存/安装测试，改为本地只读投影、筛选、技能扫描与模块无远程导出检查。

## 0.4.0 — 适配 dsh `^0.4.1-alpha.1`

- 新增「专家市场」：侧边栏入口 + 中文市场页面（搜索、类型/分类筛选、详情、团队成员、安装/卸载/刷新）。
- 新增 `/market/*` HTTP 路由：`catalog`、`detail`、`install`、`uninstall`、`refresh`；公开目录 `expert_center.json` 带 ETag 缓存、16MB 上限与断网回落。
- 在线安装专家/专家团到 `<dshHome>/workbuddy-experts/market/installed/`，安装后进入 `/catalog`、选择器、人设注入与技能隔离；卸载只移除市场安装包与记录。
- 沿用 0.3.3 的 state/log 默认位置（`<dshHome>/workbuddy-experts/`）。

## 0.3.3 — 适配 dsh `^0.4.1-alpha.1`

- `stateFile` / `logFile` 默认移到 DSH home 下的 `workbuddy-experts/` 目录（`<dshHome>` 为 `$DSH_HOME`，否则 `~/.dsh`）；启动时创建目录。
- 旧的 `~/.dsh-workbuddy-experts.json` 在默认位置首次启动时一次性复制迁移，保留旧文件；显式路径覆盖仍然生效。

## 0.3.2 — 适配 dsh `^0.4.1-alpha.1`

- 增加 DSH 官方插件面板展示元数据：`locale/{zh,en}.json`、`icon.svg` 与 `docs/DETAIL*.md`。

## 0.3.1 — 适配 dsh `^0.4.1-alpha.1`

- 只从配置的 `root` 目录发现单专家与专家团（按 `expertType` 区分），移除 `teamsRoot` 与 wb-market 缓存兜底。

## 0.3.0 — 适配 dsh `^0.4.1-alpha.1`

- 支持独立专家 + 专家团（team）：团队 catalog、主理人人设 + 桥接段注入、团队技能并集、子代理 scope 映射、选择/持久化兼容（团队存 `team:<id>`）。

## 0.2.0 — 适配 dsh `^0.4.1-alpha.1`

- 适配 cordis 4.3、WebServer 路由、`agent/created` 事件负载、skill provider 契约与 0.4.1 客户端模块表（`client-runtime` 已移除）。

## 0.1.0 — 适配 dsh `0.1.0-rc.8`（不再兼容）

- 首个版本：按会话选择 WorkBuddy 独立专家，注入人设并提供技能隔离与选择持久化。
