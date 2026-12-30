// 只导出 Web，避免将原生应用包或开发配置发布到网站。
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const pages = process.argv.includes('--pages');
if (pages) process.env.GOODHABIT_PAGES = '1';
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'web-build'], { stdio: 'inherit' });
let page = readFileSync('web-build/index.html', 'utf8');
if (!page.includes('manifest.webmanifest') || !page.includes('/_expo/static/')) throw Error('入口文件缺少安装配置或脚本');
if (pages) {
  const base = '/goodhabit/';
  page = page.replaceAll('href="/icon-', 'href="' + base + 'icon-')
    .replace('href="/manifest.webmanifest"', 'href="' + base + 'manifest.webmanifest"')
    .replace("register('/sw.js')", "register('" + base + "sw.js')");
  if (!page.includes('src="' + base + '_expo/')) throw Error('脚本未使用站点子目录');
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
  manifest.id = manifest.start_url = manifest.scope = base;
  for (const icon of manifest.icons) icon.src = base + icon.src.slice(1);
  writeFileSync('web-build/manifest.webmanifest', JSON.stringify(manifest));
  writeFileSync('web-build/.nojekyll', '');
  mkdirSync('web-build/child', { recursive: true });
  for (const route of ['index', '404', 'login', 'forgot', 'register', 'reset-password', 'shop', 'ocean', 'settings', 'tasks', 'child/add']) {
    writeFileSync('web-build/' + route + '.html', page);
  }
}
const version = createHash('sha256').update(page).digest('hex').slice(0, 16);
const worker = readFileSync('public/sw.js', 'utf8').replace('goodhabit-static-v1', 'goodhabit-static-' + version);
writeFileSync('web-build/sw.js', worker);
