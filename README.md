<div align="center">

# monopane

**把代码仓库、网站或产品文档，变成一张看得懂、传得开的项目文档画布**

数据库 · 架构 · 流程 · 运行逻辑 · 时序 · 数据流，一张图讲清楚

[![CI](https://github.com/boommanpro/monopane/actions/workflows/ci.yml/badge.svg)](https://github.com/boommanpro/monopane/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-22b573?logo=github&logoColor=white)](https://boommanpro.github.io/monopane/)
[![GitHub Stars](https://img.shields.io/github/stars/boommanpro/monopane?style=social)](https://github.com/boommanpro/monopane/stargazers)

**中文** | [English](./README.en.md)

[在线体验](https://boommanpro.github.io/monopane/) · [三种使用方式](#三种使用方式) · [示例画布](#示例画布) · [常见问题](#常见问题) · [本地开发](./docs/development.md)

<img src="./docs/images/hero.png" alt="monopane 编辑器：项目架构区域，深色主题" width="100%" />

</div>

## monopane 是什么

> 新接手一个仓库，要翻目录、读 README、追调用链，才能在脑子里拼出「它长什么样、一个请求怎么走」；想把别人讲明白，还得重新画一遍图——图画完放在哪、过期了谁更新，又是另一回事。

monopane 把「讲清一个项目」固定成**一张画布、六个区域、一套 JSON 契约**：

- **像白板工具一样手画**：打开浏览器就能拖节点、拉连线、改字段，什么都不用装；
- **让 AI 读代码自动生成**：内置 [monopane-build](./.agents/skills/monopane-build/SKILL.md) Skill，对编码 Agent 说一句话，几分钟后拿到画布；
- **一个文件分享出去**：导出单体离线 HTML，对方双击就能看，能缩放、能切区域，不联网也行。

| 你想做的事               | 可以这样用 monopane                                                       |
| ------------------------ | ------------------------------------------------------------------------- |
| 接手一个陌生仓库         | 让 AI 扫一遍代码得到全貌；按区域逐块看，`Ctrl + K` 搜节点，点节点看上下游 |
| 给新人讲项目、做分享     | 用「模拟运行」沿流程线走一遍请求，用「演示模式」按层推进                  |
| 写项目文档、做架构评审   | 导出离线 HTML、分享卡片、PNG / SVG，贴进 wiki、Issue 或 PPT               |
| 梳理一个产品、网站或 PRD | 区域标题可以自定义，按「能做什么 / 怎么用 / 关键交互」来组织              |

## 在线体验

无需安装，打开即用（内置一个虚构的电商交易系统示例）：

| 入口     | 地址                                            | 用途                                                                 |
| -------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| 编辑器   | <https://boommanpro.github.io/monopane/>        | 画图、改图、导入 / 导出、模拟运行                                    |
| 只读渲染 | <https://boommanpro.github.io/monopane/viewer/> | 离线 HTML 使用的同一套只读界面；在线打开时展示的是内置示例，不带数据 |

30 秒上手：

1. 点顶部的区域 Tab，在「数据库 / 架构 / 流程 / 运行逻辑 / 时序图 / 数据流图」之间切换；
2. 按 `Ctrl + K` 搜索节点；单击任意节点，高亮它的下游、淡化其余；
3. 点右上角的 ▶ 模拟运行，看请求沿流程线一步步走完；按 `?` 查看全部快捷键。

链接可以直接带到具体位置：`#/group-flow` 指定区域、`#focus=<节点 id>` 聚焦某个节点、`?readonly=1` 以只读方式打开、`?theme=dark` 指定主题。例如：<https://boommanpro.github.io/monopane/?theme=dark#/group-arch>

## 三种使用方式

### 方式一：打开编辑器，直接画

- 点节点上的「+」选一种节点类型，新节点自动连好线；也可以把连线拖到空白处再选。
- 在属性面板里改标题、字段、分支条件，改完即时生效；支持撤销 / 重做。
- 19 种内容节点：数据库表 / 视图、架构组件、8 种流程节点、2 种运行期节点、时序参与者 / 消息、3 种数据流节点、便签。
- 内容自动保存在当前浏览器，刷新不丢；随时可以「恢复内置示例」或「清空画布」。

### 方式二：让 AI 读代码，自动生成

内置的 [monopane-build](./.agents/skills/monopane-build/SKILL.md) Skill 把「读仓库 → 产出画布」固化成了固定流程：先扫 DDL / ORM 找表结构，再按目录分层画架构，然后追一条主链路画流程，最后用脚本自动布局并校验。输入可以是**本地仓库路径、GitHub URL、网站 URL、产品文档，或直接贴一段文字**。

准备环境（Node.js >= 20）：

```bash
# 拉取仓库只是为了拿到 Skill 目录，拿完即可删除
git clone --depth 1 https://github.com/boommanpro/monopane.git /tmp/monopane

# 把 Skill 复制到你所用编码 Agent 的技能目录（以 Claude Code 为例）
mkdir -p ~/.claude/skills
cp -R /tmp/monopane/.agents/skills/monopane-build ~/.claude/skills/monopane-build
```

Skill 是自包含的：不需要 `pnpm install`，也不依赖 monopane 仓库本身。首次构建会从 GitHub Release 下载只读模板（约 4MB）并缓存到 `~/.cache/monopane/`，之后可离线使用（`MONOPANE_OFFLINE=1`）。设置了 `HTTPS_PROXY` 等代理环境变量时会自动走代理。

然后在任何项目里对 Agent 说：

```text
用 monopane-build 分析当前这个仓库，生成项目文档画布
用 monopane-build 分析 https://github.com/<owner>/<repo>，把数据库、架构和主流程画出来
把这个网站的介绍页和 PRD 整理成一张产品画布
```

产物是两个文件：`<项目名>-canvas.json`（可导入编辑器继续改）和 `<项目名>-canvas.html`（双击即看的离线画布）。

### 方式三：导出，分享给任何人

| 格式      | 怎么用                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------- |
| 离线 HTML | **推荐**。单个文件，JS / CSS / 字体全部内联；双击即开，可缩放、切区域。直接发给同事、放进仓库 `docs/`、挂到任意静态站点 |
| 分享卡片  | 1280 × 720 的 PNG：画布缩略图 + 标题 + 节点 / 连线 / 区域统计，适合放进 PPT                                             |
| PNG / SVG | 高清截图、1x / 2x 矢量渲染、复制到剪贴板；SVG 为矢量图，放大不糊                                                        |
| JSON      | 带 `schemaVersion` 的完整画布，可再次导入编辑，也适合提交进仓库随代码一起 review                                        |

也可以不开编辑器，直接用命令行把画布 JSON 构建成离线 HTML：

```bash
pnpm --filter @monopane/app build:standalone <canvas.json> [output.html]
```

只装了 Skill、没有 clone 仓库时也可以直接构建：

```bash
node ~/.claude/skills/monopane-build/scripts/canvas.mjs build <canvas.json> [output.html]
```

## 一张画布，六个区域

每个区域回答一个固定的问题，节点类型和连线语义都由契约约定好，因此任何一张画布都能被机器校验，也可以被 AI 稳定生成。区域标题允许自定义——同一套画布既能表达「代码仓库」，也能表达「产品文档」。完整规则见 [docs/canvas-schema.md](./docs/canvas-schema.md)。

| 区域             | 回答的问题                                     | 节点类型                                                                                                         | 连线语义      |
| ---------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ------------- |
| 数据库结构与关联 | 有哪些表和视图？字段、主外键、表间关系是什么？ | `db-table` `db-view`                                                                                             | `db-relation` |
| 项目架构         | 分了哪些层？谁依赖谁？用了什么技术栈？         | `arch-component`                                                                                                 | `dependency`  |
| 代码流程         | 一次核心请求怎么走完？分支、并行、子流程在哪？ | `flow-start` `flow-step` `flow-decision` `flow-subprocess` `flow-parallel` `flow-delay` `flow-notify` `flow-end` | `flow`        |
| 项目运行逻辑     | 进程怎么启动？请求生命周期长什么样？           | `runtime-event` `runtime-scheduled` 以及流程节点                                                                 | `flow`        |
| 时序图           | 谁在什么时候调用了谁？                         | `seq-participant` `seq-message`                                                                                  | `flow`        |
| 数据流图         | 数据从哪来、经过什么处理、落到哪？             | `df-source` `df-transform` `df-store`                                                                            | `flow`        |

任何区域里都可以放 `note` 便签补充说明。

| 项目架构                                 | 数据库结构与关联                                              |
| ---------------------------------------- | ------------------------------------------------------------- |
| ![项目架构](./docs/images/area-arch.png) | ![数据库结构与关联](./docs/images/area-db.png)                |
| **代码流程**                             | **项目运行逻辑**                                              |
| ![代码流程](./docs/images/area-flow.png) | ![项目运行逻辑](./docs/images/area-runtime.png)               |
| **数据流图**                             | **时序图**                                                    |
| ![数据流图](./docs/images/area-df.png)   | 在线体验：<https://boommanpro.github.io/monopane/#/group-seq> |

## 功能一览

| 类别 | 能做什么                                                                                                                                         |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 阅读 | 区域 Tab 一次只看一块；三档阅读深度——缩小时只留标题，放大到 140% 以上显示全部字段；点左下角图例可按类型淡化其余节点                              |
| 探索 | `Ctrl + K` 搜索节点；单击节点高亮下游；上游 / 下游可达高亮；主路径高亮（入口 → 完成的快乐路径）；按层推进的演示模式；`#focus=<节点 id>` 深链直达 |
| 流程 | 流程区按连线自动分层：列 = 流程深度，主路径一条直线，分支自动下挂，顶部带「阶段」轴；模拟运行按判断节点的默认分支选路，支持 0.5x / 1x / 2x       |
| 校验 | 「画布结构校验」列出不符合契约的问题；「导入文档对比」给出两份画布之间节点 / 连线的增删改                                                        |
| 外观 | 浅色 / 深色 / 深海蓝 / 墨绿四套主题，可跟随系统；连线按语义分色（数据库关系、依赖、控制流各一色），中点标签带同色垫片                            |
| 语言 | 简体中文 / English 两套界面文案，工具栏右上角随时切换；链接加 `?lang=en-US` 可直接指定，离线 HTML 同样支持                                       |
| 编辑 | 自由拖拽、多选、成组、吸附对齐；每种节点都有属性表单；撤销 / 重做；内容自动保存在浏览器，不上传任何服务器                                        |

四套主题（同一张架构图）：

| 浅色                                       | 深色                                      |
| ------------------------------------------ | ----------------------------------------- |
| ![浅色主题](./docs/images/theme-light.png) | ![深色主题](./docs/images/theme-dark.png) |
| **深海蓝**                                 | **墨绿**                                  |
| ![深海蓝](./docs/images/theme-ocean.png)   | ![墨绿](./docs/images/theme-forest.png)   |

只读界面（离线 HTML 导出后就是这个样子：顶部是标题与规模信息，底部是缩放、主路径开关与交互模式）：

![只读预览](./docs/images/viewer.png)

## 示例画布

[examples/](./examples) 里是 monopane-build Skill 产出的真实样本。在线编辑器右上角 `···` → 「导入画布 JSON」即可打开继续编辑：

| 样本                                                                              | 内容                                                                         |
| --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| [monopane-canvas.json](./examples/monopane-canvas.json)                           | monopane 仓库自己：4 个区域，44 个节点，43 条连线                            |
| [spring-boot-realworld-canvas.json](./examples/spring-boot-realworld-canvas.json) | 一个 Java + SQLite 的真实后端：4 个区域，48 个节点，45 条连线                |
| [website-product-canvas.json](./examples/website-product-canvas.json)             | 产品文档模式：一个网站的「能做什么 / 怎么用 / 关键交互」，3 个区域，含时序图 |

## 快捷键

macOS 下把 `Ctrl` 换成 `⌘`。应用内按 `?` 可随时查看阅读与编辑指南。

| 操作               | 快捷键                               |
| ------------------ | ------------------------------------ |
| 搜索节点           | `Ctrl + K`                           |
| 撤销 / 重做        | `Ctrl + Z` / `Ctrl + Shift + Z`      |
| 复制 / 剪切 / 粘贴 | `Ctrl + C` / `Ctrl + X` / `Ctrl + V` |
| 成组 / 解组        | `Ctrl + G` / `Ctrl + Shift + G`      |
| 删除 / 全选        | `Delete` / `Ctrl + A`                |
| 放大 / 缩小        | `Ctrl + =` / `Ctrl + -`              |
| 平移画布           | 拖拽空白处 / 触摸板双指              |
| 缩放画布           | `Ctrl + 滚轮` / 触摸板双指开合       |
| 帮助面板           | `?`                                  |

## 常见问题

**画布内容存在哪里？会被上传吗？**
在线编辑器把画布存在你浏览器的 `localStorage` 里，应用没有后端，也不会向任何服务器发送内容。需要长期保存或分享时，导出 JSON 或离线 HTML。

**换一台电脑，画布还在吗？**
不会自动同步。在原来的浏览器里导出 JSON，再到新设备上「导入画布 JSON」即可。

**支持哪些语言 / 框架？**
画布本身与语言无关。monopane-build Skill 内置了对 Node / TypeScript（Prisma、TypeORM、Sequelize、Drizzle）、Python（Django、SQLAlchemy、Alembic）、Java（JPA、MyBatis）、Go（GORM）以及通用 SQL / 迁移文件的识别；其它语言按目录结构和依赖清单推断。

**和 Mermaid、draw.io 有什么区别？**
它们是通用画图工具，画什么、怎么画全靠自己定。monopane 固定了「一张画布讲清一个项目」的信息结构，所以产出可以被机器校验、可以被 AI 稳定生成，并且自带搜索、上下游高亮、模拟运行这些「读图」交互，而不只是一张静态图。

**界面只有中文吗？**
不是。界面有简体中文和 English 两套文案，在工具栏右上角的「语言」菜单里切换，也可以在链接后加 `?lang=en-US` 直接指定；选择会保存在当前浏览器里，导出的离线 HTML 同样可以切换。

**想分享给别人，发哪个链接？**
请导出离线 HTML 后把文件发给对方。在线的 `/viewer/` 页面不携带画布数据，打开只会看到内置示例。

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=boommanpro/monopane&type=Date)](https://star-history.com/#boommanpro/monopane&Date)

## 路线图

- [ ] 数据库区域按关联关系自动布局
- [ ] 只读页面支持通过 URL 直接加载远端画布 JSON（让分享链接带上你的画布）
- [ ] 解析 Skill 支持更多语言栈（目前 Node / TypeScript、Python、Java、Go 为深度解析）

## 已知限制

- 画布数据只存在浏览器 `localStorage`，不跨设备同步；重要产物请导出 JSON 或离线 HTML；
- 在线只读页不携带画布数据，分享请使用离线 HTML 导出；
- 连线为贝塞尔曲线，复杂交叉场景下不如正交路由整齐（FlowGram 引擎限制，语义分色已部分缓解可读性问题）；
- 节点拖拽与端口拉线依赖 `@use-gesture/react`，在无头浏览器下不可靠，需要人工回归验证。

## 贡献

欢迎提 Issue 与 PR，请先阅读[贡献指南](./CONTRIBUTING.md)与[行为准则](./CODE_OF_CONDUCT.md)。安全问题请通过 [Security Advisory](https://github.com/boommanpro/monopane/security/advisories/new) 私密上报。觉得有用的话，欢迎点一个 Star ⭐

## 本地开发

需要 Node.js >= 22.13（只使用 Skill 的话 Node >= 20 就够）。

```bash
git clone https://github.com/boommanpro/monopane.git
cd monopane
pnpm install
pnpm dev        # 构建 canvas 包并启动编辑器 http://localhost:3000
```

常用命令、项目结构、数据契约的变更流程与 GitHub Pages 部署见[开发指南](./docs/development.md)。

## 许可

[MIT](./LICENSE)。项目的部分脚手架代码派生自 [FlowGram.AI](https://github.com/bytedance/flowgram.ai)（MIT），相关文件保留了原始的版权声明。
