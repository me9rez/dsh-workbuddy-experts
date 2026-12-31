# Changelog

按版本倒序记录兼容关系与更新要点。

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
