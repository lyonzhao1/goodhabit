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

test('海洋篇 6 个无对应/错配 emoji 的动物使用专属字形', () => {
  // 海马原来错配成马；扇贝错配成螺旋海螺；其余 4 个 emoji 不传神
  const expect: Record<string, string> = {
    海马: 'seahorse',
    海星: 'starfish',
    扇贝: 'scallop',
    锤头鲨: 'hammerhead',
    灯笼鱼: 'anglerfish',
    虎鲸: 'orca',
  };
  for (const [name, glyph] of Object.entries(expect)) {
    const animal = OCEAN_ANIMALS.find((a) => a.name === name);
    assert.ok(animal, `缺少 ${name}`);
    assert.equal(animal.glyph, glyph);
    assert.ok(glyph in DINO_GLYPHS);
  }
  // 其余海洋动物保留 emoji（形象本身正确），不强制字形
  const withGlyph = OCEAN_ANIMALS.filter((a) => a.glyph);
  assert.equal(withGlyph.length, 6);
});

test('字形表与字体文件码点一致（E001 起连续）', () => {
  const codes = Object.values(DINO_GLYPHS);
  assert.equal(codes.length, 24);
  codes.forEach((c, i) => assert.equal(c, 0xe001 + i));
});