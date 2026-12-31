---
name: dsh-plugin-dev
description: 在 DeepSeek Harness（dsh）中开发、调试、适配和发布插件的流程与规范。当需要新建或修改 dsh 插件（host+client 包结构、cordis.patch.yml、Web 路由、system prompt 注入、skills provider、侧边栏页面、插件面板元数据、隔离测试）时使用。
---

# DeepSeek Harness 插件开发流程与规范

以 dsh `0.4.1-alpha.1` 为基准；版本不同时先看 `<dsh>/node_modules/@deepseek-ai/*` 的类型和实现再动手。

## 1. 工作流（按顺序）

1. 确认目标 dsh 版本与本机安装目录（如 `C:\dsh`，CLI `C:\dsh\node_modules\.bin\dsh`）。把 `<dsh>/node_modules/@deepseek-ai` 当 API 事实来源；参考已装社区插件（如 `dsh-armory`）的 host/client 形态。
2. 设计包结构：host（Node/TS ESM）+ 可选 web client；写 `package.json`、`cordis.patch.yml`、类型配置与 build 脚本。
3. 自底向上实现：纯逻辑模块放可离线测试的 `src/*.ts`；host `index.ts` 负责配置、路由、事件、system prompt、skills；client 负责槽位与页面。
4. 构建 + 离线测试：`pnpm install --frozen-lockfile && pnpm typecheck && pnpm build && pnpm verify`。
5. 隔离 e2e：新建临时 `DSH_HOME` + 空闲端口，`dsh plugin --profile web add <仓库路径>` 后 `dsh --profile web --no-open --port <port>` 启动；不碰用户正在用的 `~/.dsh` / 已有 dsh 实例。
6. 更新文档/版本/CHANGELOG，提交（含 `lib/` 构建产物）→ 合并/推送 → 重启用户 dsh 生效。
7. 真实 UI 点击和真实模型对话往往测不到，交付时明确列为未验证项。

## 2. 包契约（0.4.1）

`package.json` 关键字段：

- `type: "module"`、`main: "./lib/index.js"`；`exports` 至少包含 `"."`、`"./client"`（含 types+default）、`"./package.json"`、`"./cordis.patch.yml"`、`"./locale/*.json"`。
- `engines`: `"node": "^24.22.3 || >=26.13.1"`、`"dsh": "^0.4.1-alpha.1"`（dsh 兼容预检会据此拒绝加载）。
- `dsh.bundle.patch: "./cordis.patch.yml"` 声明为 profile bundle 层。
- `dsh.client.inject`: 客户端需要的模块表包，按实际用到填，例如 `@deepseek-ai/dsh-client-ui-renderer`、`dsh-client-ui-conversation`、`dsh-client-ui-sidebar`、`dsh-client-ui-layout`；`platform: "web"`。0.4.1 已无 `dsh-client-runtime`。
- `devDependencies` 固定 `@deepseek-ai/*@0.4.1-alpha.1` 类型包即可，无需 dsh 源码 checkout。
- `files` 必须包含 `lib`、`locale/*.json`、`icon.svg`、`cordis.patch.yml`、`README.md`、`docs`。**提交 `lib/`**，GitHub 安装不跑 build。

`cordis.patch.yml` 用 `- insert: [ { id: <row-id>, name: '<package name>', config: {...} } ]` 挂载；插件自身不要写进用户 profile 的 preset/额外 `--patch`。

Host 入口：

```ts
export const name = 'my-plugin'
export const inject = ['agents', 'systemPrompt', 'skills'] as const
export interface Config { ... }
export const Config: z<Config> = z.object({ ...缺省值... })
export function apply(ctx: Context, config: Config) { ... }
```

- 清理逻辑放 `ctx.effect(() => () => {...})`；配置默认值写 `Config` schema 和 `cordis.patch.yml`，用户 profile patch 可按 row id 覆盖。
- 持久化/日志/缓存一律放 `<dshHome>/<plugin-dir>/`，不要散落在用户根目录。`<dshHome>` 解析与 `@deepseek-ai/dsh-home-paths` 一致：`DSH_HOME` 非空优先（支持 `~`），否则 `~/.dsh`。启动时 `mkdir -p`；旧位置迁移只复制不静默删除。

## 3. 构建流程与规范

### 3.1 脚本与执行顺序

`package.json` 推荐脚本：

```json
{
  "scripts": {
    "typecheck": "tsc -p tsconfig.json --noEmit && tsc -p tsconfig.client.json --noEmit",
    "build": "tsc -p tsconfig.json && tsc -p tsconfig.client.json && tsdown",
    "verify": "node scripts/verify.mjs"
  }
}
```

- 每次改动按 `pnpm install --frozen-lockfile` → `pnpm typecheck` → `pnpm build` → `pnpm verify` 顺序跑；提交前必须全过。
- 构建分三段：host `tsc` 产出 `lib/*.js` 与 `lib/types`；client `tsc` 产出 `lib/client/*.js`；`tsdown` 把 client 打成单文件 `lib/client.js`。
- 提交 `lib/` 构建产物（GitHub / npm 安装不重新构建）。`lib/index.js`、`lib/client.js`、`lib/types/**` 与 `src` 同步；合并冲突若涉及 `lib/`，**不要手拼产物**，解决 `src` 后重新 `pnpm build` 生成。
- 安装依赖用 pnpm，提交 `pnpm-lock.yaml`；建议发布前 `pnpm pack --dry-run` 检查 `files` 是否漏掉 `lib`、`locale/*.json`、`icon.svg`、`cordis.patch.yml`、`docs/DETAIL*.md`。

### 3.2 host 编译（`tsconfig.json`）

```json
{
  "compilerOptions": {
    "target": "ES2022", "module": "NodeNext", "moduleResolution": "NodeNext",
    "lib": ["ES2022"], "strict": true, "noImplicitAny": true, "noUncheckedIndexedAccess": true,
    "declaration": true, "declarationDir": "lib/types", "outDir": "lib", "rootDir": "src",
    "esModuleInterop": true, "skipLibCheck": true, "forceConsistentCasingInFileNames": true,
    "allowImportingTsExtensions": true, "rewriteRelativeImportExtensions": true,
    "types": ["node"]
  },
  "include": ["src"], "exclude": ["src/client"]
}
```

- 源码内相对导入写 `.ts` 后缀（`./catalog.ts`），`rewriteRelativeImportExtensions` 编译后改写成 `.js`。
- `exclude: ["src/client"]` 让 host 与 client 分两套程序；host 用 Node 类型，client 用 DOM 类型。
- 纯逻辑模块（catalog、解析、状态、市场投影、路径校验）不 import dsh 运行时，只 import `node:*` 与类型，便于 `scripts/verify.mjs` 离线测试。

### 3.3 client 编译（`tsconfig.client.json`）

- `extends: "./tsconfig.json"`，覆盖 `lib: ["ES2022","DOM","DOM.Iterable"]`、`jsx: "react-jsx"`、`types: []`；`include: ["src/client", "src/css-modules.d.ts"]`，`exclude: []`。
- `src/css-modules.d.ts` 声明 `*.module.css` 默认导出 `Record<string,string>`。
- client 源码目录 `src/client/`；`tsc` 输出到 `lib/client/`，原始 CSS 由 tsdown 插件内联处理。

### 3.4 tsdown 客户端 bundle 协议

入口 `lib/client/index.js`，输出 `lib/client.js`（`exports["./client"].default` 指向它）。必须是 dsh 的 `clientBundle` 形态：

- 输出为 CJS 闭包工厂，`banner` 注入 `window.__ModuleLoader__.load({ id: <package.json name>, factory: (require) => {`，`footer` 为 `return module.exports; } });`，中间带 `var module = { exports: {} }; var exports = module.exports;`。
- `id` 必须等于 `package.json` 的 `name`（从 package.json 动态读取，别重复写死）；宿主按包名找 bundle。
- 外部依赖只允许平台模块表中的条目（`deps.neverBundle`）：`react`、`react/jsx-runtime`、`react-dom`、`react-dom/client`、`@deepseek-ai/cordis`、`@deepseek-ai/dsh-client-store`、`@deepseek-ai/dsh-client-ui-slots/client`、`@deepseek-ai/dsh-client-ui-primitives/client`、`@deepseek-ai/dsh-client-ui-conversation/client`。React 由 `@deepseek-ai/dsh-client-ui-react` 行提供。
- **纯度闸门**：除平台外部模块、明确允许的线/类型层（如 `/^@deepseek-ai\/dsh-(host-apiproxy|session|llm|tools|brand)(\/|$)/`）、可内联第三方库（`cosmokit`、`schemastery`）、生成的 `/remote` 模块和纯 `import type`（会被擦除）外，其余 `@deepseek-ai/*` 值导入直接构建报错。跨插件协作用 cordis service，不要直接 import 别的插件实现。
- CSS Modules 用 lightningcss 在虚拟模块里编译（`pattern: '[hash]_[local]'`），产出 classMap 默认导出，并在工厂执行时把 CSS 注入 `<style data-plugin data-plugin-css>` 标签（按 tagId 幂等去重）。需在 tsdown 插件里把 `.module.css` 的 resolveId 指到虚拟 id，避开 tsdown 自带 CSS 管线。
- `platform: 'browser'`、`format: 'cjs'`、`dts: false`、`sourcemap: true`、`clean: false`；`define` 注入 `process.env.NODE_ENV` / `import.meta.env.MODE`（默认 production）。
- 保留 `/* ... */` 注释说明为什么用 CJS、为什么某些依赖 external。

### 3.5 依赖与类型来源

- `devDependencies` 固定 `@deepseek-ai/*@0.4.1-alpha.1` 类型包、`typescript`、`tsdown`、`lightningcss`、`react`/`react-dom` 及 `@types/*`，**无需 DSH 源码检出**；`pnpm install` 可从 npm 镜像安装。离线时可用 `<dsh>/node_modules/@deepseek-ai/*` 临时链接或 tsconfig `paths`。
- `peerDependencies` 声明与你实际使用的 `@deepseek-ai` 包与 `react`（版本 `^0.4.1-alpha.1` / `^19.2.0`）；pnpm 对本地 `link:` 包给出 peer 警告属正常，但若运行时 import 解析失败，优先用 `file:` 或把完整依赖装进 profile。
- 不要把 `@deepseek-ai/*` 运行时依赖放进 `dependencies` 让插件自带第二份；跨插件共享靠宿主模块表/peer。

### 3.6 本地 link 安装与构建注意

- `dsh plugin --profile web add <repo-path>` 生成 `link:` 依赖；它直接读仓库的 `lib/`，所以**改源码后必须 `pnpm build` 再重启 dsh**；link 指向仓库目录，移动/删除仓库会失效。稳定分发用 `github:owner/repo` 或 `file:`。
- 本地测试前确认仓库工作区没有半成品 `lib/`（看 git status）；崩溃排查看插件日志和 `dsh --profile web --dump-config`。
- 每次改动客户端 bundle 后刷新页面（硬刷新清缓存）；改 host 代码需重启 dsh 进程。

## 4. 常用 API 与坑

### Web 路由（host）

```ts
const webServer = (ctx.get('webServer') ?? ctx.get('httpServer')) as WebRouteHost
ctx.effect(() => webServer.register({ kind: 'exact', path: '/plugins/<plugin-path>/catalog', handler }))
ctx.on('internal/service', (name) => { if (name === 'webServer' || name === 'httpServer') registerOnce() })
```

- 0.4.1 默认 `auth: 'required'`，浏览器页面 Cookie 自动携带；匿名 curl 返回 401 属正常。
- 不要用浏览器直连外部服务；网络请求放 host 侧，带超时、响应大小上限、路径穿越防护（`realpath` 必须在允许目录内）和明确 JSON 错误。
- `/plugins/dsh-workbuddy-experts/*` 这类路径按包名去掉 `@scope/` 后的插件名命名。

### System prompt section

`ctx.systemPrompt.section({ name, order, text: string | (assemblyContext) => string, replacement?, retirement?, interpolate? })`

- 动态人设/模式用全局 section + 每步求值的 `text(ctx)`；0.4.1 每个 step 重装 system prompt，下一步生效。`order` 0 可用保留名 `deployment:persona-prefix` 的位次；别覆盖它，另起唯一名（如 `expert:persona`）。
- **第三方文本注入前中和 `{{...}}`**（`interpolate` 默认 true，未知变量会让组装抛错），或 `interpolate: false`。
- 历史 system 消息不会被改写：section 文本变化时 dsh 只追加增量 system 消息。默认通知（`The following replaces the earlier instructions from X.` / `The earlier instructions from X no longer apply.`）可能让模型误以为旧内容仍是基础提示。**必须** 配置自定义 `replacement`/`retirement` 通知，并在清空时返回明确的撤销文本而非空字符串，通知里写明包括初始 system 消息在内的旧内容全部作废。
- 用真实 `@deepseek-ai/dsh-system-prompt` 的 admission/组装函数写离线断言，验证三种转换：无→有、有 A→有 B、有→撤销。

### 事件与 agent

- `ctx.on('agent/created', async ({ agent }) => ...)`：0.4.1 是单参数串行事件，负载 `{ agent, source }`，不是 `(agent)` 或 `(subject, payload)`。
- session id 通常取 `agent.id`（=== session.id）；skills provider 的 `options.scope` 是 agent，用 `scope.id` 或 `scope.session.id` 映射；子代理 scope 用 `scope.session?.header?.parentSession` 且 `origin === 'subagent'` 找直接父会话，深层不回溯。

### Skills provider

```ts
ctx.skills.registerProvider((control) => ({
  name: 'my-provider',
  async list(options) { ... },   // options 含 scope
  async get(candidate, options) { ... },
}))
```

- 只能注册全局层再按 `scope` 过滤（`agent.ctx.skills` 不可注入）；换选择后调 `control.invalidate()` 清缓存。
- 复用 `@deepseek-ai/dsh-skill-filesystem` 的 `FileSystemSkillProvider` 时，返回的候选/定义 `provider` 字段要改成外层 provider 名，否则 dsh 校验丢弃。
- 子代理/团队场景：技能目录并集去重，仍按所选条目与会话门控。

### Client 侧

- 入口 `lib/client.js`；槽位注入常见：`conversation.input.right`（输入框右侧）、`sidebar.panellist`（侧边栏行）、`main` keyed 槽（整页，如 `<plugin>-market`）。
- 下拉/弹窗必须 portal 到 `document.body` + `position: fixed` + 足够高的 `z-index`（菜单 1200，高于 dsh 浮层 1101；预览弹窗 1300），**背景用完全不透明实色**，不要用半透明主题变量，否则会透出页面文字。处理 Escape、点遮罩、按钮关闭，支持键盘焦点。
- 页面提供中文空/加载/错误状态；预览 markdown 做轻量安全渲染（不执行 HTML/脚本）。
- 同一份 service.ts 统一走相对 `/plugins/...` 接口，不在浏览器直连第三方。

### 插件面板元数据（官方「插件」页）

- `package.json` 顶层 `"icon": "./icon.svg"`（包内相对路径，≤256KiB，svg/png/jpg/webp），并加入 `files`。
- 新增 `locale/en.json`（必须）与 `locale/zh.json`：
  `{ "meta": { "title": "...", "description": "...", "detail": "docs/DETAIL.zh.md" } }`
- `exports` 加 `"./locale/*.json": "./locale/*.json"`；`files` 含 `locale/*.json` 与 `docs`（含 detail 文档）。
- 验证：用 `@deepseek-ai/dsh-app-boot` 的 `readPluginMeta` / `readPackageDocument` 检查本地化 title/description/icon data URL/detail 文档。

## 5. 隔离测试与 e2e 模板

```sh
# 独立 home，避开用户 ~/.dsh 和正在运行的端口
export DSH_HOME=C:/temp/dsh-<feature>-test
<dsh>/node_modules/.bin/dsh plugin --profile web add <repo-path-or-file:>
pnpm build   # 若是本地 link: 安装，先构建再重启
<dsh>/node_modules/.bin/dsh --profile web --no-open --port <free-port>
```

- `dsh plugin add/remove` 会改 profile 的 `package.json` 与 bundles，必须重启 dsh；客户端改动需刷新页面。
- `dsh --profile web --dump-config` 看组合后的配置与插件挂载、assets 清单。
- 查看插件只读状态：日志 `logFile`、`<dshHome>/<plugin>/state.json`、HTTP 路由（未登录 401 正常，可在请求带登录 Cookie 或直接测内部函数）。
- 会话问题排查：DSH 会话记录在 `<dshHome>/sessions/.../session.v4.jsonl.zstd`，用 Node `zlib.zstdDecompressSync` 解压看 `system/message`、`assistant/message` 的 reasoning 判断模型为什么误解。
- 测试结束清理临时 DSH_HOME 和进程；绝不改正在使用的 dsh home 或用户数据目录。

## 6. 安全与数据约定

- 路径安全：读本地任意包/文件前 `realpath` 校验在允许根内，拒绝 `..`、符号链接逃逸、非法插件/文件 id；限制文件大小与数量；只允许白名单文本后缀预览。
- 不把 API key/token 写入日志、README 或记忆；`{{}}` 等模板注入先中和。
- 远程数据源先确认协议：静态 CDN 目录不等于完整包；不能列目录时别猜文件路径，优先找带清单/整包哈希的来源或本机已下载完整包，否则如实标注限制。
- 不要复制旧版 standard preset 的完整插件清单来造预设；dsh 升级删包会导致整张预设加载失败。优先动态注入 section / 现有工具。

## 7. 发布与文档

- 版本号 + `CHANGELOG.md` + `README.md`（项目主页：定位、特性、安装快速开始、使用、配置表、兼容性、开发、已知限制；不含本机路径/测试端口）。
- 验证记录放 `docs/VERIFICATION.md`，架构与排障细节放 `docs/architecture.md` / `docs/DETAIL*.md`（后者也是插件面板「概述」来源，保持简洁）。
- 提交含 `lib/`；合并到 master 后推送，更新 GitHub 仓库 description 与 topics；再重启用户 dsh 验证。
- 不要只验证 `typecheck`；至少跑离线 verify + 隔离 DSH_HOME e2e（启动无报错、bundle 注入、核心 HTTP 路由、持久化/重启恢复），并明确说明未验证的真实浏览器/模型对话部分。

## 8. 常见 0.4.x 陷阱速查

- `@deepseek-ai/dsh-client-runtime` 已移除；客户端类型从 `dsh-client-ui-slots/client`、`dsh-client-ui-renderer/client` 等解析。
- `dsh-workflow-ptc` / `dsh-tool-workflow` 在 0.4.x 已删除；依赖它们的旧插件/预设会报 `never started`。
- `agent/created` 负载与旧版不同；skill provider 契约（`SkillLookupOptions`/候选 `provider` 名）有变化；WebServer 服务键为 `webServer`/`httpServer`。
- 发消息/改配置后不清空选择、不重启、不刷新会导致假象；诊断先看日志、state 文件、组合配置和会话事件。
