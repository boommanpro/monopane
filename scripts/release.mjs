#!/usr/bin/env node
/**
 * GitHub Release 发布脚本（由 .github/workflows/release.yml 调用）
 *
 * - 版本号取自 packages/app/package.json；@monopane/* 为 changesets fixed 组，
 *   两个包版本必须一致，否则视为异常
 * - tag 形如 v1.2.0；tag 已存在说明该版本已发布，直接跳过
 * - Release 说明由各包 CHANGELOG.md 中对应版本的小节拼成
 * - 同时上传 packages/app/public/viewer-template.html 作为资产：
 *   monopane-build Skill 在仓库外构建离线 HTML 时，从
 *   releases/latest/download/viewer-template.html 下载它
 *
 * 用法：node scripts/release.mjs [--dry-run]
 */

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DRY_RUN = process.argv.includes('--dry-run');
const PACKAGES = ['app', 'canvas'];
/** 发布为 Release 资产的文件：资产名必须与 Skill 的下载地址保持一致 */
const ASSET = join(REPO_ROOT, 'packages', 'app', 'public', 'viewer-template.html');

function fail(message) {
  console.error(`[release] ${message}`);
  process.exit(1);
}

function git(...args) {
  return execFileSync('git', args, { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
}

/** tag 是否已存在（rev-parse 在不存在时以非零退出，不能直接用 execFileSync） */
function tagExists(tag) {
  return (
    spawnSync('git', ['rev-parse', '-q', '--verify', `refs/tags/${tag}`], {
      cwd: REPO_ROOT,
    }).status === 0
  );
}

function gh(...args) {
  if (DRY_RUN) {
    console.log(`[release] (dry-run) gh ${args.join(' ')}`);
    return '';
  }
  return execFileSync('gh', args, { cwd: REPO_ROOT, encoding: 'utf8' }).trim();
}

function readVersion(name) {
  const pkg = JSON.parse(readFileSync(join(REPO_ROOT, 'packages', name, 'package.json'), 'utf8'));
  return pkg.version;
}

/** 截取 CHANGELOG.md 中「## <version>」小节（到下一个二级标题为止） */
function changelogSection(name, version) {
  const file = join(REPO_ROOT, 'packages', name, 'CHANGELOG.md');
  if (!existsSync(file)) return '';
  const lines = readFileSync(file, 'utf8').split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${version}`);
  if (start === -1) return '';
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join('\n')
    .trim();
}

const versions = PACKAGES.map((name) => ({ name, version: readVersion(name) }));
const version = versions[0].version;
const mismatched = versions.filter((entry) => entry.version !== version);
if (mismatched.length > 0) {
  fail(
    `@monopane/* 是 fixed 组，版本必须一致：${versions
      .map((entry) => `${entry.name}@${entry.version}`)
      .join('，')}`
  );
}

const tag = `v${version}`;
const sha = process.env.GITHUB_SHA || git('rev-parse', 'HEAD');
const repository = process.env.GITHUB_REPOSITORY || 'boommanpro/monopane';

if (tagExists(tag)) {
  console.log(`[release] ${tag} 已存在，本次无需发版。`);
  process.exit(0);
}

const sections = PACKAGES.map((name) => ({
  name,
  body: changelogSection(name, version),
})).filter((entry) => entry.body);

if (sections.length === 0) {
  fail(`两个包的 CHANGELOG.md 里都找不到 ${version} 的小节，请先执行 pnpm changeset version。`);
}

const notes = [
  ...sections.map((entry) => `## @monopane/${entry.name}\n\n${entry.body}`),
  '',
  '### 附件',
  '',
  `- \`viewer-template.html\`：只读渲染模板。[monopane-build](https://github.com/${repository}/blob/main/.agents/skills/monopane-build/SKILL.md) Skill 在本仓库之外构建离线 HTML 时会自动下载（也可用 \`--template\` 手动指定）。`,
  '',
].join('\n');

if (!existsSync(ASSET)) {
  fail(`缺少 ${ASSET}，请先执行 pnpm build。`);
}

const notesFile = join(tmpdir(), `monopane-release-${tag}.md`);
writeFileSync(notesFile, notes, 'utf8');

console.log(`[release] 发布 ${tag}（目标提交 ${sha.slice(0, 10)}）`);
// 不加 --verify-tag：tag 尚不存在时由 gh 在目标提交上创建
gh('release', 'create', tag, '--target', sha, '--title', tag, '--notes-file', notesFile);
gh('release', 'upload', tag, ASSET, '--clobber');
console.log(`[release] 完成：${tag}，资产 viewer-template.html 已上传。`);
