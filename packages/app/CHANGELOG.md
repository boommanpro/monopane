# @monopane/app

## 1.1.0

### Minor Changes

- - 新增 `Ctrl / Cmd + X` 剪切；修复 `Ctrl + Alt + ]` 同时绑定「展开」与「折叠」的冲突
  - 自动暂存在页面隐藏 / 关闭、导入 / 恢复示例 / 清空、切换区域前立即落盘，不再丢失最后一瞬的编辑
  - 初始定位与「适配视图」避让顶部的区域 Tab / 工具栏和底部图例（区域容器的外框计入范围）；初始定位保留阅读档下限，内容放不下时用 0.6 缩放并对齐左上角
  - 模拟运行只在流动线集合变化时刷新连线，不再逐节点强制重绘
  - 底部工具条可键盘聚焦并补齐 aria 属性；补全站点 meta / Open Graph / favicon / 分享图
  - 区域 Tab 栏不再裁掉最后一个 Tab；只读页顶栏的 Tab 栏不再压住右侧按钮
  - monopane-build Skill 自包含：复制目录即可使用，不需要 clone 仓库或安装依赖；首次构建从 GitHub Release 下载只读模板并缓存，之后可离线使用
- e853a39: 区域识别从「按标题匹配」改为「按容器 slot id 匹配」，`group` 容器的 `data.title` / `data.color` 允许自定义（产品文档模式：如「能做什么」「怎么运行」），不再要求全部区域都存在；`listAreaSummaries` 与画布校验的错误提示优先展示文档自定义标题。
- 1681f53: 视觉系统对齐 archify：贴纸式节点卡片（语义色描边/投影/选中光晕）、连线按 edge kind 分色（db-relation 琥珀 / dependency 紫 / flow 绿）+ 同色标签垫、左下角交互式图例（色点 + 计数 + 点击过滤）、viewer 顶部标题栏（状态点 + 标题 + 规模统计 + 主题切换）、点阵网格背景、等宽字体体系、阅读深度分档（缩放 <45% 隐藏卡片细节）、`?` 快捷键指南、`#focus=<id>` 深链与 `?theme=` 链接主题参数
- c3aeedf: 流程区对标 archify workflow 场景：拓扑分层布局（列 = 流程深度、主路径一条水平直线、异常分支自动下挂，flow-start 第 0 列、decision 按 defaultBranch 推导主路径）、容器顶部「阶段 N」轴（随缩放反向补偿保持可读）、viewer 底部工具条回归（缩放/适配/主路径/小地图）、「主路径」一键高亮（路径连线流动）、初始视图阅读档下限（fitView 低于 0.55 时改用 0.6）。契约变更：group-flow 列数 3 → 14（拓扑分层需要横向多列），canvas.mjs layout 对 flow 区域启用拓扑算法
- 界面支持简体中文 / English 切换：编辑器右上角折叠工具栏的语言菜单、只读页顶栏的语言按钮，或在链接上加 `?lang=en-US` 指定；语言偏好保存在浏览器，导出的离线 HTML 同样可切换。canvas 包的校验提示与区域默认标题支持英文（`msg()` / `setCanvasLocale()`），中文输出逐字不变。契约默认区域标题随界面语言显示，用户自定义标题与画布内容保持原样。

### Patch Changes

- Updated dependencies [e853a39]
- Updated dependencies [c3aeedf]
- Updated dependencies
  - @monopane/canvas@1.1.0

## 1.0.0

### Major Changes

- 首次发布：基于 FlowGram free-layout 的图编辑器与只读预览应用。

  - 编辑器入口（`/`）：四大区域画布、节点面板、连线、快捷键、内置示例；
  - 只读预览入口（`/viewer/`）：供 GitHub Pages 与单体离线 HTML 复用；
  - 导出：画布 JSON、PNG、无外部依赖的单体离线 HTML；
  - 运行逻辑模拟：按 `flow` 节点与分支条件逐步高亮执行路径。
