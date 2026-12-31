# WorkBuddy 专家

在 DeepSeek Harness（dsh）中输入框旁复用本机 WorkBuddy 已下载的专家与专家团，为每个会话选择 **单专家** 或 **专家团**，无需为每个专家维护单独预设。

## 功能

- **单专家（`expertType: "agent"`）**：把 `agents/*.md` 人设以合并模式注入当前会话系统提示（保留 harness 身份和全部 dsh 工具）；技能目录取清单 `skills` 字段与包内默认 `skills/` 目录。
- **专家团（`expertType: "team"`）**：注入主理人人设 + 团队桥接段。桥接段包含成员表（成员 ID、名字、职责、人设文件绝对路径）和调度规则：用 `subagent` 调度成员，prompt 开头先 `read` 成员人设原文，顺序 SOP 传 `run_in_background: false`，追问用 `send_message`，成员产出原文转交。成员人设不塞进主上下文；`maxPersonaBytes` 只截主理人。
- **技能隔离**：技能 provider 按会话返回所选条目的技能；专家团返回主理人、成员与团队包 `skills/` 目录的并集去重；`origin: subagent` 的子代理通过 `parentSession` 映射到直接父会话的选择。
- **持久化**：选择按会话 id 存入 `stateFile`（默认 `<dshHome>/workbuddy-experts/state.json`），刷新和重启后自动恢复；团队存为 `team:<id>`，独立专家存裸 id，兼容旧状态文件。
- **人设撤销与切换通知（0.5.2）**：`expert:persona` section 携带自定义 `replacement`/`retirement` 通知，明确说明所有先前的专家/专家团人设与团队桥接内容（包括初始系统提示中的那一段）均被取代或撤销；清空选择（「无（不使用专家）」）时注入明确的中文撤销指令，而不是只返回空文本，避免模型在清空后继续沿用最初专家人设。`maxPersonaBytes` 只截断专家/主理人人设正文，不截通知与撤销文本。
- **选择器**：输入框右侧下拉按「专家团」（带团队标签）与专家职业分组；支持「无（不使用专家）」、选中/悬停、点击外部或按 `Escape` 关闭。
- **本地专家库（只读，0.5.x）**：侧边栏「本地专家」入口打开只读页面，展示本地 `root` 下 WorkBuddy 已下载的单专家与专家团（头像、名称、职业、标签、简介、类型、成员数/技能数），支持搜索与按类型（全部/专家/专家团）筛选；右侧详情展示团队成员、技能列表与单专家人设入口。点击技能卡片打开技能预览弹窗（SKILL.md 正文、所属专家/Plugin/来源信息、附件列表；点击附件可在弹窗内切换预览文本文件并返回）；点击团队成员卡片或单专家「专家人设」打开人设预览弹窗（Markdown 原文、成员名/职业/角色/来源路径）。弹窗不透明固定定位，支持关闭按钮、点击遮罩与 `Escape` 关闭，加载中/失败/空状态有中文提示。数据仅来自本地 `root` 扫描结果，不联网、不下载、不安装/卸载/刷新，也不读写缓存或安装目录；空状态提示「未发现本地 WorkBuddy 专家，请先在 WorkBuddy 中下载/安装专家」。

## 安装

```sh
dsh plugin --profile <name> add github:me9rez/dsh-workbuddy-experts
# 或本地路径：
dsh plugin --profile <name> add /absolute/path/to/dsh-workbuddy-experts
# 重启 dsh（web 或 headless）后生效
```

要求 dsh `^0.4.1-alpha.1`、Node `^24.22.3 || >=26.13.1`。请先在 WorkBuddy 桌面端下载/安装需要的专家或专家团（完整包解压到 `root` 默认目录）。

## 配置

在 profile 的 `cordis.patch.yml` 或 `--patch` 层按行 id `workbuddy-experts` 覆盖：

```yaml
- id: workbuddy-experts
  config:
    root: '~/.workbuddy/plugins/marketplaces/experts/plugins'
    stateFile: '<dshHome>/workbuddy-experts/state.json'
    logFile: '<dshHome>/workbuddy-experts/workbuddy-experts.log'
    maxPersonaBytes: 65536
    personaOrder: 0
```

| 键 | 默认值 | 说明 |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | 本地 WorkBuddy 已下载专家目录：下一层子目录为专家/团队包（含 `.codebuddy-plugin/plugin.json`）；按 `expertType` 区分；完整包内的 `skills/`、`agents/` 等随包复用；目录不存在或为空时 catalog 为空 |
| `stateFile` | `<dshHome>/workbuddy-experts/state.json` | 按会话持久化选择（显式绝对/`~` 路径覆盖默认） |
| `logFile` | `<dshHome>/workbuddy-experts/workbuddy-experts.log` | 插件诊断日志（catalog 数量、选择/人设 staging、技能刷新、`agent/created` 重放；显式绝对/`~` 路径覆盖默认） |
| `maxPersonaBytes` | `65536` | 人设截断上限（团队只作用于主理人人设） |
| `personaOrder` | `0` | 全局 `expert:persona` 段顺序 |

`<dshHome>` 解析与 DSH 0.4.1 的 `dsh-home-paths` 一致：`DSH_HOME` 非空时取它，否则回退 `~/.dsh`；启动时确保 `workbuddy-experts/` 目录存在。若使用默认位置且旧的 `~/.dsh-workbuddy-experts.json` 存在、新状态文件尚不存在，启动时会一次性复制到新位置（保留旧文件）并写入迁移日志。

## 使用

点击输入框右侧「专家」按钮打开下拉，选择专家团或某个专家；选择后下一次模型步骤生效，无需重开会话。再次打开可选「无（不使用专家）」清空选择。

在侧边栏打开「本地专家」即可浏览本地 `root` 下已下载的专家与专家团、搜索、按类型筛选、查看团队成员与技能列表；点击技能卡片预览 SKILL.md 与附件文本，点击团队成员或单专家人设卡片预览成员人设 Markdown 原文（`Escape`、点击遮罩或关闭按钮退出，附件视图可返回技能说明）。页面只读，不提供安装/卸载/刷新按钮；在 WorkBuddy 桌面端下载/安装或移除专家后重启 dsh 即可看到变化。本地只读 HTTP 路由位于 `/plugins/dsh-workbuddy-experts`：`GET /market/catalog?q=&kind=&category=`、`GET /market/detail?id=`、`GET /market/avatar?id=&member=`、`GET /market/skill?plugin=&skill=`（SKILL.md 正文与附件列表）、`GET /market/skill-file?plugin=&skill=&path=`（技能内文本附件，≤256KB）、`GET /market/member?plugin=&member=`（成员人设原文；单专家省略 `member`），均只读取本地 `root` 扫描结果与包内文件，不联网，并做路径穿越/符号链接逃逸校验。

## 已知限制

- 只扫描 `root` 一个来源，不联网、不下载、不安装，也不读写任何缓存或安装目录；连接器包忽略。
- 团队包缺少主理人人设 md 时使用基于团队元数据的兜底文本；成员人设以包内绝对路径引用，不复制到插件目录，团队包被移动/删除后路径失效。
- 子代理仅映射直接父会话（`origin === 'subagent'`），更深层嵌套及 side/rewind 会话不向上回溯。
- HTTP 路由要求已登录的 Web 页面 Cookie，不提供匿名访问。
- 本地专家库只展示已扫描到的本地包；新下载的包需重启 dsh 后出现。头像由本地只读路由从包内读取，缺失时回退首字。真实浏览器内点击侧栏/页面及预览弹窗的交互未自动化验证（已验证 bundle 注入与全部 HTTP 路由）。
- 预览限制：SKILL.md 上限 1MB；技能附件列表最多 100 个（按路径排序，超出标记截断）；附件文本预览仅支持常见文本后缀且上限 256KB，二进制/超限返回明确错误；人设预览上限 512KB；符号链接不列入附件并拒绝逃逸路径；Markdown 渲染为内置轻量实现（标题/列表/引用/代码块/行内代码与加粗），不渲染图片、HTML 或链接。
