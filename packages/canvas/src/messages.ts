/**
 * 面向用户的文案（校验提示等）的国际化
 *
 * 以中文原文为模板 key，`{name}` 为占位符；运行期按当前语言查表，查不到时回退中文。
 * 领域层不依赖任何框架：Web 应用启动时调用 setCanvasLocale() 同步界面语言，
 * Node 侧（解析 Skill、CI、单测）保持中文默认值。
 */

export type CanvasLocale = 'zh-CN' | 'en-US';

export type MessageArgs = Record<string, string | number>;

/** 英文文案表：key 与 msg() 调用处的中文模板逐字一致（有单测守护，缺键即失败） */
export const MESSAGES_EN_US: Record<string, string> = {
  // 区域默认标题（契约文档自定义标题不在表内，原样返回）
  数据库结构与关联: 'Database & relations',
  项目架构: 'Project architecture',
  代码流程: 'Code flow',
  项目运行逻辑: 'Runtime logic',
  时序图: 'Sequence diagram',
  数据流图: 'Dataflow diagram',

  // validate.ts
  '数据不是合法的 JSON 对象': 'Data is not a valid JSON object',
  'schemaVersion 必须是字符串': 'schemaVersion must be a string',
  'schemaVersion {version} 与当前应用（{current}）不兼容':
    'schemaVersion {version} is incompatible with this app ({current})',
  '缺少 nodes 数组': 'Missing nodes array',
  'edges 必须是数组': 'edges must be an array',
  '第 {index} 个节点缺少 id 或 type': 'Node #{index} is missing id or type',
  '第 {index} 个节点类型 "{type}" 不受支持': 'Node #{index} has an unsupported type "{type}"',

  // layout-issues.ts：节点
  '节点 id 重复：{id}': 'Duplicate node id: {id}',
  '节点 {id} 的 type「{type}」不合法': 'Node {id} has an invalid type "{type}"',
  '节点 {id} 不在任何区域容器的 blockIDs 中': 'Node {id} is not listed in any area container',
  '节点 {id} 缺少 meta.position': 'Node {id} is missing meta.position',
  '节点 {id} 坐标 {x:{x},y:{y}} 不符合 x % {col} / y % {row} 的网格':
    'Node {id} at {x:{x},y:{y}} is off the x % {col} / y % {row} grid',
  '节点 {id} 坐标为负': 'Node {id} has negative coordinates',
  '节点 {id} 超出区域「{region}」的 {columns} 列范围':
    'Node {id} exceeds the {columns}-column width of area "{region}"',
  '节点 {id} 同时属于「{owner}」与「{region}」':
    'Node {id} belongs to both "{owner}" and "{region}"',
  '节点 {id} 缺少 data.title': 'Node {id} is missing data.title',
  '表节点 {id} 缺少 data.title': 'Table node {id} is missing data.title',
  '表节点 {id} 的 data.fields 必须是非空数组':
    'Table node {id} must have a non-empty data.fields array',
  '架构节点 {id} 缺少 data.title': 'Architecture node {id} is missing data.title',
  '架构节点 {id} 缺少 data.category': 'Architecture node {id} is missing data.category',
  '判断节点 {id} 缺少 data.title': 'Decision node {id} is missing data.title',
  '判断节点 {id} 的 defaultBranch 必须是 "yes" 或 "no"':
    'Decision node {id} must set defaultBranch to "yes" or "no"',
  '判断节点 {id} 的出边缺少 sourcePortID（yes / no）':
    'Outgoing edge of decision node {id} is missing sourcePortID (yes / no)',
  '流程节点 {id} 缺少 data.title': 'Flow node {id} is missing data.title',
  '便签节点 {id} 的 data.note 应是非空字符串': 'Note node {id} needs a non-empty data.note string',

  // layout-issues.ts：区域容器
  '未知区域容器 id「{id}」': 'Unknown area container id "{id}"',
  '区域容器重复：{id}': 'Duplicate area container: {id}',
  '区域「{region}」原点应为 {x:{x},y:{y}}，实际为 {actual}':
    'Area "{region}" should start at {x:{x},y:{y}}, found {actual}',
  '区域「{region}」缺少 data.blockIDs 数组': 'Area "{region}" is missing the data.blockIDs array',
  '区域「{region}」的 blockIDs 引用了不存在的节点：{id}':
    'Area "{region}" lists a node that does not exist: {id}',
  '区域「{region}」节点数 {count} 超过上限 {limit}':
    'Area "{region}" has {count} nodes, above the limit of {limit}',
  '区域「{region}」放了多个 flow-start': 'Area "{region}" contains more than one flow-start',

  // layout-issues.ts：连线
  'edges[{index}] 的 sourceNodeID 不存在：{id}':
    'edges[{index}] points to a missing sourceNodeID: {id}',
  'edges[{index}] 的 targetNodeID 不存在：{id}':
    'edges[{index}] points to a missing targetNodeID: {id}',
  '连线自环：{id}': 'Edge loops back to its own node: {id}',
  '连线不能连接区域容器：{source} → {target}':
    'Edges must not connect area containers: {source} → {target}',
  '跨区域连线：{source}({from}) → {target}({to})':
    'Edge crosses areas: {source}({from}) → {target}({to})',
  '表关联 {source} → {target} 缺少 relation':
    'Table relation {source} → {target} is missing relation',
};

let locale: CanvasLocale = 'zh-CN';

/** 设置当前语言（Web 应用启动时与切换语言后调用） */
export function setCanvasLocale(next: CanvasLocale): void {
  locale = next;
}

export function getCanvasLocale(): CanvasLocale {
  return locale;
}

const PLACEHOLDER = /\{([A-Za-z_]\w*)\}/g;

/**
 * 按当前语言格式化一条文案
 * @param template 中文原文模板，`{name}` 为占位符
 * @param args 占位符取值；缺失的占位符原样保留，便于排查
 */
export function msg(template: string, args: MessageArgs = {}): string {
  const text = locale === 'en-US' ? (MESSAGES_EN_US[template] ?? template) : template;
  return text.replace(PLACEHOLDER, (match, key: string) =>
    Object.prototype.hasOwnProperty.call(args, key) ? String(args[key]) : match
  );
}
