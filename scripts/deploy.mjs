#!/usr/bin/env node
/**
 * 一键把当前代码发到手机（Android OTA 热更新）
 *
 * 做四件事：
 *   1. 类型检查（tsc --noEmit）—— 有错就中止，避免把坏代码推上去
 *   2. 线上端点联通检查 —— 库被暂停/端点异常时中止，避免推上去用不了的版本
 *   3. 数据库体检；发现线上库缺东西就自动执行迁移
 *   4. 发布 OTA 更新到 preview 分支
 *
 * 用法：
 *   npm run deploy -- "本次改了什么"
 *
 * 手机上怎么生效（不需要重装包、不需要同一个 WiFi）：
 *   打开 App（后台下载）→ 关掉 → 再打开一次，就是新版。
 *   因为 app.json 里 fallbackToCacheTimeout = 0：为了启动速度不阻塞等待，
 *   下载发生在本次，替换发生在下次冷启动。
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BRANCH = process.env.EAS_BRANCH || 'preview';
const ENVIRONMENT = process.env.EAS_ENVIRONMENT || BRANCH;
const message = process.argv.slice(2).join(' ').trim() || `update ${new Date().toISOString()}`;

// 没有管理凭据时无法体检线上库（anon key 跑不了 DDL）
const hasDbToken = Boolean(process.env.SUPABASE_ACCESS_TOKEN) || existsSync(join(ROOT, '.env.deploy'));

function run(cmd, args, { allowFail = false } = {}) {
  const result = spawnSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
  const ok = result.status === 0;
  if (!ok && !allowFail) {
    console.error(`\n✗ 命令失败：${cmd} ${args.join(' ')}`);
    process.exit(result.status ?? 1);
  }
  return ok;
}

function section(title) {
  console.log(`\n${'─'.repeat(52)}\n${title}\n${'─'.repeat(52)}`);
}

function readEnv(key, file = '.env') {
  if (process.env[key]) return process.env[key];
  try {
    const raw = readFileSync(join(ROOT, file), 'utf8');
    const m = raw.match(new RegExp(`^\\s*${key}\\s*=\\s*(.*)\\s*$`, 'm'));
    return m ? m[1].replace(/^["']|["']$/g, '') : '';
  } catch {
    return '';
  }
}

// 发布前确认线上库真的可用：项目被暂停 / 端点异常时，
// 把 JS 更新推上去只会得到一个「能装但用不了」的版本，不如直接中止。
async function checkEndpoint() {
  const url = readEnv('EXPO_PUBLIC_SUPABASE_URL').replace(/\/$/, '');
  const key = readEnv('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  if (!url || !key) {
    console.log('⚠ 未读到 EXPO_PUBLIC_SUPABASE_URL / ANON_KEY，跳过端点检查。');
    return true;
  }
  try {
    const res = await fetch(`${url}/rest/v1/children?select=id&limit=1`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      console.log(`✓ 线上端点可达（HTTP ${res.status}）`);
      return true;
    }
    console.error(`✗ 线上端点异常：HTTP ${res.status} ${res.statusText}`);
    if (res.status === 404 || res.status === 401) {
      console.error('  项目可能已被暂停或端点下线，请先在 Supabase Dashboard 恢复。');
    }
    return false;
  } catch (e) {
    console.error(`✗ 无法连接线上端点：${e.message}`);
    return false;
  }
}

// ---------------------------------------------------------------- 1. 类型检查
section('① 类型检查');
run('npx', ['tsc', '--noEmit']);
console.log('✓ 类型检查通过');

// ---------------------------------------------------------------- 2. 端点联通
section('② 线上端点联通检查');
if (!(await checkEndpoint()) && process.env.SKIP_DB_CHECK !== '1') {
  console.error('\n✗ 线上端点不可用，已中止发布（避免推上去一个用不了的版本）。');
  console.error('  确认只是误报仍要发布：SKIP_DB_CHECK=1 npm run deploy -- "说明"');
  process.exit(1);
}

// ---------------------------------------------------------------- 3. 数据库同步
section('③ 数据库体检');
if (!hasDbToken) {
  console.log('⚠ 未配置 SUPABASE_ACCESS_TOKEN，跳过数据库体检。');
  console.log('  配置一次即可永久生效（见 README「初始化数据库」）：');
  console.log('    echo "SUPABASE_ACCESS_TOKEN=sbp_xxx" > .env.deploy && chmod 600 .env.deploy');
} else if (run('node', ['scripts/apply-migrations.mjs', '--verify'], { allowFail: true })) {
  console.log('✓ 线上库与代码一致');
} else {
  console.log('→ 线上库缺东西，尝试自动执行迁移…');
  if (run('node', ['scripts/apply-migrations.mjs'], { allowFail: true })) {
    console.log('✓ 迁移完成，线上库已同步');
  } else {
    console.warn('⚠ 迁移未能完成，继续发布 JS 更新，但线上库可能还没跟上代码。');
  }
}

// ---------------------------------------------------------------- 4. 发布 OTA
section(`④ 发布 OTA 到分支 ${BRANCH}（环境 ${ENVIRONMENT}）`);
console.log(`说明：${message}`);
run('npx', [
  '--yes',
  'eas-cli@latest',
  'update',
  '--branch',
  BRANCH,
  '--environment',
  ENVIRONMENT,
  '--message',
  message,
  '--non-interactive',
]);

console.log(`
${'─'.repeat(52)}
✓ 发布完成

手机上生效方式：打开 App → 关掉 → 再打开一次。
（更新在第一次打开时后台下载，第二次打开时替换）
`);
