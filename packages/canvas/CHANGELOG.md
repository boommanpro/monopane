# @monopane/canvas

## 1.1.0

### Minor Changes

- e853a39: 区域识别从「按标题匹配」改为「按容器 slot id 匹配」，`group` 容器的 `data.title` / `data.color` 允许自定义（产品文档模式：如「能做什么」「怎么运行」），不再要求全部区域都存在；`listAreaSummaries` 与画布校验的错误提示优先展示文档自定义标题。
- c3aeedf: 流程区对标 archify workflow 场景：拓扑分层布局（列 = 流程深度、主路径一条水平直线、异常分支自动下挂，flow-start 第 0 列、decision 按 defaultBranch 推导主路径）、容器顶部「阶段 N」轴（随缩放反向补偿保持可读）、viewer 底部工具条回归（缩放/适配/主路径/小地图）、「主路径」一键高亮（路径连线流动）、初始视图阅读档下限（fitView 低于 0.55 时改用 0.6）。契约变更：group-flow 列数 3 → 14（拓扑分层需要横向多列），canvas.mjs layout 对 flow 区域启用拓扑算法
- 界面支持简体中文 / English 切换：编辑器右上角折叠工具栏的语言菜单、只读页顶栏的语言按钮，或在链接上加 `?lang=en-US` 指定；语言偏好保存在浏览器，导出的离线 HTML 同样可切换。canvas 包的校验提示与区域默认标题支持英文（`msg()` / `setCanvasLocale()`），中文输出逐字不变。契约默认区域标题随界面语言显示，用户自定义标题与画布内容保持原样。

## 1.0.0

### Major Changes

- 首次发布：确立四大区域（数据库结构 / 项目架构 / 代码流程 / 项目运行逻辑）的数据契约。

  - `CanvasDocumentJSON` / `CanvasNodeJSON` / `CanvasEdgeJSON`：与 FlowGram 文档格式保持结构一致；
  - `CanvasNodeType`：8 种节点类型（db-table、arch-component、flow-start、flow-end、flow-step、flow-decision、note、area）；
  - `AREAS` / `findAreaByTitle` / `findAreaById`：区域锚点、调色板与容量上限；
  - `validateCanvasFile` / `wrapCanvasFile` / `serializeCanvas`：结构校验与文件包装（补齐 `schemaVersion`）；
  - `findFlowStarts` / `indexFlowOutEdges` / `pickNextFlowEdges`：运行逻辑模拟的分支选择；
  - `defaultCanvasData`：内置虚构电商示例。
