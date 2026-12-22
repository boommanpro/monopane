# 开发指南

面向想在本仓库上做开发的同学。只是想**使用** monopane 的话，看 [README](../README.md) 就够了；提交前的门禁与协作约定见 [CONTRIBUTING.md](../CONTRIBUTING.md)。

## 环境要求

- Node.js >= 20（CI 使用 22）
- pnpm（版本由根 `package.json` 的 `packageManager` 锁定，建议 `corepack enable`）

## 安装与启动

```bash
git clone https://github.com/boommanpro/monopane.git
cd monopane
pnpm install
pnpm dev
```

`pnpm dev` 会先构建 `@monopane/canvas`（应用依赖它的类型与运行时），再启动编辑器开发服务器 <http://localhost:3000>。

## 常用命令

| 命令                                | 作用                                                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------------ |
| `pnpm dev`                          | 构建 canvas 包并启动编辑器（`MODE=app` 开发模式）                                    |
| `pnpm build`                        | 构建全部包：先 viewer 后编辑器，产出 `dist` + `dist-viewer`                          |
| `pnpm build:standalone`             | CLI 构建单体 HTML：`pnpm build:standalone <canvas.json> [output.html]`（app 包脚本） |
| `pnpm typecheck`                    | 全仓 `tsc --noEmit`                                                                  |
| `pnpm lint` / `pnpm lint:fix`       | ESLint 检查 / 自动修复                                                               |
| `pnpm format` / `pnpm format:check` | Prettier 格式化 / 校验                                                               |
| `pnpm test` / `pnpm test:watch`     | Vitest 单测 / 监听模式                                                               |
| `pnpm changeset`                    | 记录一条版本变更                                                                     |
| `pnpm clean`                        | 清理全部构建产物                                                                     |

CI 会依次执行 `format:check` → `lint` → `typecheck` → `test` → `build`，并检查三个构建产物是否齐全。

## 项目结构

```text
monopane/
├── packages/
│   ├── canvas/                       @monopane/canvas —— 框架无关的领域层
│   │   └── src/
│   │       ├── types.ts              节点类型、字段标记、连线语义
│   │       ├── document.ts           画布文档的 JSON 结构
│   │       ├── constants.ts          区域 slot、原点、网格、容量上限
│   │       ├── validate.ts           结构校验、文件包装、序列化
│   │       ├── simulation.ts         运行逻辑模拟的分支选择
│   │       ├── graph.ts              可达性、主路径、流程拓扑分层等图算法
│   │       ├── area-view.ts          分区视图的切片与合并
│   │       ├── compare.ts            两份画布文档的结构对比
│   │       ├── layout-issues.ts      结构问题收集（「画布结构校验」弹窗）
│   │       ├── default-canvas.ts     内置示例画布
│   │       └── __tests__/            不变量断言与 examples/ 回归
│   └── app/                          @monopane/app —— React + FlowGram 应用
│       ├── src/
│       │   ├── app.tsx               编辑器入口
│       │   ├── app-viewer.tsx        只读渲染入口
│       │   ├── editor.tsx            编辑器组件
│       │   ├── viewer.tsx            只读渲染组件
│       │   ├── nodes/                节点注册与渲染
│       │   ├── components/           节点面板、侧栏、便签、分组、图例、帮助面板、校验弹窗
│       │   ├── toolbar/              编辑器工具栏、折叠工具栏、只读工具条
│       │   ├── area-view/            区域 Tab 与分区视图 store
│       │   ├── explore/              搜索、上下游高亮、路径探查、演示模式
│       │   ├── simulation/           模拟运行的状态机与 hooks
│       │   ├── export/               JSON / PNG / SVG / 分享卡片 / 离线 HTML 导出
│       │   ├── theme/                主题预设与主题 store
│       │   ├── data/storage.ts       localStorage 加载与暂存
│       │   ├── plugins/              右键菜单、面板管理
│       │   ├── services/             校验、连线样式等自定义服务
│       │   └── shortcuts/            键盘快捷键
│       ├── scripts/                  离线 HTML 模板生成、单体 HTML 构建
│       └── rsbuild.config.ts         双入口构建配置
├── docs/
│   ├── canvas-schema.md              数据契约（唯一权威）
│   ├── development.md                本文档
│   ├── images/                       README 用截图
│   └── design/                       设计文档归档
├── examples/                         Skill 产出的真实画布样本
└── .agents/skills/monopane-build/  解析 Skill 与自检脚本
```

**职责边界**：跨端复用的逻辑（类型、区域常量、校验、图算法、模拟分支、内置示例）一律放在 `packages/canvas`，它不引入任何 React / `@flowgram.ai` 依赖，因此既能在浏览器里配合编辑器工作，也能在 Node 里被 Skill、CI 和单测直接调用；只有渲染与交互留在 `packages/app`。

## 数据契约

[canvas-schema.md](./canvas-schema.md) 是这个项目的唯一权威数据契约：Skill 按它产出，应用按它加载与渲染，单测按它断言。改动契约需要同时更新：

1. `packages/canvas/src/` 下的类型与逻辑；
2. `packages/canvas/src/__tests__/invariants.ts` 的布局断言；
3. `.agents/skills/monopane-build/scripts/` 下的深度校验（validate-canvas.mjs）与画布工具链（canvas.mjs）；
4. 一条 changeset。

区域契约目前在这几处各有一份（`constants.ts`、`canvas.mjs`、`validate-canvas.mjs`、契约文档），改动时务必逐处核对。

## 构建产物与离线 HTML

`pnpm build` 产出三样东西：

| 产物                                       | 来源               | 用途                                |
| ------------------------------------------ | ------------------ | ----------------------------------- |
| `packages/app/dist/`                       | `MODE=app` 构建    | 编辑器站点                          |
| `packages/app/dist-viewer/`                | `MODE=viewer` 构建 | 只读渲染站点                        |
| `packages/app/public/viewer-template.html` | 构建后处理生成     | 离线 HTML 导出与 CLI 构建所用的模板 |

模板是构建产物、不入库。全新 clone 后：

- 编辑器里的「导出离线 HTML」需要先执行一次 `pnpm --filter @monopane/app build:viewer` 生成模板；
- CLI 构建在模板缺失时会自动补建：

```bash
pnpm --filter @monopane/app build:standalone <canvas.json> [output.html]
```

Skill 侧的完整工具链（骨架 → 自动布局 → 校验 → 构建）统一走 `canvas.mjs`，见 [SKILL.md](../.agents/skills/monopane-build/SKILL.md)：

```bash
node .agents/skills/monopane-build/scripts/canvas.mjs <init|layout|validate|build|check> ...
```

## 部署到 GitHub Pages

[deploy-pages.yml](../.github/workflows/deploy-pages.yml) 在每次推送到 `main` 后自动构建并发布双入口站点：

```text
https://<owner>.github.io/<repo>/          ← packages/app/dist        （编辑器）
https://<owner>.github.io/<repo>/viewer/   ← packages/app/dist-viewer （只读渲染）
```

区域切换使用 hash 路由（`#/<区域 slot id>`，如 `#/group-flow`），只读模式通过 querystring（`?readonly=1`）表达，因此**刷新 / 直达链接无需额外配置**（不需要 404 回退页）。

构建时通过环境变量 `ASSET_PREFIX=/<repo>/` 注入部署前缀（工作流里从仓库名推导，fork 后无需改配置）。首次部署前需要在仓库 **Settings → Pages → Build and deployment → Source** 中选择 **GitHub Actions**。

本地复现同样的产物：

```bash
ASSET_PREFIX=/monopane/ pnpm --filter @monopane/app build:all
mkdir -p _site/viewer
cp -R packages/app/dist/. _site/
cp -R packages/app/dist-viewer/. _site/viewer/
touch _site/.nojekyll
```

## 技术栈

| 层       | 选型                                                                                                                 |
| -------- | -------------------------------------------------------------------------------------------------------------------- |
| 画布引擎 | [`@flowgram.ai/free-layout-editor`](https://www.npmjs.com/package/@flowgram.ai/free-layout-editor) 1.0.15 及官方插件 |
| 前端     | React 18、TypeScript 5、styled-components 5、Less                                                                    |
| UI 组件  | [Semi Design](https://semi.design/)（`@douyinfe/semi-ui`）                                                           |
| 构建     | Rsbuild（Rspack）双入口：`MODE=app` / `MODE=viewer`                                                                  |
| 领域层   | 纯 TypeScript，零框架依赖                                                                                            |
| 质量门禁 | Vitest、ESLint 9（flat config）、Prettier                                                                            |
| 仓库     | pnpm workspaces + changesets                                                                                         |
| CI / CD  | GitHub Actions（`ci.yml` + `deploy-pages.yml`）                                                                      |
