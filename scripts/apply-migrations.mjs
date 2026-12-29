#!/usr/bin/env node
/**
 * 按顺序把 supabase/migrations/*.sql 应用到线上 Supabase 项目。
 *
 * 走 Supabase Management API（POST /v1/projects/{ref}/database/query），
 * 等价于在 Dashboard 的 SQL Editor 里粘贴执行，只是自动化了。
 * 所有迁移脚本都是幂等的，重复执行安全。
 *
 * 用法：
 *   npm run db:migrate                                   # 执行全部迁移（+ 自动体检）
 *   npm run db:check                                     # 只做只读体检，不执行迁移
 *   node scripts/apply-migrations.mjs --dry-run           # 只列出将要执行的脚本
 *   node scripts/apply-migrations.mjs --only 002,003      # 只执行指定脚本
 *
 * Token 读取顺序：环境变量 SUPABASE_ACCESS_TOKEN → 本地 .env.deploy（已 gitignore）。
 * 脚本不会打印 Token，也不会把它写进任何文件。
 * 生成地址：https://supabase.com/dashboard/account/tokens
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const MIGRATIONS_DIR = join(ROOT, 'supabase', 'migrations');

// 迁移执行后应存在的 RPC，用于体检
const EXPECTED_RPCS = [
  'complete_task',
  'adjust_points',
  'request_redemption',
  'confirm_redemption',
  'cancel_redemption',
  'set_pin',
  'verify_pin',
  'pin_status',
  'child_dashboard',
  'mark_fulfilled',
  'undo_redemption',
];

// 迁移执行后应存在的列，用于体检
const EXPECTED_COLUMNS = [
  ['children', 'timezone'],
  ['reward_redemptions', 'fulfilled_at'],
  ['tasks', 'icon'],
  ['rewards', 'icon'],
  ['rewards', 'auto_confirm'],
  ['reward_redemptions', 'points_reserved'],
  ['profiles', 'pin_fail_count'],
  ['profiles', 'pin_locked_until'],
];

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const verifyOnly = args.includes('--verify');
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? (args[onlyIdx + 1] ?? '').split(',').map((s) => s.trim()).filter(Boolean) : null;

function readEnvValue(key, file = '.env') {
  // 先看进程环境，再回落到指定文件（只解析需要的键，不加载其它变量）
  if (process.env[key]) return process.env[key];
  try {
    const raw = readFileSync(join(ROOT, file), 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && m[1] === key) return m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    // ignore
  }
  return '';
}

const supabaseUrl = readEnvValue('EXPO_PUBLIC_SUPABASE_URL');
const projectRef = supabaseUrl.match(/https:\/\/([a-z0-9]+)\.supabase\.co/i)?.[1];
if (!projectRef) {
  console.error(`✗ 无法从 EXPO_PUBLIC_SUPABASE_URL 解析项目 ref（当前值："${supabaseUrl || '空'}"）`);
  process.exit(1);
}

// Token 来源优先级：环境变量 → 本地 .env.deploy（已 gitignore）
const token = readEnvValue('SUPABASE_ACCESS_TOKEN', '.env.deploy');
if (!token && !dryRun) {
  console.error(
    [
      '✗ 缺少 SUPABASE_ACCESS_TOKEN。',
      '',
      '  方式一（推荐，一次配置永久可用）：把 Token 写进本地文件 .env.deploy',
      '    echo "SUPABASE_ACCESS_TOKEN=sbp_xxx" > .env.deploy && chmod 600 .env.deploy',
      '  该文件已在 .gitignore 中，不会提交，也不会出现在任何日志里。',
      '',
      '  方式二（一次性）：直接带在命令里',
      '    SUPABASE_ACCESS_TOKEN=sbp_xxx node scripts/apply-migrations.mjs',
      '',
      '  Token 生成地址：https://supabase.com/dashboard/account/tokens',
      '',
    ].join('\n')
  );
  process.exit(1);
}

const api = `https://api.supabase.com/v1/projects/${projectRef}/database/query`;

async function runQuery(sql) {
  const res = await fetch(api, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  if (!res.ok) {
    const msg = typeof body === 'object' ? body.message ?? JSON.stringify(body) : body;
    throw new Error(`HTTP ${res.status}: ${msg}`);
  }
  return body;
}

/** 只读体检：确认迁移是否都已生效 */
async function verify() {
  const rpcRows = await runQuery(
    `SELECT proname FROM pg_proc WHERE proname = ANY(ARRAY[${EXPECTED_RPCS.map((r) => `'${r}'`).join(',')}]) GROUP BY proname;`
  );
  const foundRpcs = new Set((Array.isArray(rpcRows) ? rpcRows : []).map((r) => r.proname));

  const colRows = await runQuery(
    `SELECT table_name, column_name FROM information_schema.columns
     WHERE (table_name, column_name) IN (${EXPECTED_COLUMNS.map(([t, c]) => `('${t}','${c}')`).join(',')});`
  );
  const foundCols = new Set(
    (Array.isArray(colRows) ? colRows : []).map((r) => `${r.table_name}.${r.column_name}`)
  );

  // complete_task 只应保留服务端定分的版本（特征：带 p_timezone 参数）。
  // 用参数名特征而不是类型串比较：pg_get_function_identity_arguments()
  // 在不同 PG 版本下是否带参数名不一致。
  const overloadRows = await runQuery(
    `SELECT pg_get_function_arguments(p.oid) AS args
     FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = 'complete_task'
     ORDER BY args;`
  );
  const overloads = (Array.isArray(overloadRows) ? overloadRows : []).map((r) => r.args);

  // anon 不应再有敏感 RPC 的执行权限；同时 authenticated 必须保留（否则 App 自己用不了）
  const privRows = await runQuery(
    `SELECT p.proname AS name,
            has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
            has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec
     FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname IN ('complete_task','adjust_points','request_redemption',
                         'confirm_redemption','cancel_redemption','set_pin','verify_pin','pin_status',
                         'child_dashboard')
     ORDER BY p.proname;`
  );
  const rows = Array.isArray(privRows) ? privRows : [];
  const anonOpen = rows.filter((r) => r.anon_exec);
  const authMissing = rows.filter((r) => !r.auth_exec);

  let missing = 0;
  console.log(`\n项目：${projectRef}\n`);
  console.log('RPC：');
  for (const r of EXPECTED_RPCS) {
    const ok = foundRpcs.has(r);
    if (!ok) missing++;
    console.log(`  ${ok ? '✓' : '✗'} ${r}`);
  }
  console.log('\n列：');
  for (const [t, c] of EXPECTED_COLUMNS) {
    const ok = foundCols.has(`${t}.${c}`);
    if (!ok) missing++;
    console.log(`  ${ok ? '✓' : '✗'} ${t}.${c}`);
  }

  console.log('\ncomplete_task 重载：');
  const overloadOk = overloads.length === 1 && overloads[0].includes('p_timezone');
  if (!overloadOk) missing++;
  console.log(`  ${overloadOk ? '✓' : '✗'} ${overloads.length === 0 ? '（不存在）' : overloads.join(' / ')}`);
  if (!overloadOk) {
    console.log('    期望只剩带 p_timezone 的服务端定分版本（旧重载由 005 清理）');
  }

  console.log('\n执行权限：');
  if (anonOpen.length === 0) {
    console.log('  ✓ anon 对敏感 RPC 均无 EXECUTE 权限');
  } else {
    missing += anonOpen.length;
    for (const r of anonOpen) console.log(`  ✗ anon 仍可执行 ${r.name}`);
  }
  if (authMissing.length === 0) {
    console.log('  ✓ authenticated 保留全部 EXECUTE 权限（App 可正常调用）');
  } else {
    missing += authMissing.length;
    for (const r of authMissing) console.log(`  ✗ authenticated 缺少 ${r.name} 的执行权限（App 会调不通）`);
  }

  console.log(
    missing === 0
      ? '\n✓ 全部就绪，可以正常使用。'
      : `\n✗ 还有 ${missing} 项未就绪，请执行对应迁移（如 001 / 005）。`
  );
  return missing === 0;
}

async function main() {
  if (verifyOnly) {
    const ok = await verify();
    process.exit(ok ? 0 : 1);
  }

  let files = readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
  if (only) {
    files = files.filter((f) => only.some((p) => f.startsWith(p)));
  }

  if (files.length === 0) {
    console.error('✗ 没有找到可执行的迁移脚本');
    process.exit(1);
  }

  console.log(`项目：${projectRef}`);
  console.log(`将执行 ${files.length} 个迁移脚本${dryRun ? '（dry-run，不会真正执行）' : ''}：`);
  files.forEach((f) => console.log(`  - ${f}`));

  if (dryRun) return;

  for (const file of files) {
    const sql = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
    process.stdout.write(`\n▶ ${file} ... `);
    const started = Date.now();
    try {
      await runQuery(sql);
      console.log(`✓ (${Date.now() - started}ms)`);
    } catch (e) {
      console.log('✗');
      console.error(`\n执行失败：${e.message}`);
      console.error('后续脚本未执行，修正后重新运行本命令即可（迁移是幂等的）。');
      process.exit(1);
    }
  }

  console.log('\n' + '─'.repeat(50));
  const ok = await verify();
  process.exit(ok ? 0 : 1);
}

main().catch((e) => {
  console.error(`\n✗ ${e.message}`);
  process.exit(1);
});
