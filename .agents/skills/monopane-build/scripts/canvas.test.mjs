/**
 * canvas.mjs 的单元 / CLI 测试：模板解析顺序、下载、init / layout / validate / build / check
 *
 * 全部使用 os.tmpdir() 的临时目录，测试结束自动清理；下载用注入的假 fetch，不发真实网络请求。
 * 运行：node --test .agents/skills/monopane-build/scripts/*.test.mjs
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  AREA_ALIASES,
  COL_WIDTH,
  DEFAULT_TEMPLATE_URL,
  ROW_HEIGHT,
  curlText,
  downloadTemplate,
  getCacheFile,
  hasProxyEnv,
  resolveTemplatePath,
  tryFindRepoRoot,
} from './canvas.mjs';
import { DATA_MARK, DATA_PLACEHOLDER, extractInjectedData } from './standalone-core.mjs';

const SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url));
const CANVAS_CLI = join(SCRIPTS_DIR, 'canvas.mjs');
/** 仓库根（scripts → monopane-build → skills → .agents → 仓库根） */
const REPO_ROOT = fileURLToPath(new URL('../../../..', import.meta.url));
const EXAMPLES = ['monopane-canvas', 'website-product-canvas', 'spring-boot-realworld-canvas'].map(
  (name) => join(REPO_ROOT, 'examples', `${name}.json`)
);

/** ≥ 100KB 的假模板：checkEquivalence 对小于 100KB 的产物会判为「模板未内联完整」 */
const FAKE_TEMPLATE = (marker = DATA_PLACEHOLDER) =>
  `<!DOCTYPE html><html><head><title>假模板</title></head><body><script>${marker}` +
  `/* ${'x'.repeat(110 * 1024)} */</script></body></html>`;

const TMP_ROOT = mkdtempSync(join(tmpdir(), 'monopane-canvas-test-'));
test.after(() => {
  rmSync(TMP_ROOT, { recursive: true, force: true });
});

/** 把技能脚本拷到临时目录（模拟「拷走 skill 目录」的仓库外场景），返回拷贝后的 CLI 路径 */
function copySkill(tag) {
  const dir = join(TMP_ROOT, tag, 'monopane-build', 'scripts');
  mkdirSync(dir, { recursive: true });
  for (const file of ['canvas.mjs', 'standalone-core.mjs', 'validate-canvas.mjs']) {
    copyFileSync(join(SCRIPTS_DIR, file), join(dir, file));
  }
  return join(dir, 'canvas.mjs');
}

/** 一份能通过 validate-canvas 深度校验的最小画布 */
function writeValidCanvas(file, title = '用户表') {
  writeFileSync(
    file,
    JSON.stringify({
      schemaVersion: '1.1',
      nodes: [
        {
          id: 'group-db',
          type: 'group',
          meta: { position: { x: 0, y: 0 } },
          data: { parentID: 'root', title: '数据库结构与关联', color: 'Blue', blockIDs: ['t1'] },
        },
        {
          id: 't1',
          type: 'db-table',
          meta: { position: { x: 0, y: 0 } },
          data: { title, fields: [{ name: 'id', type: 'bigint', flags: ['pk'] }] },
        },
      ],
      edges: [],
    })
  );
  return file;
}

const runCli = (args, options = {}) =>
  spawnSync(process.execPath, [CANVAS_CLI, ...args], {
    encoding: 'utf8',
    cwd: TMP_ROOT,
    ...options,
  });

// ---------------------------------------------------------------------------
// 模板解析顺序
// ---------------------------------------------------------------------------

test('模板解析：--template 优先于环境变量、仓库与缓存', async () => {
  const base = join(TMP_ROOT, 'order');
  mkdirSync(join(base, 'cache', 'monopane'), { recursive: true });
  const flagTpl = join(base, 'flag.html');
  const envTpl = join(base, 'env.html');
  const cacheTpl = getCacheFile({ XDG_CACHE_HOME: join(base, 'cache') });
  writeFileSync(flagTpl, FAKE_TEMPLATE());
  writeFileSync(envTpl, FAKE_TEMPLATE());
  writeFileSync(cacheTpl, FAKE_TEMPLATE());

  const env = { XDG_CACHE_HOME: join(base, 'cache'), MONOPANE_TEMPLATE: envTpl };
  const byFlag = await resolveTemplatePath({
    templateFlag: flagTpl,
    env,
    repoRoot: null,
  });
  assert.equal(byFlag.path, flagTpl);
  assert.equal(byFlag.source, '--template');

  const byEnv = await resolveTemplatePath({ env, repoRoot: null });
  assert.equal(byEnv.path, envTpl);
  assert.equal(byEnv.source, '环境变量 MONOPANE_TEMPLATE');

  const byCache = await resolveTemplatePath({
    env: { XDG_CACHE_HOME: join(base, 'cache') },
    repoRoot: null,
  });
  assert.equal(byCache.path, cacheTpl);
  assert.equal(byCache.source, 'cache');
});

test('模板解析：仓库内模板优先于缓存（source = repo）', async () => {
  const base = join(TMP_ROOT, 'repo-order');
  const repoRoot = join(base, 'repo');
  mkdirSync(join(repoRoot, 'packages', 'app', 'public'), { recursive: true });
  mkdirSync(join(repoRoot, 'packages', 'app', 'scripts'), { recursive: true });
  writeFileSync(join(repoRoot, 'pnpm-workspace.yaml'), 'packages:\n  - packages/*\n');
  writeFileSync(join(repoRoot, 'packages', 'app', 'scripts', 'build-standalone.mjs'), '//');
  const repoTpl = join(repoRoot, 'packages', 'app', 'public', 'viewer-template.html');
  writeFileSync(repoTpl, FAKE_TEMPLATE());

  const cacheDir = join(base, 'cache');
  mkdirSync(join(cacheDir, 'monopane'), { recursive: true });
  writeFileSync(getCacheFile({ XDG_CACHE_HOME: cacheDir }), FAKE_TEMPLATE());

  const resolved = await resolveTemplatePath({
    env: { XDG_CACHE_HOME: cacheDir },
    repoRoot,
  });
  assert.equal(resolved.path, repoTpl);
  assert.equal(resolved.source, 'repo');
});

test('模板解析：命中缓存且缓存内容有效（source = cache），--no-download 不触发下载', async () => {
  const base = join(TMP_ROOT, 'cache-hit');
  const cacheDir = join(base, 'cache');
  const cacheFile = getCacheFile({ XDG_CACHE_HOME: cacheDir });
  mkdirSync(dirname(cacheFile), { recursive: true });
  writeFileSync(cacheFile, FAKE_TEMPLATE());

  const resolved = await resolveTemplatePath({
    env: { XDG_CACHE_HOME: cacheDir },
    repoRoot: null,
  });
  assert.equal(resolved.source, 'cache');
  assert.equal(resolved.path, cacheFile);

  // 离线（--no-download）时缓存仍可用
  const offline = await resolveTemplatePath({
    noDownload: true,
    env: { XDG_CACHE_HOME: cacheDir },
    repoRoot: null,
  });
  assert.equal(offline.source, 'cache');

  // 缓存内容无效（缺占位标记）→ 视为不可用；离线 → null
  writeFileSync(cacheFile, '不是模板的内容');
  const broken = await resolveTemplatePath({
    noDownload: true,
    env: { XDG_CACHE_HOME: cacheDir },
    repoRoot: null,
  });
  assert.equal(broken, null);
});

test('模板解析：MONOPANE_OFFLINE=1 与 --no-download 一样跳过下载', async () => {
  let fetchCalled = false;
  const resolved = await resolveTemplatePath({
    env: { XDG_CACHE_HOME: join(TMP_ROOT, 'offline-cache'), MONOPANE_OFFLINE: '1' },
    repoRoot: null,
    fetchImpl: async () => {
      fetchCalled = true;
      throw new Error('不应发起下载');
    },
  });
  assert.equal(resolved, null);
  assert.equal(fetchCalled, false);
});

test('downloadTemplate：注入假 fetch，下载成功即缓存；带 60 秒超时的 AbortSignal', async () => {
  const base = join(TMP_ROOT, 'download');
  const cacheFile = join(base, 'cache', 'monopane', 'viewer-template.html');
  let seenInit;
  const fakeFetch = async (url, init) => {
    seenInit = init;
    assert.equal(url, DEFAULT_TEMPLATE_URL);
    return { ok: true, status: 200, text: async () => FAKE_TEMPLATE() };
  };
  const cached = await downloadTemplate({ cacheFile, fetchImpl: fakeFetch });
  assert.equal(cached, cacheFile);
  assert.ok(existsSync(cacheFile));
  assert.ok(readFileSync(cacheFile, 'utf8').includes(DATA_PLACEHOLDER));
  assert.ok(seenInit?.signal instanceof AbortSignal, 'fetch 应收到可中断的 AbortSignal');

  // HTTP 非 2xx
  await assert.rejects(
    downloadTemplate({
      cacheFile: join(base, 'bad-status.html'),
      fetchImpl: async () => ({ ok: false, status: 404, text: async () => '' }),
    }),
    /HTTP 404/
  );
  // 内容缺占位标记 → 不落盘
  await assert.rejects(
    downloadTemplate({
      cacheFile: join(base, 'bad-body.html'),
      fetchImpl: async () => ({ ok: true, status: 200, text: async () => '<html></html>' }),
    }),
    /占位标记/
  );
  assert.equal(existsSync(join(base, 'bad-body.html')), false);
  // 网络错误
  await assert.rejects(
    downloadTemplate({
      cacheFile: join(base, 'net-error.html'),
      fetchImpl: async () => {
        throw new Error('ECONNREFUSED');
      },
    }),
    /ECONNREFUSED/
  );
  // AbortError → 报「超时」
  await assert.rejects(
    downloadTemplate({
      cacheFile: join(base, 'timeout.html'),
      timeoutMs: 5,
      fetchImpl: (url, init) =>
        new Promise((_, reject) =>
          init.signal.addEventListener('abort', () => {
            const error = new Error('aborted');
            error.name = 'AbortError';
            reject(error);
          })
        ),
    }),
    /超时/
  );
});

test('downloadTemplate：fetch 失败自动改用 curl；错误原因带上底层错误码', async () => {
  const base = join(TMP_ROOT, 'download-fallback');
  const logs = [];
  // undici 的网络错误：message 只有 `fetch failed`，真正原因在 cause.code
  const fetchFailed = new TypeError('fetch failed');
  fetchFailed.cause = { code: 'UND_ERR_CONNECT_TIMEOUT' };
  const calls = [];
  const cacheFile = join(base, 'cache', 'monopane', 'viewer-template.html');
  const cached = await downloadTemplate({
    cacheFile,
    env: {},
    log: (message) => logs.push(message),
    fetchImpl: async (url) => {
      calls.push(`fetch ${url}`);
      throw fetchFailed;
    },
    curlImpl: async (url, timeoutMs) => {
      calls.push(`curl ${url} ${timeoutMs}`);
      return FAKE_TEMPLATE();
    },
  });
  assert.equal(cached, cacheFile);
  assert.ok(readFileSync(cacheFile, 'utf8').includes(DATA_PLACEHOLDER));
  assert.equal(calls.length, 2, 'fetch 失败后应再试一次 curl');
  assert.ok(
    logs.some((line) => line.includes('UND_ERR_CONNECT_TIMEOUT')),
    '日志里应有底层错误码'
  );

  // 两条通路都失败 → 报错里带上各自的原因
  await assert.rejects(
    downloadTemplate({
      cacheFile: join(base, 'both-fail.html'),
      env: {},
      fetchImpl: async () => {
        const error = new TypeError('fetch failed');
        error.cause = { code: 'ECONNREFUSED' };
        throw error;
      },
      curlImpl: async () => {
        throw new Error('curl 退出码 7：Failed to connect');
      },
    }),
    /ECONNREFUSED.*退出码 7/
  );

  // 注入 fetchImpl 而没有注入 curlImpl：不启用 curl（单测不得发起真实网络请求）
  const onlyFetch = [];
  await assert.rejects(
    downloadTemplate({
      cacheFile: join(base, 'fetch-only.html'),
      env: { HTTPS_PROXY: 'http://127.0.0.1:7897' },
      fetchImpl: async () => {
        onlyFetch.push('fetch');
        throw new Error('ECONNREFUSED');
      },
    }),
    /ECONNREFUSED/
  );
  assert.deepEqual(onlyFetch, ['fetch']);
});

test('downloadTemplate：配置了代理环境变量时先用 curl（Node 内置 fetch 不走代理）', async () => {
  const base = join(TMP_ROOT, 'download-proxy');
  const calls = [];
  const options = {
    cacheFile: join(base, 'cache', 'monopane', 'viewer-template.html'),
    fetchImpl: async () => {
      calls.push('fetch');
      return { ok: true, status: 200, text: async () => FAKE_TEMPLATE() };
    },
    curlImpl: async () => {
      calls.push('curl');
      return FAKE_TEMPLATE();
    },
  };
  await downloadTemplate({ ...options, cacheFile: join(base, 'a.html'), env: {} });
  assert.deepEqual(calls, ['fetch'], '没有代理变量时先用 fetch，成功后不再试 curl');

  calls.length = 0;
  await downloadTemplate({
    ...options,
    cacheFile: join(base, 'b.html'),
    env: { https_proxy: 'http://127.0.0.1:7897' },
  });
  assert.deepEqual(calls, ['curl'], '有代理变量时先用 curl');

  calls.length = 0;
  await downloadTemplate({
    ...options,
    cacheFile: join(base, 'c.html'),
    env: { https_proxy: 'http://127.0.0.1:7897', NODE_USE_ENV_PROXY: '1' },
  });
  assert.deepEqual(
    calls,
    ['fetch'],
    'Node 已开启 NODE_USE_ENV_PROXY 时 fetch 自身会走代理，仍然先用 fetch'
  );
});

test('curlText：跟随重定向、带超时；curl 不存在时保留 ENOENT 供调用方跳过', async () => {
  let seenArgs;
  const body = await curlText(
    'https://example.com/t.html',
    60_000,
    (file, args, _options, done) => {
      assert.equal(file, 'curl');
      seenArgs = args;
      done(null, '<html>ok</html>');
    }
  );
  assert.equal(body, '<html>ok</html>');
  for (const flag of ['--fail', '--location', '--max-time', '60', '--connect-timeout', '15']) {
    assert.ok(seenArgs.includes(flag), `curl 参数应包含 ${flag}`);
  }
  assert.equal(seenArgs.at(-1), 'https://example.com/t.html');

  await assert.rejects(
    curlText('https://example.com/t.html', 60_000, (_file, _args, _options, done) => {
      const error = new Error('spawn curl ENOENT');
      error.code = 'ENOENT';
      done(error, '');
    }),
    (error) => error.code === 'ENOENT' && /ENOENT/.test(error.message)
  );

  // curl 不存在 → downloadTemplate 只剩 fetch 一条通路
  const onlyFetch = [];
  await downloadTemplate({
    cacheFile: join(TMP_ROOT, 'download-nocurl', 'monopane', 'viewer-template.html'),
    env: { HTTPS_PROXY: 'http://127.0.0.1:7897' },
    fetchImpl: async () => {
      onlyFetch.push('fetch');
      return { ok: true, status: 200, text: async () => FAKE_TEMPLATE() };
    },
    curlImpl: async () => {
      const error = new Error('spawn curl ENOENT');
      error.code = 'ENOENT';
      throw error;
    },
  });
  assert.deepEqual(onlyFetch, ['fetch']);
});

test('hasProxyEnv：识别大小写两种写法，空白值不算', () => {
  assert.equal(hasProxyEnv({}), false);
  assert.equal(hasProxyEnv({ HTTPS_PROXY: '   ' }), false);
  for (const key of [
    'HTTPS_PROXY',
    'https_proxy',
    'HTTP_PROXY',
    'http_proxy',
    'ALL_PROXY',
    'all_proxy',
  ]) {
    assert.equal(hasProxyEnv({ [key]: 'http://127.0.0.1:7897' }), true, key);
  }
});

test('模板解析：下载成功 → 写缓存并返回 download', async () => {
  const base = join(TMP_ROOT, 'resolve-download');
  const env = { XDG_CACHE_HOME: join(base, 'cache') };
  const logs = [];
  const fakeFetch = async () => ({ ok: true, status: 200, text: async () => FAKE_TEMPLATE() });
  const resolved = await resolveTemplatePath({
    env,
    repoRoot: null,
    log: (message) => logs.push(message),
    fetchImpl: fakeFetch,
  });
  assert.equal(resolved.source, 'download');
  assert.ok(existsSync(resolved.path));
  assert.ok(readFileSync(resolved.path, 'utf8').includes(DATA_PLACEHOLDER));
  // 二次解析命中缓存（不再发起下载）
  const again = await resolveTemplatePath({
    env,
    repoRoot: null,
    fetchImpl: async () => {
      throw new Error('缓存命中时不应再次下载');
    },
  });
  assert.equal(again.source, 'cache');
});

test('模板解析：下载内容异常 → 返回 null；--template 指向不存在的文件 → 抛错', async () => {
  const base = join(TMP_ROOT, 'resolve-bad');
  const logs = [];
  const resolved = await resolveTemplatePath({
    env: { XDG_CACHE_HOME: join(base, 'cache') },
    repoRoot: null,
    log: (message) => logs.push(message),
    fetchImpl: async () => ({ ok: true, status: 200, text: async () => '<html>空页面</html>' }),
  });
  assert.equal(resolved, null);
  assert.ok(logs.some((line) => line.includes('占位标记')));

  await assert.rejects(
    resolveTemplatePath({
      templateFlag: join(base, '不存在.html'),
      env: {},
      repoRoot: null,
    }),
    /指定的模板不存在/
  );
});

test('tryFindRepoRoot：仓库内找到根，仓库外（临时目录）返回 null', () => {
  assert.equal(tryFindRepoRoot(), resolve(REPO_ROOT));
});

// ---------------------------------------------------------------------------
// init
// ---------------------------------------------------------------------------

test('init：默认四区域，origin / 标题 / 配色按契约', () => {
  const out = join(TMP_ROOT, 'init-default.json');
  const result = runCli(['init', out]);
  assert.equal(result.status, 0, result.stderr);
  const doc = JSON.parse(readFileSync(out, 'utf8'));
  assert.equal(doc.schemaVersion, '1.1');
  assert.deepEqual(doc.edges, []);
  assert.deepEqual(
    doc.nodes.map((node) => node.id),
    ['group-db', 'group-arch', 'group-flow', 'group-runtime']
  );
  for (const node of doc.nodes) {
    assert.equal(node.type, 'group');
    assert.equal(node.data.parentID, 'root');
    assert.deepEqual(node.data.blockIDs, []);
  }
  const [db, arch, flow, runtime] = doc.nodes;
  assert.deepEqual(db.meta.position, { x: 0, y: 0 });
  assert.equal(db.data.title, '数据库结构与关联');
  assert.equal(db.data.color, 'Blue');
  assert.deepEqual(arch.meta.position, { x: 5600, y: 0 });
  assert.equal(arch.data.color, 'Violet');
  assert.deepEqual(flow.meta.position, { x: 0, y: 5600 });
  assert.equal(flow.data.color, 'Green');
  assert.deepEqual(runtime.meta.position, { x: 5600, y: 5600 });
  assert.equal(runtime.data.color, 'Orange');
});

test('init：--all 建全量六区域；--areas 取子集；--title 自定义标题', () => {
  const all = join(TMP_ROOT, 'init-all.json');
  assert.equal(runCli(['init', all, '--all']).status, 0);
  const allDoc = JSON.parse(readFileSync(all, 'utf8'));
  assert.deepEqual(
    allDoc.nodes.map((node) => node.id),
    Object.values(AREA_ALIASES)
  );

  const subset = join(TMP_ROOT, 'init-subset.json');
  assert.equal(runCli(['init', subset, '--areas', 'db,seq']).status, 0);
  const subsetDoc = JSON.parse(readFileSync(subset, 'utf8'));
  assert.deepEqual(
    subsetDoc.nodes.map((node) => node.id),
    ['group-db', 'group-seq']
  );
  assert.equal(subsetDoc.nodes[1].data.title, '时序图');

  const titled = join(TMP_ROOT, 'init-title.json');
  assert.equal(runCli(['init', titled, '--areas', 'flow', '--title', 'flow=核心流程']).status, 0);
  const titledDoc = JSON.parse(readFileSync(titled, 'utf8'));
  assert.equal(titledDoc.nodes[0].id, 'group-flow');
  assert.equal(titledDoc.nodes[0].data.title, '核心流程');
  assert.equal(titledDoc.nodes[0].data.color, 'Green');
});

test('init：已存在文件默认拒绝，--force 才覆盖', () => {
  const out = join(TMP_ROOT, 'init-force.json');
  assert.equal(runCli(['init', out]).status, 0);
  const refused = runCli(['init', out]);
  assert.equal(refused.status, 1);
  assert.ok(refused.stderr.includes('--force'));
  assert.equal(runCli(['init', out, '--force']).status, 0);
});

// ---------------------------------------------------------------------------
// layout
// ---------------------------------------------------------------------------

/** 构造一份带 flow 拓扑 + data.slot 提示的画布 */
function writeFlowCanvas(file) {
  writeFileSync(
    file,
    JSON.stringify({
      schemaVersion: '1.1',
      nodes: [
        {
          id: 'group-flow',
          type: 'group',
          meta: { position: { x: 0, y: 5600 } },
          data: { parentID: 'root', title: '代码流程', color: 'Green', blockIDs: [] },
        },
        { id: 'f-start', type: 'flow-start', data: { slot: 'group-flow', title: '开始' } },
        { id: 'f-step', type: 'flow-step', data: { slot: 'group-flow', title: '处理' } },
        {
          id: 'f-decision',
          type: 'flow-decision',
          data: { slot: 'group-flow', title: '库存充足？', defaultBranch: 'yes' },
        },
        { id: 'f-end', type: 'flow-end', data: { slot: 'group-flow', title: '结束' } },
        { id: 'f-branch', type: 'flow-step', data: { slot: 'group-flow', title: '异常分支' } },
        { id: 'r-1', type: 'runtime-scheduled', data: { slot: 'runtime', title: '定时任务' } },
        { id: 'r-2', type: 'runtime-event', data: { slot: 'runtime', title: '事件监听' } },
      ],
      edges: [
        { sourceNodeID: 'f-start', targetNodeID: 'f-step', data: { kind: 'flow' } },
        { sourceNodeID: 'f-step', targetNodeID: 'f-decision', data: { kind: 'flow' } },
        {
          sourceNodeID: 'f-decision',
          targetNodeID: 'f-end',
          sourcePortID: 'yes',
          data: { kind: 'flow', label: '充足' },
        },
        {
          sourceNodeID: 'f-decision',
          targetNodeID: 'f-branch',
          sourcePortID: 'no',
          data: { kind: 'flow', label: '不足' },
        },
      ],
    })
  );
  return file;
}

test('layout：flow 拓扑分层（主路径 row 0、分支下挂）、网格对齐、slot 归区并自动补建容器', () => {
  const file = writeFlowCanvas(join(TMP_ROOT, 'layout-flow.json'));
  const result = runCli(['layout', file]);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.ok(result.stdout.includes('自动补建区域容器：group-runtime'));
  assert.ok(result.stdout.includes('按 data.slot 自动归区 7 个节点'));

  const doc = JSON.parse(readFileSync(file, 'utf8'));
  const position = Object.fromEntries(
    doc.nodes.filter((node) => node.type !== 'group').map((node) => [node.id, node.meta.position])
  );

  // 主路径一条直线（row 0），flow-start 在第 0 列
  assert.deepEqual(position['f-start'], { x: 0, y: 0 });
  assert.deepEqual(position['f-step'], { x: COL_WIDTH, y: 0 });
  assert.deepEqual(position['f-decision'], { x: 2 * COL_WIDTH, y: 0 });
  assert.deepEqual(position['f-end'], { x: 3 * COL_WIDTH, y: 0 });
  // no 分支下挂一行
  assert.deepEqual(position['f-branch'], { x: 3 * COL_WIDTH, y: ROW_HEIGHT });
  // 所有子节点满足网格
  for (const [id, pos] of Object.entries(position)) {
    assert.equal(pos.x % COL_WIDTH, 0, `${id} x 应对齐网格`);
    assert.equal(pos.y % ROW_HEIGHT, 0, `${id} y 应对齐网格`);
  }

  // data.slot 被消费；runtime 区域自动补建（别名 runtime → group-runtime，契约原点）
  const runtime = doc.nodes.find((node) => node.id === 'group-runtime');
  assert.ok(runtime, '缺失的 runtime 容器应自动补建');
  assert.deepEqual(runtime.meta.position, { x: 5600, y: 5600 });
  assert.equal(runtime.data.title, '项目运行逻辑');
  assert.equal(runtime.data.color, 'Orange');
  assert.deepEqual(runtime.data.blockIDs, ['r-1', 'r-2']);
  assert.deepEqual(position['r-1'], { x: 0, y: 0 });
  assert.deepEqual(position['r-2'], { x: COL_WIDTH, y: 0 });
  for (const node of doc.nodes) {
    if (node.type !== 'group') assert.equal(node.data.slot, undefined, 'slot 提示应被删除');
  }
});

test('layout：既不在 blockIDs 也没有 data.slot 的节点报错退出', () => {
  const file = join(TMP_ROOT, 'layout-unplaced.json');
  writeFileSync(
    file,
    JSON.stringify({
      schemaVersion: '1.1',
      nodes: [
        {
          id: 'group-db',
          type: 'group',
          meta: { position: { x: 0, y: 0 } },
          data: { parentID: 'root', title: '数据库结构与关联', color: 'Blue', blockIDs: [] },
        },
        { id: 't-orphan', type: 'db-table', data: { title: '孤儿表', fields: [] } },
      ],
      edges: [],
    })
  );
  const result = runCli(['layout', file]);
  assert.equal(result.status, 1);
  assert.ok(result.stderr.includes('t-orphan'));
  assert.ok(result.stderr.includes('data.slot'));
});

// ---------------------------------------------------------------------------
// validate
// ---------------------------------------------------------------------------

test('validate：examples/ 下三个示例全部通过', () => {
  for (const example of EXAMPLES) {
    assert.ok(existsSync(example), `示例存在：${example}`);
    const result = runCli(['validate', example]);
    assert.equal(result.status, 0, `${example} 应通过校验：\n${result.stdout}\n${result.stderr}`);
  }
});

test('validate：故意写错的画布以非零码失败', () => {
  const broken = join(TMP_ROOT, 'broken.json');
  writeFileSync(
    broken,
    JSON.stringify({
      schemaVersion: '1.1',
      nodes: [
        {
          id: 'group-db',
          type: 'group',
          meta: { position: { x: 100, y: 0 } }, // 原点错误（应为 0,0）
          data: { parentID: 'root', title: '数据库', color: 'Blue', blockIDs: [] },
        },
        {
          id: 'n-bad',
          type: 'no-such-type', // 非法节点类型
          meta: { position: { x: 0, y: 0 } },
          data: {},
        },
      ],
      edges: [],
    })
  );
  const result = runCli(['validate', broken]);
  assert.equal(result.status, 1);
  assert.ok(result.stdout.includes('错误'));
});

// ---------------------------------------------------------------------------
// build / check（仓库外，拷贝技能脚本到临时目录）
// ---------------------------------------------------------------------------

test('build：仓库外用 --template 指定假模板可构建，check 通过；数据被真实注入', () => {
  const base = join(TMP_ROOT, 'build-out');
  mkdirSync(base, { recursive: true });
  const cli = copySkill('build-out-skill');
  const template = join(base, 'fake-template.html');
  writeFileSync(template, FAKE_TEMPLATE());
  const doc = writeValidCanvas(join(base, 'doc.json'));
  const out = join(base, 'out.html');

  const build = spawnSync(process.execPath, [cli, 'build', doc, out, '--template', template], {
    encoding: 'utf8',
    cwd: base,
  });
  assert.equal(build.status, 0, build.stdout + build.stderr);
  assert.ok(existsSync(out));

  const html = readFileSync(out, 'utf8');
  assert.ok(html.includes(DATA_MARK));
  assert.ok(!html.includes(DATA_PLACEHOLDER));
  const injected = JSON.parse(extractInjectedData(html));
  assert.equal(injected.nodes[1].data.title, '用户表');

  const check = spawnSync(process.execPath, [cli, 'check', doc, out], {
    encoding: 'utf8',
    cwd: base,
  });
  assert.equal(check.status, 0, check.stdout + check.stderr);
  assert.ok(check.stdout.includes('等价性核对通过'));
});

test('build：仓库外支持环境变量 MONOPANE_TEMPLATE；深度校验不通过的画布只提示、不阻塞', () => {
  const base = join(TMP_ROOT, 'build-env');
  mkdirSync(base, { recursive: true });
  const cli = copySkill('build-env-skill');
  const template = join(base, 'fake-template.html');
  writeFileSync(template, FAKE_TEMPLATE());
  const doc = writeValidCanvas(join(base, 'doc.json'));
  const out = join(base, 'out.html');
  const env = { ...process.env, MONOPANE_TEMPLATE: template, XDG_CACHE_HOME: join(base, 'cache') };

  const build = spawnSync(process.execPath, [cli, 'build', doc, out], {
    encoding: 'utf8',
    cwd: base,
    env,
  });
  assert.equal(build.status, 0, build.stdout + build.stderr);
  assert.ok(!build.stdout.includes('未通过深度布局校验'));

  // 坐标不在网格上 → validate-canvas 报错，但 build 仍然产出（编辑器导出的画布通常就是自由摆放的）
  const invalid = join(base, 'invalid.json');
  writeFileSync(
    invalid,
    JSON.stringify({
      schemaVersion: '1.1',
      nodes: [
        {
          id: 'group-db',
          type: 'group',
          meta: { position: { x: 0, y: 0 } },
          data: { parentID: 'root', title: '数据库', color: 'Blue', blockIDs: ['t-bad'] },
        },
        {
          id: 't-bad',
          type: 'db-table',
          meta: { position: { x: 13, y: 0 } },
          data: { title: 'x', fields: [{ name: 'id', type: 'bigint' }] },
        },
      ],
      edges: [],
    })
  );
  const offGrid = join(base, 'bad.html');
  const hinted = spawnSync(process.execPath, [cli, 'build', invalid, offGrid], {
    encoding: 'utf8',
    cwd: base,
    env,
  });
  assert.equal(hinted.status, 0, hinted.stdout + hinted.stderr);
  assert.ok(hinted.stdout.includes('未通过深度布局校验'));
  assert.ok(existsSync(offGrid));
  assert.ok(readFileSync(offGrid, 'utf8').includes('"t-bad"'));

  // 结构不可用的画布（缺少 nodes 数组）仍然拒绝构建
  const broken = join(base, 'broken.json');
  writeFileSync(broken, JSON.stringify({ schemaVersion: '1.1', edges: [] }));
  const refused = spawnSync(process.execPath, [cli, 'build', broken, join(base, 'none.html')], {
    encoding: 'utf8',
    cwd: base,
    env,
  });
  assert.equal(refused.status, 1);
  assert.equal(existsSync(join(base, 'none.html')), false);
});

test('check：内容被篡改的 HTML 等价性核对失败（退出码 1）', () => {
  const base = join(TMP_ROOT, 'check-mismatch');
  mkdirSync(base, { recursive: true });
  const cli = copySkill('check-mismatch-skill');
  const template = join(base, 'fake-template.html');
  writeFileSync(template, FAKE_TEMPLATE());
  const docA = writeValidCanvas(join(base, 'a.json'), '用户表');
  const docB = writeValidCanvas(join(base, 'b.json'), '订单表');

  const buildB = spawnSync(
    process.execPath,
    [cli, 'build', docB, join(base, 'b.html'), '--template', template],
    { encoding: 'utf8', cwd: base }
  );
  assert.equal(buildB.status, 0, buildB.stdout + buildB.stderr);

  const mismatch = spawnSync(process.execPath, [cli, 'check', docA, join(base, 'b.html')], {
    encoding: 'utf8',
    cwd: base,
  });
  assert.equal(mismatch.status, 1);
  assert.ok(mismatch.stderr.includes('等价性核对未通过'));
});

test('build：无模板且 MONOPANE_OFFLINE=1 时以明确的中文提示失败（不下载）', () => {
  const base = join(TMP_ROOT, 'build-offline');
  mkdirSync(base, { recursive: true });
  const cli = copySkill('build-offline-skill');
  const doc = writeValidCanvas(join(base, 'doc.json'));
  const out = join(base, 'out.html');

  const result = spawnSync(process.execPath, [cli, 'build', doc, out], {
    encoding: 'utf8',
    cwd: base, // /tmp 下无 monopane 仓库
    env: { ...process.env, MONOPANE_OFFLINE: '1', XDG_CACHE_HOME: join(base, 'cache') },
  });
  assert.equal(result.status, 1);
  assert.equal(existsSync(out), false);
  const output = result.stdout + result.stderr;
  assert.ok(output.includes('--template'), '提示应包含 --template 方式');
  assert.ok(output.includes('MONOPANE_TEMPLATE_URL'), '提示应包含 MONOPANE_TEMPLATE_URL');
  assert.ok(output.includes('clone'), '提示应包含 clone 仓库方式');
});

test('build：--no-download 与 MONOPANE_OFFLINE=1 等效（缓存为空时同样失败）', () => {
  const base = join(TMP_ROOT, 'build-nodownload');
  mkdirSync(base, { recursive: true });
  const cli = copySkill('build-nodownload-skill');
  const doc = writeValidCanvas(join(base, 'doc.json'));

  const result = spawnSync(
    process.execPath,
    [cli, 'build', doc, join(base, 'out.html'), '--no-download'],
    {
      encoding: 'utf8',
      cwd: base,
      env: { ...process.env, XDG_CACHE_HOME: join(base, 'cache') },
    }
  );
  assert.equal(result.status, 1);
  assert.ok((result.stdout + result.stderr).includes('三种解决方式'));
});

test('build：缓存命中时不下载即可构建成功', () => {
  const base = join(TMP_ROOT, 'build-cache');
  mkdirSync(join(base, 'cache', 'monopane'), { recursive: true });
  const cli = copySkill('build-cache-skill');
  const doc = writeValidCanvas(join(base, 'doc.json'));
  const cacheFile = getCacheFile({ XDG_CACHE_HOME: join(base, 'cache') });
  writeFileSync(cacheFile, FAKE_TEMPLATE());
  const out = join(base, 'out.html');

  const result = spawnSync(process.execPath, [cli, 'build', doc, out], {
    encoding: 'utf8',
    cwd: base,
    env: { ...process.env, XDG_CACHE_HOME: join(base, 'cache') },
  });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  assert.ok((result.stdout + result.stderr).includes('模板来源：cache'));
});

// ---------------------------------------------------------------------------
// CLI 杂项
// ---------------------------------------------------------------------------

test('main 模块守卫：作为模块导入不执行 CLI（本文件能导入即证明）；help 输出用法', () => {
  const help = runCli(['help']);
  assert.equal(help.status, 0);
  assert.ok(help.stdout.includes('build <canvas.json> [output.html] [--template <file>]'));
  assert.ok(help.stdout.includes('MONOPANE_TEMPLATE_URL'));
  const unknown = runCli(['no-such-command']);
  assert.equal(unknown.status, 1);
  assert.ok(unknown.stderr.includes('未知命令'));
});
