/**
 * 英文文案表
 *
 * key 是界面代码里 t('…') 的中文原文，必须逐字一致；
 * 新增 / 修改文案后由 i18n.test.ts 守护（缺键、多余键、占位符不一致都会失败）。
 * key 是否加引号交给 Prettier（能省则省），手写时不必纠结。
 */

export const EN_US: Record<string, string> = {
  // ---- 通用 ----
  项目文档画布: 'Project documentation canvas',
  说明: 'Description',
  标题: 'Title',
  类型: 'Type',
  类别: 'Category',
  其他: 'Other',
  无: 'None',
  未命名: 'Untitled',
  标题不能为空: 'Title cannot be empty',
  已完成: 'Done',
  运行中: 'Running',
  是: 'Yes',
  否: 'No',
  '是（yes 分支）': 'Yes (yes branch)',
  '否（no 分支）': 'No (no branch)',
  默认分支: 'Default branch',
  '模拟执行默认分支：': 'Default branch for simulation: ',

  // ---- 语言 / 主题 ----
  语言: 'Language',
  主题: 'Theme',
  切换主题: 'Switch theme',
  跟随系统: 'Follow system',
  浅色: 'Light',
  深色: 'Dark',
  深海蓝: 'Ocean',
  墨绿: 'Forest',
  '主题 · 跟随系统': 'Theme · Follow system',
  '主题 · 浅色': 'Theme · Light',
  '主题 · 深色': 'Theme · Dark',
  '主题 · 深海蓝': 'Theme · Ocean',
  '主题 · 墨绿': 'Theme · Forest',

  // ---- 顶部工具栏：搜索 / 模拟运行 / 只读 ----
  '搜索节点（Ctrl+K）': 'Search nodes (Ctrl+K)',
  模拟运行逻辑: 'Simulate runtime logic',
  '当前内容没有流程起点（flow-start），无法模拟运行':
    'No flow-start node in the current view, so there is nothing to simulate',
  停止模拟: 'Stop simulation',
  重置运行状态: 'Reset simulation state',
  '0.5x 慢速': '0.5x slow',
  '1x 常速': '1x normal',
  '2x 快速': '2x fast',
  无法开始模拟运行: 'Unable to start the simulation',
  切换到只读预览: 'Switch to read-only preview',
  切换到编辑模式: 'Switch to edit mode',

  // ---- 折叠工具栏：文件 / 导出 / 更多 ----
  展开工具栏: 'Expand toolbar',
  撤销: 'Undo',
  重做: 'Redo',
  '导入画布 JSON': 'Import canvas JSON',
  '导入失败：{message}': 'Import failed: {message}',
  '导入失败：文件不是合法的 JSON': 'Import failed: the file is not valid JSON',
  '已导入 {name}': 'Imported {name}',
  导出: 'Export',
  '导出 JSON（可再次导入编辑）': 'Export JSON (re-importable)',
  '已导出画布 JSON': 'Canvas JSON exported',
  '导出 PNG 图片（高清截图）': 'Export PNG image (high-res screenshot)',
  '已导出画布 PNG': 'Canvas PNG exported',
  '导出 PNG 1x（矢量渲染）': 'Export PNG 1x (vector rendering)',
  '导出 PNG 2x（矢量渲染）': 'Export PNG 2x (vector rendering)',
  '已导出画布 PNG（{scale}x）': 'Canvas PNG exported ({scale}x)',
  '导出 PNG 失败，请重试': 'Failed to export PNG, please try again',
  '复制 PNG 到剪贴板': 'Copy PNG to clipboard',
  '已复制画布 PNG 到剪贴板': 'Canvas PNG copied to clipboard',
  '复制 PNG 失败，请重试': 'Failed to copy PNG, please try again',
  导出分享卡片: 'Export share card',
  已导出分享卡片: 'Share card exported',
  导出分享卡片失败: 'Failed to export the share card',
  '导出 SVG 矢量图': 'Export SVG vector image',
  '已导出画布 SVG 矢量图': 'Canvas SVG exported',
  '导出离线 HTML（双击可看）': 'Export offline HTML (double-click to view)',
  '已导出离线 HTML，双击即可查看': 'Offline HTML exported — double-click to view',
  '导出离线 HTML 失败': 'Failed to export offline HTML',
  更多: 'More',
  上游可达高亮: 'Highlight upstream',
  下游可达高亮: 'Highlight downstream',
  清除探索高亮: 'Clear exploration highlight',
  请先选中一个节点: 'Select a node first',
  恢复内置示例: 'Restore built-in sample',
  已恢复内置示例: 'Built-in sample restored',
  清空画布: 'Clear canvas',
  画布已清空: 'Canvas cleared',
  '演示流程（按层推进）': 'Demo flow (layer by layer)',
  '停止演示（按层推进）': 'Stop demo (layer by layer)',
  '当前内容没有流程起点（flow-start），无法演示':
    'No flow-start node in the current view, so there is nothing to demo',
  '主路径高亮（入口 → 完成）': 'Highlight main path (entry → completion)',
  关闭主路径高亮: 'Turn off main-path highlight',
  '当前内容没有流程起点（flow-start），无法推导主路径':
    'No flow-start node in the current view, so the main path cannot be derived',
  画布结构校验: 'Canvas structure check',
  导入文档对比: 'Compare with a document',

  // ---- 画布校验 / 文档对比弹窗 ----
  '未发现问题，画布符合布局契约。': 'No issues found — the canvas matches the layout contract.',
  '选择一份画布 JSON 作为参考，与当前画布做结构对比。':
    'Pick a canvas JSON as the reference and compare its structure with the current canvas.',
  '与参考文档对比（新增 = 绿 / 删除 = 红 / 变更 = 橙）':
    'Compare with the reference document (added = green / removed = red / changed = orange)',
  '选择参考 JSON 文件': 'Choose reference JSON',
  新增节点: 'Added nodes',
  删除节点: 'Removed nodes',
  变更节点: 'Changed nodes',
  新增连线: 'Added edges',
  删除连线: 'Removed edges',
  未变更节点: 'Unchanged nodes',
  '两份文档结构完全一致（{count} 个节点）。':
    'The two documents are structurally identical ({count} nodes).',

  // ---- 搜索 / 探索 ----
  搜索节点: 'Search nodes',
  输入关键词搜索画布节点: 'Type a keyword to search canvas nodes',
  '搜索节点标题，回车定位首条': 'Search node titles, Enter jumps to the first match',
  没有匹配的节点: 'No matching nodes',
  上游高亮: 'Upstream highlight',
  下游高亮: 'Downstream highlight',
  设为起点: 'Set as start',
  设为终点: 'Set as end',
  '已设为路径起点，请再点击某结果的「设为终点」':
    'Start set. Now click "Set as end" on another result',
  '请先点击某结果的「设为起点」': 'Click "Set as start" on a result first',
  起点到终点之间不存在有向路径: 'There is no directed path from start to end',

  // ---- 区域 Tab / 只读页顶栏 / 底部工具条 ----
  主路径: 'Main path',
  '主路径：高亮从入口到完成的快乐路径（再点关闭）':
    'Main path: highlight the happy path from entry to completion (click again to turn off)',
  适配视图: 'Fit view',
  '{nodes} 节点 · {edges} 连线': '{nodes} nodes · {edges} edges',
  '{nodes} 节点 · {edges} 连线 · {areas} 区域 · {date}':
    '{nodes} nodes · {edges} edges · {areas} areas · {date}',
  '阶段 {index}': 'Stage {index}',
  '区域_{index}': 'Area {index}',

  // ---- 图例 / 帮助面板 ----
  图例: 'Legend',
  画布阅读指南: 'Canvas reading guide',
  '按 ? 开关本面板，Esc 关闭': 'Press ? to toggle this panel, Esc to close',
  本指南: 'This guide',
  浏览: 'Browsing',
  编辑: 'Editing',
  平移画布: 'Pan canvas',
  '拖拽空白处 / 触摸板双指': 'Drag empty space / two-finger scroll',
  缩放: 'Zoom',
  'Ctrl + 滚轮 / 触摸板双指开合': 'Ctrl + scroll / pinch on trackpad',
  '工具栏 FitView': 'Fit view in the toolbar',
  节点上下游高亮: 'Node upstream / downstream highlight',
  '单击节点（下游高亮，其余淡化）': 'Click a node (highlights downstream, dims the rest)',
  图例过滤: 'Legend filter',
  点击左下角图例项: 'Click a legend item at the bottom-left',
  切换区域: 'Switch area',
  '顶部区域 Tab / URL hash #/group-<area>': 'Area tabs at the top / URL hash #/group-<area>',
  深链聚焦节点: 'Deep link to a node',
  '#focus=<节点id>': '#focus=<node-id>',
  阅读深度: 'Reading depth',
  '缩小到 45% 以下仅显示标题，放大到 140% 以上显示全部':
    'Below 45% zoom only titles are shown; at 140% and above everything is shown',
  '撤销 / 重做': 'Undo / Redo',
  '复制 / 粘贴 / 剪切': 'Copy / Paste / Cut',
  '删除 / 全选': 'Delete / Select all',
  '成组 / 解组': 'Group / Ungroup',
  '折叠 / 展开': 'Collapse / Expand',
  '放大 / 缩小': 'Zoom in / out',
  'Ctrl + +/-（数字键盘）': 'Ctrl + +/- (numpad)',

  // ---- 导出 / 剪贴板的失败提示 ----
  'PNG 生成失败': 'Failed to generate PNG',
  'SVG 渲染失败': 'Failed to render SVG',
  缩略图渲染失败: 'Failed to render the thumbnail',
  分享卡片生成失败: 'Failed to generate the share card',
  无法创建画布上下文: 'Unable to create a canvas context',
  当前浏览器不支持剪贴板写入: 'This browser does not support writing to the clipboard',
  项目文档画布分享卡片: 'Project documentation canvas — share card',
  '未找到离线预览模板，请先执行 `pnpm --filter @monopane/app build:viewer` 生成模板':
    'Offline preview template not found. Run `pnpm --filter @monopane/app build:viewer` first to generate it',
  '离线预览模板格式不正确，请重新执行 `pnpm --filter @monopane/app build:viewer`':
    'The offline preview template is malformed. Re-run `pnpm --filter @monopane/app build:viewer`',

  // ---- 快捷键提示 ----
  节点已复制到剪贴板: 'Nodes copied to the clipboard',
  '流程起点 / 终点节点不可删除': 'Flow start / end nodes cannot be deleted',
  '流程起点 / 终点节点不可复制，其余节点已复制到剪贴板':
    'Flow start / end nodes cannot be copied; the other nodes were copied to the clipboard',
  '画布中没有流程起点（flow-start）节点，无法模拟运行':
    'The canvas has no flow-start node, so there is nothing to simulate',

  // ---- 节点卡片 / 表单 ----
  数据库表: 'Database table',
  '数据库表：表名 + 字段列表（主键 / 外键 / 唯一 / 可空），左右端口用于表达表关联':
    'Database table: table name + fields (PK / FK / unique / nullable); left and right ports express table relations',
  表名: 'Table name',
  该表的业务用途: 'Business purpose of this table',
  字段列表: 'Fields',
  添加字段: 'Add field',
  暂无字段: 'No fields yet',
  字段名: 'Field name',
  '(未命名字段)': '(unnamed field)',
  '如 order_item': 'e.g. order_item',
  主键: 'PK',
  外键: 'FK',
  唯一: 'Unique',
  可空: 'Nullable',
  ' · 可空': ' · nullable',
  数据库视图: 'Database view',
  '数据库视图：只读投影 / 报表维度，字段列表同表节点':
    'Database view: read-only projection / reporting dimension, with the same field list as table nodes',
  视图名: 'View name',
  '如 v_order_overview': 'e.g. v_order_overview',
  '该视图面向的查询 / 报表场景': 'Queries / reports this view serves',
  架构组件: 'Architecture component',
  '架构组件：类别 + 技术标签 + 说明，用于表达项目分层与技术栈':
    'Architecture component: category + tech tags + description, for expressing layers and the tech stack',
  新组件: 'New component',
  组件名: 'Component name',
  组件说明: 'Component description',
  '如 订单服务': 'e.g. Order service',
  技术标签: 'Tech tags',
  '回车添加，如 Redis': 'Press Enter to add, e.g. Redis',
  该组件承担的职责: 'What this component is responsible for',
  前端: 'Frontend',
  网关: 'Gateway',
  业务服务: 'Business service',
  数据库: 'Database',
  缓存: 'Cache',
  消息队列: 'Message queue',
  对象存储: 'Object storage',
  第三方: 'Third party',
  流程起点: 'Flow start',
  '流程的起点，模拟执行从这里出发；只有输出端口':
    'Start of the flow, where simulation begins; output port only',
  流程步骤: 'Flow step',
  '流程中的一个处理步骤：标题 + 说明': 'A processing step in the flow: title + description',
  这一步做什么: 'What this step does',
  '补充执行细节，如接口、参数、边界条件': 'Add execution details, e.g. API, parameters, edge cases',
  判断分支: 'Decision',
  '判断条件？': 'Condition?',
  '条件判断节点，右侧有「是 / 否」两个输出端口，可配置模拟执行的默认分支':
    'Conditional node with two output ports (yes / no); the branch used by simulation is configurable',
  子流程: 'Sub-process',
  '把一段内聚逻辑封装成子流程：标题 + 说明':
    'Wrap a cohesive piece of logic as a sub-process: title + description',
  并行网关: 'Parallel gateway',
  '多个分支并行执行，模拟运行时全部出边都会走到':
    'Branches run in parallel; simulation follows every outgoing edge',
  延时等待: 'Delay / wait',
  '等待外部回调或定时触发后再继续：标题 + 说明':
    'Wait for an external callback or timer before continuing: title + description',
  发送通知: 'Send notification',
  '通知 / 事件': 'Notification / event',
  '发送通知或领域事件：标题 + 说明': 'Send a notification or domain event: title + description',
  流程终点: 'Flow end',
  '流程的结束节点；只有输入端口': 'End of the flow; input port only',
  事件监听: 'Event listener',
  监听领域事件: 'Listen for domain events',
  '监听外部或领域事件后触发处理：标题 + 说明':
    'Triggered by an external or domain event: title + description',
  定时任务: 'Scheduled task',
  '按周期定时执行的逻辑：标题 + 说明': 'Logic that runs on a schedule: title + description',
  便签: 'Note',
  '自由文字说明，可拖拽缩放，不参与连线':
    'Free-text note; draggable and resizable, not connected by lines',
  双击编辑便签内容: 'Double-click to edit the note',
  区域容器: 'Area container',
  '用于承载一个区域（如数据库结构、项目架构）的分组容器，可拖拽移动':
    'A group container hosting one area (e.g. database, architecture); draggable',
  参与者: 'Participant',
  '时序图中的参与方（角色 / 系统 / 服务），自上而下传递消息':
    'A participant in the sequence (role / system / service); messages flow top-down',
  新参与者: 'New participant',
  参与者名: 'Participant name',
  '补充说明 / 职责描述': 'Notes / responsibilities',
  消息: 'Message',
  '参与者之间的一次交互消息（调用 / 响应 / 事件）':
    'One interaction between participants (call / response / event)',
  发送消息: 'Send message',
  消息名: 'Message name',
  输入消息名: 'Enter the message name',
  '该消息携带的内容 / 触发条件': 'Payload of the message / trigger condition',
  消息说明: 'Message description',
  数据源: 'Data source',
  '数据流的源头：业务系统 / 事件流 / 上游库表':
    'Source of the dataflow: business system / event stream / upstream table',
  数据源名: 'Source name',
  '补充说明 / 口径描述': 'Notes / definition of the metric',
  数据转换: 'Data transform',
  '清洗 / 聚合 / 加工等数据处理步骤':
    'A processing step such as cleansing / aggregation / transformation',
  转换步骤名: 'Transform name',
  数据存储: 'Data store',
  '数据落库目标：数据仓库 / 数仓表 / 报表库':
    'Where the data lands: data warehouse / DWS table / reporting DB',
  存储名: 'Store name',
  '输入{label}': 'Enter {label}',
  // ---- 页面标题 / 语言切换 / 底部工具条可访问性 ----
  'monopane · 项目文档画布': 'monopane · Project documentation canvas',
  'monopane · 项目文档画布 · 只读预览':
    'monopane · Project documentation canvas · Read-only preview',
  切换语言: 'Switch language',
  '右上角工具栏 → 语言（简体中文 / English）': 'Top-right toolbar → Language (简体中文 / English)',
  小地图: 'Minimap',
  缩放级别: 'Zoom level',
  '缩放级别（展开缩放菜单）': 'Zoom level (opens the zoom menu)',
  // ---- 画布结构校验 / 文档对比里的带参文案 ----
  '{title}（{type}）': '{title} ({type})',
  '{title}（{count}）': '{title} ({count})',
  '~ {id}：{before} → {after}': '~ {id}: {before} → {after}',
};
