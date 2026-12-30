// 只导出 Web，避免将原生应用包或开发配置发布到网站。
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', 'web-build'], { stdio: 'inherit' });
const page = readFileSync('web-build/index.html', 'utf8');
if (!page.includes('manifest.webmanifest') || !page.includes('/_expo/static/')) throw Error('入口文件缺少安装配置或脚本');
const version = createHash('sha256').update(page).digest('hex').slice(0, 16);
const worker = readFileSync('public/sw.js', 'utf8').replace('goodhabit-static-v1', 'goodhabit-static-' + version);
writeFileSync('web-build/sw.js', worker);
