#!/usr/bin/env node
/**
 * monopane-build 技能的画布工具链 CLI
 *
 * 把「画布 JSON 怎么写」里的机械约束全部下沉为代码，agent 只负责分析内容：
 *   init     生成骨架：区域容器、原点、默认标题/配色按契约写好
 *   layout   自动布局：子节点不用写坐标，按 blockIDs 顺序行优先填充网格；
 *            支持 data.slot 提示自动归区，缺失的区域容器自动补建
 *   validate 深度校验（委托 validate-canvas.mjs，交付唯一门槛）
 *   build    构建离线单体 HTML，构建完自动执行注入等价性核对。
 *            本技能目录完全自包含：仓库内委托 packages/app/scripts/build-standalone.mjs
 *            （自动补建 canvas dist 与模板）；仓库外用 --template / 环境变量 / 缓存 /
 *            下载（GitHub Release）获得模板，无需 clone、无需 pnpm install。
 *   check    单独执行「JSON ↔ HTML 注入数据」等价性核对
 *
 * 区域契约与 packages/canvas/src/constants.ts、scripts/validate-canvas.mjs 保持一致（同步修改）。
 * 注入 / 序列化 / 等价性比较的统一实现在 ./standalone-core.mjs。
 *
 * 用法：node canvas.mjs <command> ...
 * 所有命令均可在任意 cwd 下执行；除仓库内的 build 自动构建外，不依赖 monopane 仓库。
 */

import { execFile, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DATA_PLACEHOLDER,
  documentsEquivalent,
  extractInjectedData,
  injectCanvasData,
} from './standalone-core.mjs';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const VALIDATE_SCRIPT = join(SCRIPT_DIR, 'validate-canvas.mjs');

/** 区域契约（slot id → 原点/列数/上限/默认标题配色），与 constants.ts 同步 */
export const AREAS = {
  'group-db': {
    title: '数据库结构与关联',
    color: 'Blue',
    origin: { x: 0, y: 0 },
    columns: 3,
    limit: 12,
  },
  'group-arch': {
    title: '项目架构',
    color: 'Violet',
    origin: { x: 5600, y: 0 },
    columns: 4,
    limit: 16,
  },
  'group-flow': {
    title: '代码流程',
    color: 'Green',
    origin: { x: 0, y: 5600 },
    columns: 14,
    limit: 20,
  },
  'group-runtime': {
    title: '项目运行逻辑',
    color: 'Orange',
    origin: { x: 5600, y: 5600 },
    columns: 3,
    limit: 12,
  },
  'group-seq': {
    title: '时序图',
    color: 'Cyan',
    origin: { x: 0, y: 11200 },
    columns: 4,
    limit: 12,
  },
  'group-df': {
    title: '数据流图',
    color: 'Indigo',
    origin: { x: 5600, y: 11200 },
    columns: 4,
    limit: 12,
  },
};
export const COL_WIDTH = 460;
export const ROW_HEIGHT = 380;
/** init --areas 的简写 */
export const AREA_ALIASES = {
  db: 'group-db',
  arch: 'group-arch',
  flow: 'group-flow',
  runtime: 'group-runtime',
  seq: 'group-seq',
  df: 'group-df',
};

/** 模板默认下载地址（GitHub Release 资产，可用 MONOPANE_TEMPLATE_URL 覆盖） */
export const DEFAULT_TEMPLATE_URL =
  'https://github.com/boommanpro/monopane/releases/latest/download/viewer-template.html';
/** 模板下载超时（毫秒） */
export const DOWNLOAD_TIMEOUT_MS = 60_000;

export function fail(message) {
  console.error(`[canvas] ${message}`);
  process.exit(1);
}

/**
 * 从脚本位置（其次 cwd）向上查找 monopane 仓库根（pnpm-workspace.yaml + app 构建脚本）。
 * 仓库外（如技能目录被拷贝到别处）返回 null，不报错。
 */
export function tryFindRepoRoot() {
  for (const start of [SCRIPT_DIR, process.cwd()]) {
    let dir = resolve(start);
    while (true) {
      if (
        existsSync(join(dir, 'pnpm-workspace.yaml')) &&
        existsSync(join(dir, 'packages', 'app', 'scripts', 'build-standalone.mjs'))
      ) {
        return dir;
      }
      const parent = dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  return null;
}

/** 模板缓存目录：XDG_CACHE_HOME 优先，否则 ~/.cache */
export function findCacheDir(env = process.env) {
  const xdg = env.XDG_CACHE_HOME?.trim();
  return xdg ? xdg : join(homedir(), '.cache');
}

/** 模板缓存文件：<cacheDir>/monopane/viewer-template.html */
export function getCacheFile(env = process.env) {
  return join(findCacheDir(env), 'monopane', 'viewer-template.html');
}

export function usage() {
  return `用法：node canvas.mjs <command> [args]

命令：
  init <output.json> [--areas db,arch,flow,runtime,seq,df] [--title <slot>=<标题>]... [--force]
      生成画布骨架。默认建 db/arch/flow/runtime 四个区域（代码仓库模式）；
      --all 等价于 --areas 全量；--title 自定义区域标题（如 --title flow=核心流程）。
  layout <canvas.json>
      自动布局（已有 meta.position 的不动）：
      flow 区域按拓扑分层——列 = 流程深度、主路径一条直线（row 0）、分支按深度下挂；
      其余区域按 blockIDs 顺序行优先填充网格。
      子节点可写 data.slot: "group-flow" 代替手工填 blockIDs，缺失的区域容器自动补建。
  validate <canvas.json>
      深度校验（结构、字段、连线、启发式防呆），交付唯一门槛。
  build <canvas.json> [output.html] [--template <file>] [--no-download]
      构建离线单体 HTML，完成后自动核对注入数据与 JSON 的等价性。
      模板按以下顺序解析：
        1. --template <file> 指定的本地模板
        2. 环境变量 MONOPANE_TEMPLATE 指定的本地模板
        3. monopane 仓库内的 packages/app/public/viewer-template.html
           （仓库内运行时委托应用构建脚本，缺失会自动构建模板与 @monopane/canvas）
        4. 本地缓存 <缓存目录>/monopane/viewer-template.html
           （缓存目录取 XDG_CACHE_HOME，缺省 ~/.cache）
        5. 下载：环境变量 MONOPANE_TEMPLATE_URL 或默认 GitHub Release 地址，
           下载成功（60 秒超时）校验通过后写入缓存
      --no-download 或环境变量 MONOPANE_OFFLINE=1 跳过第 5 步（离线模式）。
  check <canvas.json> <output.html>
      单独执行等价性核对：比对 HTML 内 window.__CANVAS_DATA__ 与输入 JSON 的节点/连线。`;
}

export function loadDoc(file) {
  const raw = JSON.parse(readFileSync(resolve(file), 'utf8'));
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.nodes)) {
    fail(`${file} 不是合法的画布 JSON（缺少 nodes 数组）`);
  }
  return raw;
}

export function saveDoc(file, doc) {
  writeFileSync(resolve(file), `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
}

export function resolveSlot(token) {
  const slot = AREA_ALIASES[token] ?? token;
  if (!AREAS[slot]) {
    fail(
      `未知区域「${token}」，可用：${Object.keys(AREA_ALIASES).join(
        ' / '
      )} 或完整 slot id（${Object.keys(AREAS).join(' / ')}）`
    );
  }
  return slot;
}

// ---------------------------------------------------------------------------
// init
// ---------------------------------------------------------------------------

export function cmdInit(args) {
  const output = args[0];
  if (!output || output.startsWith('--')) fail('init 需要 <output.json> 参数');
  if (existsSync(resolve(output)) && !args.includes('--force')) {
    fail(`文件已存在：${output}（确认覆盖请加 --force）`);
  }

  let areaTokens = ['db', 'arch', 'flow', 'runtime'];
  const titles = new Map();
  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--all') areaTokens = Object.keys(AREA_ALIASES);
    else if (arg === '--areas') {
      const next = args[++i];
      if (!next) fail('--areas 需要逗号分隔的区域列表');
      areaTokens = next
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
    } else if (arg === '--title') {
      const next = args[++i];
      if (!next || !next.includes('=')) fail('--title 需要 <slot>=<标题> 形式');
      const eq = next.indexOf('=');
      titles.set(resolveSlot(next.slice(0, eq)), next.slice(eq + 1));
    } else if (arg === '--force') {
      // 已处理
    } else {
      fail(`init 无法识别的参数：${arg}`);
    }
  }

  const nodes = areaTokens.map((token) => {
    const slot = resolveSlot(token);
    const spec = AREAS[slot];
    return {
      id: slot,
      type: 'group',
      meta: { position: { ...spec.origin } },
      data: {
        parentID: 'root',
        title: titles.get(slot) ?? spec.title,
        color: spec.color,
        blockIDs: [],
      },
    };
  });

  saveDoc(output, { schemaVersion: '1.1', nodes, edges: [] });
  console.log(`[canvas] 骨架已生成：${resolve(output)}`);
  console.log(
    `[canvas] 区域：${nodes
      .map((n) => `${n.data.title}(${n.id} @${n.meta.position.x},${n.meta.position.y})`)
      .join('、')}`
  );
  console.log(
    '[canvas] 下一步：在 nodes 里添加子节点与连线（不写坐标、不动容器），然后执行 layout。'
  );
}

// ---------------------------------------------------------------------------
// layout
// ---------------------------------------------------------------------------

/**
 * 流程区拓扑布局（与 packages/canvas/src/graph.ts 的 layoutFlowByTopology 同步）：
 * 1. Kahn 分层：col = 最长路径深度（flow-start 第 0 列）
 * 2. 主路径（decision 按 defaultBranch、其余按距 flow-end 最近）全部占 row 0，一条水平直线
 * 3. 其余节点按到主路径的无向 BFS 距离下挂（一级分支 row 1，二级 row 2…）
 * 4. 同格冲突向下顺延；环内节点回退顺序占位
 */
export function layoutFlowGrid(children, edges, report) {
  const byId = new Map(children.map((node) => [node.id, node]));
  const idSet = new Set(children.map((node) => node.id));
  const flowEdges = edges.filter(
    (edge) =>
      edge?.data?.kind === 'flow' && idSet.has(edge.sourceNodeID) && idSet.has(edge.targetNodeID)
  );
  const out = new Map();
  const inn = new Map();
  for (const edge of flowEdges) {
    if (!out.has(edge.sourceNodeID)) out.set(edge.sourceNodeID, []);
    out.get(edge.sourceNodeID).push(edge);
    if (!inn.has(edge.targetNodeID)) inn.set(edge.targetNodeID, []);
    inn.get(edge.targetNodeID).push(edge);
  }

  // Kahn 拓扑 + 最长路径分层
  const level = new Map();
  const indegree = new Map(children.map((node) => [node.id, inn.get(node.id)?.length ?? 0]));
  const queue = children.filter((node) => (indegree.get(node.id) ?? 0) === 0).map((n) => n.id);
  queue.forEach((id) => level.set(id, 0));
  while (queue.length) {
    const current = queue.shift();
    for (const edge of out.get(current) ?? []) {
      const next = edge.targetNodeID;
      level.set(next, Math.max(level.get(next) ?? 0, (level.get(current) ?? 0) + 1));
      const remain = (indegree.get(next) ?? 0) - 1;
      indegree.set(next, remain);
      if (remain === 0) queue.push(next);
    }
  }
  const cyclic = children.filter((node) => !level.has(node.id)).map((n) => n.id);
  if (cyclic.length) {
    report.push(`警告：flow 区域存在环（${cyclic.join('、')}），环内节点按顺序回退占位`);
  }

  // 主路径推导
  const mainPath = [];
  const startNode = children.find((node) => node?.type === 'flow-start');
  if (startNode) {
    const endNode = children.find((node) => node?.type === 'flow-end');
    const distToEnd = new Map();
    if (endNode) {
      distToEnd.set(endNode.id, 0);
      const bfs = [endNode.id];
      while (bfs.length) {
        const current = bfs.shift();
        for (const edge of inn.get(current) ?? []) {
          const prev = edge.sourceNodeID;
          if (!distToEnd.has(prev)) {
            distToEnd.set(prev, distToEnd.get(current) + 1);
            bfs.push(prev);
          }
        }
      }
    }
    const visited = new Set([startNode.id]);
    mainPath.push(startNode.id);
    let cursor = startNode.id;
    for (let guard = 0; guard <= children.length; guard++) {
      const outs = out.get(cursor) ?? [];
      if (!outs.length) break;
      const node = byId.get(cursor);
      let next;
      if (node?.type === 'flow-decision' && node.data?.defaultBranch) {
        next = outs.find((edge) => edge.sourcePortID === node.data?.defaultBranch)?.targetNodeID;
      }
      if (!next) {
        const ranked = [...outs].sort(
          (a, b) =>
            (distToEnd.get(a.targetNodeID) ?? Infinity) -
            (distToEnd.get(b.targetNodeID) ?? Infinity)
        );
        next = ranked[0]?.targetNodeID;
      }
      if (!next || visited.has(next)) break;
      mainPath.push(next);
      visited.add(next);
      if (endNode && next === endNode.id) break;
      cursor = next;
    }
  }

  // 无向 BFS：到主路径的距离
  const undirected = new Map();
  const link = (a, b) => {
    if (!undirected.has(a)) undirected.set(a, []);
    undirected.get(a).push(b);
  };
  for (const edge of flowEdges) {
    link(edge.sourceNodeID, edge.targetNodeID);
    link(edge.targetNodeID, edge.sourceNodeID);
  }
  const depth = new Map(mainPath.map((id) => [id, 0]));
  let frontier = [...mainPath];
  while (frontier.length) {
    const next = [];
    for (const id of frontier) {
      for (const neighbor of undirected.get(id) ?? []) {
        if (!depth.has(neighbor)) {
          depth.set(neighbor, depth.get(id) + 1);
          next.push(neighbor);
        }
      }
    }
    frontier = next;
  }

  // 网格分配（跳过已有坐标的节点；同格向下顺延）
  const occupied = new Set();
  const grid = new Map();
  const place = (id, col, row) => {
    let r = row;
    while (occupied.has(`${col},${r}`)) r += 1;
    occupied.add(`${col},${r}`);
    grid.set(id, { col, row: r });
  };
  for (const child of children) {
    const pos = child.meta?.position;
    if (pos && pos.x % COL_WIDTH === 0 && pos.y % ROW_HEIGHT === 0 && pos.x >= 0 && pos.y >= 0) {
      occupied.add(`${pos.x / COL_WIDTH},${pos.y / ROW_HEIGHT}`);
    }
  }
  mainPath.forEach((id) => {
    if (level.has(id)) place(id, level.get(id), 0);
  });
  for (const child of children) {
    if (grid.has(child.id) || !level.has(child.id)) continue;
    place(child.id, level.get(child.id), depth.get(child.id) ?? 0);
  }
  let fallbackRow = Math.max(0, ...Array.from(grid.values()).map((p) => p.row)) + 1;
  for (const id of cyclic) {
    place(id, 0, fallbackRow);
    fallbackRow += 1;
  }
  return { grid, mainPath };
}

export function cmdLayout(file) {
  if (!file) fail('layout 需要 <canvas.json> 参数');
  const doc = loadDoc(file);
  const groups = doc.nodes.filter((node) => node?.type === 'group');
  const bySlot = new Map(groups.map((group) => [group.id, group]));

  for (const group of groups) {
    if (!AREAS[group.id])
      fail(`未知区域容器 id「${group.id}」，必须是：${Object.keys(AREAS).join(' / ')}`);
  }

  // 归区：已在 blockIDs 里的直接登记；带 data.slot 提示的自动接线；都没有则报错
  const childRegion = new Map();
  for (const group of groups) {
    for (const id of group.data?.blockIDs ?? []) childRegion.set(id, group.id);
  }
  let rewired = 0;
  const created = [];
  const unplaced = [];
  for (const node of doc.nodes) {
    if (!node || node.type === 'group') continue;
    const hint = node.data?.slot;
    if (childRegion.has(node.id)) {
      if (hint && hint !== childRegion.get(node.id)) {
        console.log(
          `[canvas] 提示：${node.id} 的 data.slot(${hint}) 与实际容器(${childRegion.get(
            node.id
          )})不一致，以实际容器为准`
        );
      }
      if (hint !== undefined) delete node.data.slot;
      continue;
    }
    if (hint === undefined) {
      unplaced.push(node.id);
      continue;
    }
    const slot = resolveSlot(hint);
    let group = bySlot.get(slot);
    if (!group) {
      const spec = AREAS[slot];
      group = {
        id: slot,
        type: 'group',
        meta: { position: { ...spec.origin } },
        data: { parentID: 'root', title: spec.title, color: spec.color, blockIDs: [] },
      };
      doc.nodes.push(group);
      bySlot.set(slot, group);
      created.push(slot);
    }
    group.data.blockIDs.push(node.id);
    childRegion.set(node.id, slot);
    delete node.data.slot;
    rewired++;
  }
  if (unplaced.length) {
    fail(
      `以下节点既不在任何容器的 blockIDs 里，也没有 data.slot 提示：${unplaced.join('、')}。` +
        `请把它们加进某区域的 data.blockIDs，或给节点加 data.slot（如 "group-flow"）`
    );
  }

  const allGroups = groups.concat(created.map((slot) => bySlot.get(slot)));
  const reports = [];
  let assigned = 0;

  // 布点：flow 区域按拓扑分层（列 = 流程深度，主路径直线，分支下挂）；其余区域行优先
  for (const group of allGroups) {
    const spec = AREAS[group.id];
    const children = (group.data?.blockIDs ?? [])
      .map((id) => doc.nodes.find((n) => n?.id === id))
      .filter(Boolean);

    if (group.id === 'group-flow' && children.some((child) => !child.meta?.position)) {
      const { grid, mainPath } = layoutFlowGrid(children, doc.edges ?? [], reports);
      for (const child of children) {
        if (child.meta?.position) continue;
        const cell = grid.get(child.id);
        if (!cell) continue;
        child.meta = {
          ...(child.meta ?? {}),
          position: { x: cell.col * COL_WIDTH, y: cell.row * ROW_HEIGHT },
        };
        assigned++;
      }
      reports.push(
        `flow 区域拓扑布局：${grid.size} 节点分层完成，主路径 ${mainPath.length} 步（${
          mainPath[0] ?? '-'
        } → ${mainPath[mainPath.length - 1] ?? '-'}）`
      );
      continue;
    }

    const occupied = new Set();
    for (const child of children) {
      const pos = child.meta?.position;
      if (!pos) continue;
      if (pos.x % COL_WIDTH !== 0 || pos.y % ROW_HEIGHT !== 0 || pos.x < 0 || pos.y < 0) {
        console.log(
          `[canvas] 警告：${child.id} 保留了不在网格上的手工坐标 {x:${pos.x},y:${pos.y}}，validate 将会报错`
        );
        continue;
      }
      occupied.add(`${pos.x / COL_WIDTH},${pos.y / ROW_HEIGHT}`);
    }
    let cursor = { col: 0, row: 0 };
    for (const child of children) {
      if (child.meta?.position) continue;
      while (occupied.has(`${cursor.col},${cursor.row}`)) {
        cursor.col++;
        if (cursor.col >= spec.columns) {
          cursor.col = 0;
          cursor.row++;
        }
      }
      child.meta = {
        ...(child.meta ?? {}),
        position: { x: cursor.col * COL_WIDTH, y: cursor.row * ROW_HEIGHT },
      };
      occupied.add(`${cursor.col},${cursor.row}`);
      cursor.col++;
      if (cursor.col >= spec.columns) {
        cursor.col = 0;
        cursor.row++;
      }
      assigned++;
    }
  }

  saveDoc(file, doc);
  const stats = allGroups.map((group) => {
    const ids = group.data?.blockIDs ?? [];
    const count = ids.filter((id) => doc.nodes.find((n) => n?.id === id)?.type !== 'note').length;
    return `${group.data?.title ?? group.id} ${count}/${AREAS[group.id]?.limit ?? '?'}`;
  });
  if (created.length) console.log(`[canvas] 自动补建区域容器：${created.join('、')}`);
  if (rewired) console.log(`[canvas] 按 data.slot 自动归区 ${rewired} 个节点`);
  console.log(`[canvas] 已分配坐标 ${assigned} 个（手工坐标保持不变）`);
  reports.forEach((line) => console.log(`[canvas] ${line}`));
  console.log(`[canvas] 区域用量：${stats.join('　')}`);
  console.log('[canvas] 下一步：node canvas.mjs validate ' + file);
}

// ---------------------------------------------------------------------------
// validate / build / check
// ---------------------------------------------------------------------------

export function cmdValidate(file) {
  if (!file) fail('validate 需要 <canvas.json> 参数');
  const result = spawnSync(process.execPath, [VALIDATE_SCRIPT, file], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}

/** 无法获得模板时的统一提示：列出三种解决方式 */
function templateMissingMessage() {
  return [
    '无法获得 viewer 单体模板，构建终止。三种解决方式（任选其一）：',
    '  1. clone monopane 仓库并在其中运行 build（仓库内会自动构建模板）；',
    '  2. 用 --template <file> 指定本地模板文件（任意一份 viewer-template.html 均可）；',
    '  3. 检查网络后重试：首次构建会从 GitHub Release 下载模板并缓存，',
    '     也可用环境变量 MONOPANE_TEMPLATE_URL 换下载地址；离线环境可设 MONOPANE_OFFLINE=1 禁止下载。',
  ].join('\n');
}

/**
 * 读取代理环境变量的 key。Node 内置 fetch 不认这些变量（除非显式开启 NODE_USE_ENV_PROXY），
 * 经代理访问 GitHub 的环境下会直接连接超时；curl 则会自动使用它们。
 */
const PROXY_ENV_KEYS = [
  'HTTPS_PROXY',
  'https_proxy',
  'HTTP_PROXY',
  'http_proxy',
  'ALL_PROXY',
  'all_proxy',
];

/** 是否配置了代理环境变量 */
export function hasProxyEnv(env = process.env) {
  return PROXY_ENV_KEYS.some((key) => env[key]?.trim());
}

/** 把一次下载尝试的异常转成可读原因（undici 的 `fetch failed` 真正的错误码在 cause 里） */
function describeDownloadError(error, timeoutMs) {
  if (error?.name === 'AbortError') {
    return `超过 ${Math.round(timeoutMs / 1000)} 秒超时`;
  }
  if (!(error instanceof Error)) return String(error);
  const cause = typeof error.cause?.code === 'string' ? error.cause.code : undefined;
  return cause ? `${error.message}（${cause}）` : error.message;
}

/** 用 Node 内置 fetch 下载并返回正文 */
async function fetchText(url, timeoutMs, fetchImpl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { signal: controller.signal });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return await response.text();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 用系统 curl 下载并返回正文（跟随重定向；瞬时错误自动重试）。
 * curl 不存在时抛出 code 为 ENOENT 的错误，调用方据此跳过这一路。
 */
export function curlText(url, timeoutMs, execFileImpl = execFile) {
  return new Promise((resolve, reject) => {
    execFileImpl(
      'curl',
      [
        '--fail',
        '--silent',
        '--show-error',
        '--location',
        '--connect-timeout',
        '15',
        '--max-time',
        String(Math.max(1, Math.round(timeoutMs / 1000))),
        '--retry',
        '2',
        '--retry-delay',
        '1',
        url,
      ],
      { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
      (error, stdout) => {
        if (error) {
          const wrapped = new Error(
            `curl 退出码 ${error.code ?? '?'}：${String(error.message).trim()}`
          );
          wrapped.code = error.code;
          reject(wrapped);
          return;
        }
        resolve(stdout);
      }
    );
  });
}

/**
 * 下载 viewer 模板并写入缓存。body 必须包含数据占位标记，校验通过才落盘。
 * 失败（网络错误 / 超时 / 内容异常）时抛出带中文原因的 Error。
 *
 * 两条通路：Node 内置 fetch 与系统 curl，一条失败自动换另一条。
 *   - 配置了 HTTPS_PROXY 等代理变量、而 Node 未开启 NODE_USE_ENV_PROXY：fetch 不走代理，先用 curl；
 *   - 其余情况先用 fetch，失败再用 curl（curl 不存在则只有 fetch 一条）。
 * 测试里注入 fetchImpl 时默认不启用 curl（避免单测发起真实网络请求），需要时显式传 curlImpl。
 *
 * @returns 缓存文件路径
 */
export async function downloadTemplate({
  url = DEFAULT_TEMPLATE_URL,
  cacheFile = getCacheFile(),
  fetchImpl = globalThis.fetch,
  curlImpl,
  timeoutMs = DOWNLOAD_TIMEOUT_MS,
  env = process.env,
  log = () => {},
} = {}) {
  const useCurl = curlImpl === undefined ? fetchImpl === globalThis.fetch : !!curlImpl;
  const curlFirst = useCurl && hasProxyEnv(env) && env.NODE_USE_ENV_PROXY !== '1';
  const attempts = [];
  const runCurl = () => (curlImpl ? curlImpl(url, timeoutMs) : curlText(url, timeoutMs));
  if (curlFirst) attempts.push(['curl', runCurl]);
  attempts.push(['fetch', () => fetchText(url, timeoutMs, fetchImpl)]);
  if (useCurl && !curlFirst) attempts.push(['curl', runCurl]);

  let body;
  const failures = [];
  for (const [name, run] of attempts) {
    try {
      body = await run();
      break;
    } catch (error) {
      failures.push(`${name}：${describeDownloadError(error, timeoutMs)}`);
      // curl 不存在（ENOENT）时记下原因即可，后面的通路照常尝试
    }
  }
  if (body === undefined) {
    throw new Error(`模板下载失败（${url}）：${failures.join('；')}`);
  }
  if (failures.length > 0) {
    log(`下载通路切换：${failures.join('；')}`);
  }
  if (!body.includes(DATA_PLACEHOLDER)) {
    throw new Error(`下载的内容不是有效的 viewer 模板（缺少占位标记 ${DATA_PLACEHOLDER}）`);
  }
  mkdirSync(dirname(cacheFile), { recursive: true });
  writeFileSync(cacheFile, body, 'utf8');
  log(`模板已下载并缓存到：${cacheFile}`);
  return cacheFile;
}

/**
 * 解析 viewer 模板路径，顺序：
 *   (a) --template；(b) 环境变量 MONOPANE_TEMPLATE；(c) monopane 仓库内的模板；
 *   (d) 缓存 <cacheDir>/monopane/viewer-template.html；(e) 下载（可被 --no-download /
 *   MONOPANE_OFFLINE=1 跳过）。
 * 成功返回 { path, source }；无法获得模板返回 null（原因通过 log 输出）。
 */
export async function resolveTemplatePath({
  templateFlag,
  noDownload = false,
  repoRoot = tryFindRepoRoot(),
  fetchImpl = globalThis.fetch,
  curlImpl,
  env = process.env,
  log = () => {},
} = {}) {
  // (a) / (b)：显式指定的本地模板
  const explicit = [
    ['--template', templateFlag],
    ['环境变量 MONOPANE_TEMPLATE', env.MONOPANE_TEMPLATE?.trim() || undefined],
  ];
  for (const [source, candidate] of explicit) {
    if (!candidate) continue;
    if (!existsSync(candidate)) {
      throw new Error(`指定的模板不存在：${candidate}（来源：${source}）`);
    }
    return { path: resolve(candidate), source };
  }

  // (c) monopane 仓库内（仓库内模板缺失时由调用方决定是否走自动构建）
  if (repoRoot) {
    const inRepo = join(repoRoot, 'packages', 'app', 'public', 'viewer-template.html');
    if (existsSync(inRepo) && readFileSync(inRepo, 'utf8').includes(DATA_PLACEHOLDER)) {
      return { path: inRepo, source: 'repo' };
    }
  }

  const offline = noDownload || env.MONOPANE_OFFLINE === '1';

  // (d) 本地缓存
  const cacheFile = getCacheFile(env);
  if (existsSync(cacheFile)) {
    const cached = readFileSync(cacheFile, 'utf8');
    if (cached.includes(DATA_PLACEHOLDER)) {
      return { path: cacheFile, source: 'cache' };
    }
    log(`缓存模板缺失占位标记，忽略：${cacheFile}`);
  }

  // (e) 下载（离线模式跳过）
  if (offline) return null;
  const url = env.MONOPANE_TEMPLATE_URL?.trim() || DEFAULT_TEMPLATE_URL;
  try {
    const path = await downloadTemplate({ url, cacheFile, fetchImpl, curlImpl, env, log });
    return { path, source: 'download' };
  } catch (error) {
    log(error instanceof Error ? error.message : String(error));
    return null;
  }
}

export async function cmdBuild(file, outputArg, flags = {}) {
  if (!file) fail('build 需要 <canvas.json> 参数');
  const htmlPath = outputArg ? resolve(outputArg) : resolve(file).replace(/\.[^.]+$/, '.html');
  const repoRoot = tryFindRepoRoot();
  const envTemplate = process.env.MONOPANE_TEMPLATE?.trim();

  // 仓库内且未显式指定模板：沿用既有委托路径，画布 dist 校验 / 模板自动构建都在应用脚本里
  if (repoRoot && !flags.template && !envTemplate) {
    const buildScript = join(repoRoot, 'packages', 'app', 'scripts', 'build-standalone.mjs');
    const result = spawnSync(
      process.execPath,
      [buildScript, file, ...(outputArg ? [outputArg] : [])],
      { stdio: 'inherit' }
    );
    if (result.status !== 0) fail('构建失败（见上方日志）');
    console.log('[canvas] 构建完成，自动执行等价性核对...');
    process.exit(checkEquivalence(file, htmlPath) ? 0 : 1);
  }

  // 仓库外：与编辑器导入、仓库内委托路径保持同一底线——只要求结构可用（loadDoc）。
  // 深度布局校验是 Skill 交付时的门槛（validate 命令），这里只提示不阻塞：
  // 编辑器里自由拖拽后导出的画布通常不在网格上，仍然应当能构建离线 HTML。
  const deep = spawnSync(process.execPath, [VALIDATE_SCRIPT, file], { stdio: 'ignore' });
  if ((deep.status ?? 1) !== 0) {
    console.log(
      '[canvas] 提示：该画布未通过深度布局校验（不影响构建）；查看问题清单请执行 validate。'
    );
  }

  let resolved;
  try {
    resolved = await resolveTemplatePath({
      templateFlag: flags.template,
      noDownload: flags.noDownload,
      repoRoot,
      log: (message) => console.log(`[canvas] ${message}`),
    });
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  if (!resolved) fail(templateMissingMessage());

  const template = readFileSync(resolved.path, 'utf8');
  if (!template.includes(DATA_PLACEHOLDER)) {
    fail(
      `模板格式异常：${resolved.path} 中找不到占位标记 ${DATA_PLACEHOLDER}，` +
        '请改用 --template 指定有效模板或删除缓存后重试'
    );
  }

  const doc = loadDoc(file);
  const canvasData = {
    schemaVersion: doc.schemaVersion ?? '1.1',
    nodes: doc.nodes,
    edges: doc.edges ?? [],
  };
  const html = injectCanvasData(template, canvasData);
  if (html.includes(DATA_PLACEHOLDER)) {
    fail('数据注入失败：产物中仍残留占位符 ' + DATA_PLACEHOLDER);
  }
  writeFileSync(htmlPath, html, 'utf8');
  console.log(
    `[canvas] 已生成 ${htmlPath}（模板来源：${resolved.source}，${(html.length / 1024).toFixed(
      0
    )} KB）`
  );

  console.log('[canvas] 构建完成，自动执行等价性核对...');
  process.exit(checkEquivalence(file, htmlPath) ? 0 : 1);
}

export function checkEquivalence(file, htmlPath) {
  const input = loadDoc(file);
  const expectedNodes = input.nodes;
  const expectedEdges = input.edges ?? [];

  if (!existsSync(htmlPath)) fail(`HTML 产物不存在：${htmlPath}`);
  const html = readFileSync(htmlPath, 'utf8');
  const injectedRaw = extractInjectedData(html);
  if (!injectedRaw) {
    fail(`等价性核对失败：${htmlPath} 中找不到 window.__CANVAS_DATA__ 注入数据（注入可能失败）`);
  }
  let injected;
  try {
    injected = JSON.parse(injectedRaw);
  } catch (error) {
    fail(`等价性核对失败：注入数据不是合法 JSON（${error.message}）`);
  }

  const problems = [];
  const compare = (label, expected, actual) => {
    if (documentsEquivalent(expected, actual)) return;
    problems.push(label);
    if (!Array.isArray(expected) || !Array.isArray(actual)) {
      problems.push(`  ${label} 结构异常`);
      return;
    }
    if (expected.length !== actual.length) {
      problems.push(`  ${label} 数量不一致：JSON ${expected.length} vs HTML ${actual.length}`);
    }
    const byId = new Map(actual.filter((item) => item && item.id).map((item) => [item.id, item]));
    for (const item of expected) {
      if (!item?.id) continue;
      const mirror = byId.get(item.id);
      if (!mirror) {
        problems.push(`  ${label} 缺少：${item.id}`);
      } else if (!documentsEquivalent(item, mirror)) {
        problems.push(`  ${label} 内容不一致：${item.id}`);
      }
    }
  };
  compare('节点', expectedNodes, injected.nodes);
  compare('连线', expectedEdges, injected.edges ?? []);

  const size = (html.length / 1024).toFixed(0);
  if (html.length < 100 * 1024) {
    problems.push(`  HTML 体积 ${size} KB 明显偏小，可能模板未内联完整`);
  }

  console.log(
    `[canvas] 产物：${htmlPath}（${size} KB，节点 ${injected.nodes?.length ?? '?'} + 连线 ${
      injected.edges?.length ?? '?'
    }）`
  );
  if (problems.length) {
    console.error('[canvas] 等价性核对未通过：');
    problems.forEach((p) => console.error(`[canvas] ${p}`));
    return false;
  }
  console.log('[canvas] 等价性核对通过：HTML 注入数据与 JSON 完全一致');
  return true;
}

export function cmdCheck(file, htmlPath) {
  if (!file || !htmlPath) fail('check 需要 <canvas.json> <output.html> 两个参数');
  process.exit(checkEquivalence(file, htmlPath) ? 0 : 1);
}

// ---------------------------------------------------------------------------

export async function main(argv = process.argv.slice(2)) {
  const [command, ...args] = argv;
  switch (command) {
    case 'init':
      cmdInit(args);
      break;
    case 'layout':
      cmdLayout(args[0]);
      break;
    case 'validate':
      cmdValidate(args[0]);
      break;
    case 'build': {
      const positional = [];
      let templateFlag;
      let noDownload = false;
      for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === '--template' || arg.startsWith('--template=')) {
          templateFlag = arg === '--template' ? args[++i] : arg.slice('--template='.length);
          if (!templateFlag) fail('--template 需要文件路径参数');
        } else if (arg === '--no-download') {
          noDownload = true;
        } else if (arg.startsWith('--')) {
          fail(`build 无法识别的参数：${arg}`);
        } else {
          positional.push(arg);
        }
      }
      await cmdBuild(positional[0], positional[1], { template: templateFlag, noDownload });
      break;
    }
    case 'check':
      cmdCheck(args[0], args[1]);
      break;
    case 'help':
    case undefined:
      console.log(usage());
      break;
    default:
      fail(`未知命令「${command}」\n\n${usage()}`);
  }
}

/**
 * 仅在直接执行本脚本时进入 CLI（作为模块被导入时不产生副作用，便于测试）。
 * 两侧都取 realpath 比较：macOS 的临时目录（/var → /private/var）等符号链接
 * 会让 argv[1] 与 import.meta.url 的字面路径不一致。
 */
const IS_MAIN = (() => {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (IS_MAIN) {
  await main();
}
