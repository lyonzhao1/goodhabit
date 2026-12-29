// 收集系统核心不变量测试（node --test via tsx）
// 这些性质一旦破坏，孩子的图鉴进度就会出现「倒退 / 跳变 / 卡死」，
// 用大量随机输入自动验证，而不是只测几个固定例子。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CREATURES,
  getChapterCreatures,
  getChapterProgress,
  getCollectionProgress,
  checkAnyNewUnlock,
  getCreatureChapter,
} from '../src/constants/collectibles';
import { OCEAN_ANIMALS } from '../src/constants/oceanAnimals';
import { DINOSAURS } from '../src/constants/dinosaurs';

/** 固定种子伪随机：测试可复现 */
function makeRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

test('数据完整性：38 位收集物，id 唯一，解锁分严格递增', () => {
  assert.equal(ALL_CREATURES.length, 38);
  assert.equal(OCEAN_ANIMALS.length, 20);
  assert.equal(DINOSAURS.length, 18);
  const ids = new Set(ALL_CREATURES.map((c) => c.id));
  assert.equal(ids.size, ALL_CREATURES.length);
  for (let i = 1; i < ALL_CREATURES.length; i++) {
    assert.ok(
      ALL_CREATURES[i].unlockPoints > ALL_CREATURES[i - 1].unlockPoints,
      `第 ${i} 位解锁分必须严格递增`
    );
  }
});

test('篇章衔接：海洋最高分 < 恐龙最低分，集齐海洋后自然指向恐龙', () => {
  const oceanMax = Math.max(...OCEAN_ANIMALS.map((a) => a.unlockPoints));
  const dinoMin = Math.min(...DINOSAURS.map((d) => d.unlockPoints));
  assert.ok(oceanMax < dinoMin);
  // 恰好集齐海洋的那一刻，下一位必须是恐龙
  const p = getCollectionProgress(oceanMax);
  assert.equal(p.unlockedCount, 20);
  assert.ok(p.next);
  assert.equal(getCreatureChapter(p.next!.id), 'dino');
});

test('性质：任意积分下，进度百分比恒在 0~100，解锁数单调不减', () => {
  const rand = makeRand(20261229);
  let prevUnlocked = 0;
  // 随机积分 + 全边界扫描
  const samples = [
    ...Array.from({ length: 500 }, () => Math.floor(rand() * 6500)),
    ...ALL_CREATURES.flatMap((c) => [c.unlockPoints - 1, c.unlockPoints, c.unlockPoints + 1]),
  ].sort((a, b) => a - b);
  for (const points of samples) {
    const p = getCollectionProgress(points);
    assert.ok(p.progressToNext >= 0 && p.progressToNext <= 100, `积分 ${points} 进度越界`);
    assert.ok(p.unlockedCount >= prevUnlocked, `积分 ${points} 解锁数倒退`);
    prevUnlocked = p.unlockedCount;
    assert.equal(p.unlockedCount + (p.totalCount - p.unlockedCount), p.totalCount);
    assert.equal(p.totalCount, 38);
    if (!p.next) assert.equal(p.progressToNext, 100);
    // 篇章进度同样成立
    for (const key of ['ocean', 'dino'] as const) {
      const cp = getChapterProgress(points, key);
      assert.ok(cp.progressToNext >= 0 && cp.progressToNext <= 100);
      assert.equal(cp.unlockedCount + cp.locked.length, getChapterCreatures(key).length);
    }
  }
});

test('性质：解锁检查只报告真正跨过门槛的那一位，不重复不遗漏', () => {
  const rand = makeRand(42);
  for (let i = 0; i < 500; i++) {
    const prev = Math.floor(rand() * 6000);
    const next = prev + Math.floor(rand() * 400);
    const got = checkAnyNewUnlock(prev, next);
    const expected =
      ALL_CREATURES.find((c) => c.unlockPoints > prev && c.unlockPoints <= next) ?? null;
    assert.deepEqual(got, expected, `prev=${prev} next=${next}`);
  }
  // 不涨分永远不解锁
  assert.equal(checkAnyNewUnlock(100, 100), null);
  assert.equal(checkAnyNewUnlock(200, 100), null);
  // 每个门槛的精确边界都能触发
  for (const c of ALL_CREATURES) {
    const got = checkAnyNewUnlock(c.unlockPoints - 1, c.unlockPoints);
    assert.equal(got?.id, c.id, `门槛 ${c.unlockPoints} 应解锁 ${c.name}`);
  }
});