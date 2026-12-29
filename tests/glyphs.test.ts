// 字形数据不变量：每只恐龙/海马都必须有专属字形，且字形真实存在于字体中
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DINOSAURS } from '../src/constants/dinosaurs';
import { OCEAN_ANIMALS } from '../src/constants/oceanAnimals';
import { DINO_GLYPHS } from '../src/constants/dinoGlyphs';

test('18 只恐龙全部有专属字形，且字形在字体字形表中存在', () => {
  assert.equal(DINOSAURS.length, 18);
  for (const d of DINOSAURS) {
    assert.ok(d.glyph, `${d.name} 缺少 glyph`);
    assert.ok(d.glyph in DINO_GLYPHS, `${d.name} 的字形 ${d.glyph} 不在字体中`);
  }
  // 字形不重复使用（一只恐龙一个形象）
  const used = DINOSAURS.map((d) => d.glyph);
  assert.equal(new Set(used).size, used.length);
});

test('海马使用专属字形（Unicode 没有海马 emoji，原来错配成马）', () => {
  const seahorse = OCEAN_ANIMALS.find((a) => a.name === '海马');
  assert.ok(seahorse);
  assert.equal(seahorse.glyph, 'seahorse');
  assert.ok('seahorse' in DINO_GLYPHS);
});

test('字形表与字体文件码点一致（E001 起连续）', () => {
  const codes = Object.values(DINO_GLYPHS);
  assert.equal(codes.length, 19);
  codes.forEach((c, i) => assert.equal(c, 0xe001 + i));
});