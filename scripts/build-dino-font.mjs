#!/usr/bin/env node
/**
 * 生成「恐龙 + 海马」专属矢量图标字体 DinoIcons.ttf
 *
 * 背景：Unicode 只有 🦕🦖 两个恐龙 emoji，原数据用刺猬/蛇/鸭子等
 * 不相干动物凑数，名字和形象完全对不上。这里为 18 只恐龙 + 海马
 * 手绘统一风格的剪影矢量图，编成图标字体：
 * - 纯 JS 资产，可随 OTA 热更新，不需要重装安装包
 * - 像 Ionicons 一样可着色、任意尺寸清晰、全平台渲染一致
 *
 * 用法：node scripts/build-dino-font.mjs
 * 产物：assets/fonts/DinoIcons.ttf + src/constants/dinoGlyphs.ts
 * 另在 .font-preview/ 输出预览图（qlmanage 转 PNG 供肉眼校验）
 */
import { mkdirSync, writeFileSync, createReadStream } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { SVGIcons2SVGFontStream: SVGIcons2SVGFont } = require('svgicons2svgfont');
const svg2ttf = require('svg2ttf');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- 形状工具（512×512 画布，统一朝左的侧视剪影） ----------
const K = 0.5523;
/** 椭圆（顺时针） */
function ell(cx, cy, rx, ry) {
  return `M${cx - rx},${cy} C${cx - rx},${cy - ry * K} ${cx - rx * K},${cy - ry} ${cx},${cy - ry} C${cx + rx * K},${cy - ry} ${cx + rx},${cy - ry * K} ${cx + rx},${cy} C${cx + rx},${cy + ry * K} ${cx + rx * K},${cy + ry} ${cx},${cy + ry} C${cx - rx * K},${cy + ry} ${cx - rx},${cy + ry * K} ${cx - rx},${cy} Z`;
}
/** 锥形条（ neck/tail/leg ）：从 (x1,y1) 宽 w1 到 (x2,y2) 宽 w2 */
function tap(x1, y1, x2, y2, w1, w2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  // 统一顺时针：先沿 -n 侧去，再沿 +n 侧回
  const p = (x, y, w, s) => `${(x + nx * w * s).toFixed(1)},${(y + ny * w * s).toFixed(1)}`;
  return `M${p(x1, y1, w1 / 2, -1)} L${p(x2, y2, w2 / 2, -1)} L${p(x2, y2, w2 / 2, 1)} L${p(x1, y1, w1 / 2, 1)} Z`;
}
/** 三角形（自动保证顺时针） */
function tri(ax, ay, bx, by, cx, cy) {
  const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
  if (area < 0) return `M${ax},${ay} L${cx},${cy} L${bx},${by} Z`;
  return `M${ax},${ay} L${bx},${by} L${cx},${cy} Z`;
}
/** 背帆/圆顶：底边 (x1,y)-(x2,y)，向上鼓到 peak */
function sail(x1, x2, y, peak) {
  const mx = (x1 + x2) / 2;
  return `M${x1},${y} C${x1 + (mx - x1) * 0.3},${peak} ${x2 - (x2 - mx) * 0.3},${peak} ${x2},${y} Z`;
}
/** 矩形腿（圆角靠字体渲染平滑，直接四边形） */
function leg(x, yTop, yBot, w) {
  return tap(x, yTop, x, yBot, w, w * 0.85);
}
/** 五腕海星：圆角星形（腕尖用二次曲线鼓圆） */
function star5(cx, cy, R, r) {
  const pts = [];
  for (let i = 0; i < 5; i++) {
    const aO = ((-90 + i * 72) * Math.PI) / 180;
    const aI = aO + (36 * Math.PI) / 180;
    pts.push({ t: 'O', x: cx + R * Math.cos(aO), y: cy + R * Math.sin(aO) });
    pts.push({ t: 'I', x: cx + r * Math.cos(aI), y: cy + r * Math.sin(aI) });
  }
  let d = '';
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const prev = pts[(i + pts.length - 1) % pts.length];
    const next = pts[(i + 1) % pts.length];
    if (p.t === 'O') {
      // 腕尖：从上一内点经腕尖鼓圆到下一内点
      const mx = (prev.x + p.x) / 2, my = (prev.y + p.y) / 2;
      const nx = (next.x + p.x) / 2, ny = (next.y + p.y) / 2;
      d += `${i === 0 ? 'M' : 'L'}${mx.toFixed(1)},${my.toFixed(1)} Q${p.x.toFixed(1)},${p.y.toFixed(1)} ${nx.toFixed(1)},${ny.toFixed(1)} `;
    } else {
      d += `L${p.x.toFixed(1)},${p.y.toFixed(1)} `;
    }
  }
  return d + 'Z';
}

// ---------- 19 个字形定义 ----------
// 每只恐龙抓住「一眼认出」的特征：长颈/背帆/骨板/角/头冠/尾锤…
const GLYPHS = {
  // 始盗龙：小巧敏捷的原始两足恐龙
  eoraptor: [
    ell(270, 290, 62, 36),
    tap(225, 275, 165, 225, 30, 20),
    ell(152, 220, 26, 13),
    tap(320, 285, 495, 300, 22, 4),
    leg(250, 315, 455, 20), leg(295, 315, 455, 18),
    tap(230, 290, 200, 315, 8, 5),
  ],
  // 板龙：长颈小头、粗壮身体的原蜥脚类
  plateosaurus: [
    ell(270, 310, 95, 62),
    tap(205, 280, 140, 165, 44, 24),
    ell(132, 155, 28, 16),
    tap(350, 300, 495, 355, 44, 6),
    leg(215, 350, 460, 26), leg(320, 350, 460, 28),
    tap(230, 300, 205, 340, 12, 8),
  ],
  // 埃雷拉龙：修长的早期肉食恐龙
  herrerasaurus: [
    ell(265, 280, 80, 44),
    tap(205, 262, 140, 215, 34, 22),
    ell(122, 210, 34, 15),
    tap(335, 275, 498, 295, 26, 4),
    leg(245, 310, 455, 22), leg(295, 310, 455, 20),
    tap(225, 285, 195, 310, 9, 5),
  ],
  // 翼龙：展翅 + 头冠（严格说不是恐龙，数据里已标注）
  pteranodon: [
    ell(256, 285, 50, 28),
    tap(235, 275, 35, 150, 36, 10),
    tap(278, 275, 480, 145, 36, 10),
    tap(225, 278, 130, 262, 16, 4),
    tap(245, 268, 320, 205, 14, 4),
    tap(262, 305, 250, 350, 8, 4), tap(278, 305, 285, 350, 8, 4),
  ],
  // 腕龙：标志性的高举长颈
  brachiosaurus: [
    ell(275, 320, 100, 66),
    tap(210, 285, 130, 95, 46, 24),
    ell(124, 85, 30, 17),
    tap(360, 305, 495, 350, 40, 6),
    leg(215, 360, 465, 28), leg(330, 360, 465, 26),
    leg(245, 365, 465, 24), leg(300, 365, 465, 24),
  ],
  // 剑龙：背上一排骨板 + 尾刺
  stegosaurus: [
    ell(255, 330, 105, 62),
    tap(165, 320, 105, 352, 34, 20),
    ell(95, 355, 26, 15),
    tri(165, 285, 195, 195, 220, 280),
    tri(215, 272, 250, 170, 285, 272),
    tri(280, 275, 312, 190, 340, 285),
    tri(330, 292, 355, 225, 375, 300),
    tap(350, 320, 480, 290, 30, 6),
    tri(430, 296, 465, 250, 452, 300),
    tri(455, 292, 495, 255, 478, 300),
    leg(200, 375, 460, 26), leg(310, 375, 460, 26),
  ],
  // 异特龙：大型两足猎手，眉脊突出
  allosaurus: [
    ell(265, 280, 88, 50),
    tap(200, 258, 145, 212, 34, 22),
    ell(122, 208, 40, 19),
    tri(105, 192, 118, 176, 130, 192),
    tap(340, 272, 498, 300, 30, 5),
    leg(245, 315, 455, 26), leg(300, 315, 455, 22),
    tap(222, 288, 190, 315, 10, 6),
  ],
  // 梁龙：极长的水平颈 + 鞭状尾
  diplodocus: [
    ell(256, 305, 95, 55),
    tap(180, 285, 45, 225, 44, 20),
    ell(38, 220, 26, 14),
    tap(340, 290, 505, 205, 36, 5),
    leg(205, 345, 460, 24), leg(305, 345, 460, 24),
  ],
  // 始祖鸟：带羽毛的翅膀 + 细长骨质尾
  archaeopteryx: [
    ell(250, 275, 44, 24),
    tap(235, 265, 90, 175, 30, 8),
    tri(120, 195, 95, 158, 152, 202),
    tap(268, 265, 400, 190, 28, 8),
    tri(350, 215, 382, 178, 378, 224),
    tap(285, 285, 480, 330, 16, 4),
    tri(430, 318, 470, 300, 452, 330),
    tap(215, 268, 165, 258, 14, 6),
    ell(203, 262, 18, 11),
  ],
  // 霸王龙：巨头、粗壮两足、小短手
  tyrannosaurus: [
    ell(280, 285, 90, 58),
    tap(215, 250, 160, 195, 44, 34),
    ell(120, 190, 52, 30),
    tap(95, 212, 150, 222, 14, 10),
    tap(355, 275, 500, 310, 36, 6),
    leg(255, 325, 458, 32), leg(315, 325, 458, 26),
    tap(230, 290, 205, 312, 10, 6),
  ],
  // 三角龙：大颈盾 + 三只角
  triceratops: [
    ell(290, 315, 95, 60),
    ell(165, 268, 52, 58),
    tap(160, 290, 70, 330, 44, 16),
    tri(120, 250, 62, 175, 140, 242),
    tri(150, 240, 112, 165, 170, 235),
    tri(85, 305, 55, 270, 100, 300),
    tap(370, 305, 490, 340, 30, 6),
    leg(235, 360, 460, 26), leg(330, 360, 460, 26),
  ],
  // 甲龙：低矮装甲 + 尾锤
  ankylosaurus: [
    ell(255, 345, 115, 50),
    ell(105, 362, 30, 18),
    tri(160, 305, 175, 280, 195, 302),
    tri(225, 296, 242, 270, 260, 296),
    tri(295, 298, 312, 272, 330, 300),
    tap(360, 340, 450, 345, 22, 10),
    ell(472, 345, 28, 24),
    leg(195, 385, 458, 26), leg(315, 385, 458, 26),
  ],
  // 副栉龙：向后上方弯曲的长头冠
  parasaurolophus: [
    ell(270, 315, 92, 58),
    tap(205, 285, 150, 205, 36, 22),
    ell(138, 200, 30, 16),
    tap(120, 208, 85, 218, 14, 8),
    tap(150, 188, 245, 115, 16, 5),
    tap(345, 305, 490, 345, 30, 6),
    leg(240, 355, 460, 26), leg(315, 355, 460, 24),
    tap(225, 300, 200, 340, 12, 8),
  ],
  // 迅猛龙：敏捷两足 + 镰刀爪 +  stiff 长尾
  velociraptor: [
    ell(262, 285, 66, 38),
    tap(215, 268, 160, 222, 24, 14),
    ell(142, 218, 30, 13),
    tap(320, 278, 500, 262, 18, 3),
    leg(245, 310, 420, 18),
    tap(245, 420, 232, 455, 14, 8),
    tri(232, 455, 205, 440, 235, 442),
    leg(290, 310, 430, 16),
    tap(225, 285, 185, 305, 8, 4),
    tri(350, 272, 385, 252, 370, 278),
    tri(400, 268, 435, 250, 420, 274),
  ],
  // 肿头龙：圆顶厚头骨
  pachycephalosaurus: [
    ell(275, 300, 75, 48),
    tap(230, 278, 150, 222, 32, 22),
    sail(112, 182, 218, 152),
    tap(145, 218, 100, 238, 30, 14),
    tap(340, 292, 495, 318, 24, 4),
    leg(255, 335, 455, 22), leg(305, 335, 455, 18),
    tap(235, 300, 205, 322, 9, 5),
  ],
  // 慈母龙：温和的鸭嘴龙（无长冠）
  maiasaura: [
    ell(270, 318, 95, 58),
    tap(205, 290, 150, 215, 36, 22),
    ell(138, 210, 30, 16),
    tap(118, 218, 82, 228, 16, 10),
    sail(130, 165, 196, 176),
    tap(350, 308, 492, 348, 30, 6),
    leg(235, 358, 460, 26), leg(315, 358, 460, 24),
  ],
  // 棘龙：背帆 + 鳄鱼般的长吻
  spinosaurus: [
    sail(165, 370, 280, 150),
    ell(265, 315, 95, 52),
    ell(150, 292, 48, 22),
    tap(120, 292, 30, 304, 30, 14),
    tap(350, 305, 498, 335, 30, 5),
    leg(240, 350, 458, 26), leg(305, 350, 458, 22),
    tap(215, 305, 185, 335, 12, 8),
  ],
  // 沧龙：流线身体 + 四鳍 + 尾鳍（海生爬行动物）
  mosasaurus: [
    ell(250, 280, 115, 42),
    tap(150, 272, 55, 262, 34, 12),
    tap(190, 300, 135, 355, 26, 10),
    tap(310, 300, 275, 360, 24, 10),
    tap(355, 272, 470, 250, 26, 8),
    tri(470, 250, 505, 205, 488, 258),
    tri(470, 252, 505, 295, 486, 262),
  ],
  // 海星：五条圆腕（不是货币符号星星）
  starfish: [
    star5(256, 268, 215, 88),
    ell(256, 268, 60, 55),
  ],
  // 扇贝：扇形壳 + 波浪肋缘 + 底部壳耳（不是螺旋海螺）
  scallop: [
    `M256,442 L100,252 Q130,182 165,216 Q195,150 230,200 Q256,140 282,200 Q317,150 347,216 Q382,182 412,252 Z`,
    ell(256, 440, 46, 20),
    tri(200, 430, 178, 452, 214, 448),
    tri(312, 430, 334, 452, 298, 448),
  ],
  // 锤头鲨：侧视的锤状头blade + 鲨身 + 背鳍尾鳍
  hammerhead: [
    ell(285, 285, 105, 44),
    ell(142, 285, 30, 78),
    ell(142, 210, 15, 13),
    ell(142, 360, 15, 13),
    tap(160, 285, 220, 285, 62, 52),
    tri(265, 245, 298, 168, 330, 245),
    tap(375, 278, 465, 252, 26, 8),
    tri(465, 252, 502, 208, 486, 260),
    tri(465, 254, 498, 296, 482, 262),
    tri(255, 315, 225, 382, 298, 322),
  ],
  // 灯笼鱼：圆身大口 + 头顶钓竿灯笼
  anglerfish: [
    ell(272, 305, 92, 72),
    tap(205, 335, 142, 362, 32, 14),
    tri(160, 342, 172, 322, 182, 344),
    tri(188, 336, 200, 316, 210, 338),
    tap(215, 235, 160, 150, 10, 6),
    ell(152, 140, 24, 21),
    tri(152, 112, 146, 92, 162, 112),
    tri(128, 132, 108, 126, 130, 146),
    tri(176, 132, 196, 126, 174, 146),
    tap(355, 300, 452, 282, 26, 8),
    tri(452, 282, 492, 250, 470, 292),
    tri(452, 284, 492, 314, 468, 296),
    tri(250, 236, 268, 204, 288, 238),
  ],
  // 虎鲸：高背鳍 + 流线鲸身 + 尾鳍（区别于蓝鲸 emoji）
  orca: [
    ell(262, 302, 118, 52),
    ell(152, 296, 46, 38),
    tri(248, 254, 276, 140, 306, 254),
    tap(212, 332, 180, 392, 26, 10),
    tap(368, 292, 462, 272, 26, 8),
    tri(462, 272, 502, 230, 484, 280),
    tri(462, 274, 502, 314, 482, 282),
  ],
  // 海马：直立 S 形 + 卷尾 + 背鳍（海洋篇唯一没有对应 emoji 的动物）
  seahorse: [
    ell(255, 115, 34, 28),
    tap(230, 112, 165, 122, 16, 8),
    tri(250, 90, 262, 62, 275, 92),
    // S 形身体：粗曲线用两段锥形拼
    tap(262, 140, 292, 230, 44, 40),
    tap(292, 230, 262, 320, 40, 30),
    tap(262, 320, 232, 390, 28, 18),
    tap(232, 390, 262, 432, 16, 10),
    tap(262, 432, 292, 412, 10, 6),
    sail(300, 330, 250, 190),
    tri(288, 160, 320, 150, 296, 185),
  ],
};

// ---------- 生成 SVG + 字体 ----------
const names = Object.keys(GLYPHS);
const svgDir = join(ROOT, '.font-preview');
mkdirSync(svgDir, { recursive: true });
mkdirSync(join(ROOT, 'assets/fonts'), { recursive: true });

const glyphMap = {};
const svgParts = [];
names.forEach((name, i) => {
  const code = 0xe001 + i;
  glyphMap[name] = code;
  const paths = GLYPHS[name].map((d) => `<path d="${d}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${paths}</svg>`;
  writeFileSync(join(svgDir, `${name}.svg`), svg);
  svgParts.push({ name, code, svg });
});

// 预览大图：4 列网格，供 qlmanage 转 PNG 肉眼校验
const cell = 140, cols = 4;
const rows = Math.ceil(names.length / cols);
let preview = `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cell}" height="${rows * cell}" viewBox="0 0 ${cols * cell} ${rows * cell}"><rect width="100%" height="100%" fill="white"/>`;
svgParts.forEach(({ name, svg }, i) => {
  const x = (i % cols) * cell, y = Math.floor(i / cols) * cell;
  const inner = svg.replace('<svg ', `<svg x="${x + 10}" y="${y + 10}" width="${cell - 20}" height="${cell - 40}" `);
  preview += inner + `<text x="${x + cell / 2}" y="${y + cell - 8}" font-size="12" text-anchor="middle" font-family="sans-serif">${name}</text>`;
});
preview += '</svg>';
writeFileSync(join(svgDir, 'preview.svg'), preview);

// SVG 字体流
const fontStream = new SVGIcons2SVGFont({
  fontName: 'DinoIcons',
  normalize: true,
  fontHeight: 512,
  descent: 0,
  log: () => {},
});
let svgFont = '';
fontStream.on('data', (d) => (svgFont += d.toString()));
const done = new Promise((res, rej) => {
  fontStream.on('end', res);
  fontStream.on('error', rej);
});
for (const { name, code, svg } of svgParts) {
  const glyphPath = join(svgDir, `${name}.svg`);
  const stream = createReadStream(glyphPath);
  stream.metadata = { unicode: [String.fromCodePoint(code)], name };
  fontStream.write(stream);
}
fontStream.end();
await done;

const ttf = svg2ttf(svgFont, {});
writeFileSync(join(ROOT, 'assets/fonts/DinoIcons.ttf'), Buffer.from(ttf.buffer));

// 字形表（码点 → 组件用）
const mapFile = `// 由 scripts/build-dino-font.mjs 自动生成，勿手改
// 恐龙 + 海马专属矢量字形，配合 assets/fonts/DinoIcons.ttf 使用
export const DINO_GLYPHS = {
${names.map((n) => `  ${n}: ${glyphMap[n]},`).join('\n')}
} as const;

export type DinoGlyphName = keyof typeof DINO_GLYPHS;
`;
writeFileSync(join(ROOT, 'src/constants/dinoGlyphs.ts'), mapFile);

console.log(`✓ 生成 ${names.length} 个字形 → assets/fonts/DinoIcons.ttf`);
console.log(`✓ 预览图 → .font-preview/preview.svg（qlmanage -t -s 1024 -o .font-preview .font-preview/preview.svg）`);