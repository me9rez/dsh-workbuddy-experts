# WorkBuddy 专家

在 DeepSeek Harness（dsh）中输入框旁复用 WorkBuddy 专家市场，为每个会话选择 **单专家** 或 **专家团**，无需为每个专家维护单独预设。

## 功能

- **单专家（`expertType: "agent"`）**：把 `agents/*.md` 人设以合并模式注入当前会话系统提示（保留 harness 身份和全部 dsh 工具）；技能目录取清单 `skills` 字段。
- **专家团（`expertType: "team"`）**：注入主理人人设 + 团队桥接段。桥接段包含成员表（成员 ID、名字、职责、人设文件绝对路径）和调度规则：用 `subagent` 调度成员，prompt 开头先 `read` 成员人设原文，顺序 SOP 传 `run_in_background: false`，追问用 `send_message`，成员产出原文转交。成员人设不塞进主上下文；`maxPersonaBytes` 只截主理人。
- **技能隔离**：技能 provider 按会话返回所选条目的技能；专家团返回主理人、成员与团队包 `skills/` 目录的并集去重；`origin: subagent` 的子代理通过 `parentSession` 映射到直接父会话的选择。
- **持久化**：选择按会话 id 存入 `stateFile`（默认 `<dshHome>/workbuddy-experts/state.json`），刷新和重启后自动恢复；团队存为 `team:<id>`，独立专家存裸 id，兼容旧状态文件。
- **选择器**：输入框右侧下拉按「专家团」（带团队标签）与专家职业分组；支持「无（不使用专家）」、选中/悬停、点击外部或按 `Escape` 关闭。

## 安装

```sh
dsh plugin --profile web add github:me9rez/dsh-workbuddy-experts
# 或本地路径：
dsh plugin --profile web add /absolute/path/to/dsh-workbuddy-experts
# 重启 dsh web 后生效
```

要求 dsh `^0.4.1-alpha.1`、Node `^24.22.3 || >=26.13.1`。

## 配置

在 profile 的 `cordis.patch.yml` 或 `--patch` 层按行 id `workbuddy-experts` 覆盖：

```yaml
- id: workbuddy-experts
  config:
    root: 'C:/Users/<user>/.workbuddy/plugins/marketplaces/experts/plugins'
    stateFile: '<dshHome>/workbuddy-experts/state.json'
    logFile: '<dshHome>/workbuddy-experts/workbuddy-experts.log'
    maxPersonaBytes: 65536
    personaOrder: 0
```

| 键 | 默认值 | 说明 |
|---|---|---|
| `root` | `~/.workbuddy/plugins/marketplaces/experts/plugins` | 唯一目录来源：下一层子目录为专家/团队包（含 `.codebuddy-plugin/plugin.json`）；按 `expertType` 区分。目录不存在或为空时 catalog 为空 |
| `stateFile` | `<dshHome>/workbuddy-experts/state.json` | 按会话持久化选择（显式绝对/`~` 路径覆盖默认） |
| `logFile` | `<dshHome>/workbuddy-experts/workbuddy-experts.log` | 插件诊断日志（catalog 数量、选择/人设 staging、技能刷新、`agent/created` 重放；显式绝对/`~` 路径覆盖默认） |
| `maxPersonaBytes` | `65536` | 人设截断上限（团队只作用于主理人人设） |
| `personaOrder` | `0` | 全局 `expert:persona` 段顺序 |

`<dshHome>` 解析与 DSH 0.4.1 的 `dsh-home-paths` 一致：`DSH_HOME` 非空时取它，否则回退 `~/.dsh`；启动时确保 `workbuddy-experts/` 目录存在。若使用默认位置且旧的 `~/.dsh-workbuddy-experts.json` 存在、新状态文件尚不存在，启动时会一次性复制到新位置（保留旧文件）并写入迁移日志。

## 使用

点击输入框右侧「专家」按钮打开下拉，选择专家团或某个专家；选择后下一次模型步骤生效，无需重开会话。再次打开可选「无（不使用专家）」清空选择。

## 已知限制

- 只扫描 `root` 一个来源，不从 wb-market 或其它外部缓存读取团队；连接器包忽略。
- 团队包缺少主理人人设 md 时使用基于团队元数据的兜底文本；成员人设以包内绝对路径引用，不复制到插件目录，团队包被移动/删除后路径失效。
- 子代理仅映射直接父会话（`origin === 'subagent'`），更深层嵌套及 side/rewind 会话不向上回溯。
- HTTP 路由要求已登录的 Web 页面 Cookie，不提供匿名访问。
