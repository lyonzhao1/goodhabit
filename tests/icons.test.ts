// 图标解析核心不变量测试
// 关键性质：最长关键词优先（「整理书包」不能被「整理」抢先匹配）、
// 显式存储图标永远优先于推断、'mci:' 存储格式正确解析。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveTaskVisual,
  resolveRewardVisual,
  suggestTaskIcon,
  suggestRewardIcon,
  TASK_VECTORS,
  REWARD_VECTORS,
  MCI_PREFIX,
  TASK_ICON_CHOICES,
  REWARD_ICON_CHOICES,
} from '../src/constants/icons';

function makeRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

test('最长关键词优先：整理书包 → 书包，而不是 整理 → 扫帚', () => {
  const v = resolveTaskVisual('整理书包');
  assert.equal(v.mci, 'bag-personal');
  const v2 = resolveTaskVisual('自己收拾书包');
  assert.equal(v2.mci, 'bag-personal');
});

test('性质：随机拼接任务名，解析结果 = 名称中最长关键词对应的图标', () => {
  const rand = makeRand(7);
  const keys = Object.keys(TASK_VECTORS);
  const noise = ['今天', '我要', '自己', '乖乖', '分钟', '20', '啦'];
  for (let i = 0; i < 400; i++) {
    // 随机拼 1~3 个关键词 + 噪声词
    const parts = Array.from(
      { length: 1 + Math.floor(rand() * 3) },
      () => keys[Math.floor(rand() * keys.length)]
    );
    const name = [...parts, noise[Math.floor(rand() * noise.length)]].join('');
    // 独立计算期望：名称包含的所有关键词里最长的一个（同长取字典序稳定即可，
    // 实现按长度降序稳定排序，这里用同样的规则）
    const contained = keys
      .filter((k) => name.includes(k))
      .sort((a, b) => b.length - a.length);
    const got = resolveTaskVisual(name);
    if (contained.length > 0) {
      const expected = TASK_VECTORS[contained[0]];
      assert.equal(got.mci, expected.mci, `任务名「${name}」`);
      assert.equal(got.tint, expected.tint);
    } else {
      assert.ok(got.ion, '无关键词时应走矢量兜底');
    }
  }
});

test('显式存储图标永远优先：emoji 兼容历史数据，mci: 解析为矢量', () => {
  // 历史 emoji 数据不被新推断覆盖
  const legacy = resolveTaskVisual('刷牙', '🦷');
  assert.equal(legacy.emoji, '🦷');
  assert.equal(legacy.mci, undefined);
  // 新矢量格式
  const vec = resolveTaskVisual('随便什么名字', 'mci:toothbrush');
  assert.equal(vec.mci, 'toothbrush');
  assert.equal(vec.tint, TASK_VECTORS['刷牙'].tint);
  // 礼物同理
  const reward = resolveRewardVisual('看动画片', 'mci:television-play');
  assert.equal(reward.mci, 'television-play');
  assert.ok(reward.tint);
});

test('建议图标与候选表格式一致：要么空串，要么合法 mci: 前缀', () => {
  assert.equal(suggestTaskIcon('刷牙'), MCI_PREFIX + 'toothbrush');
  assert.equal(suggestTaskIcon('完全无关的名字'), '');
  assert.equal(suggestRewardIcon('冰淇淋'), MCI_PREFIX + 'ice-cream');
  for (const choice of [...TASK_ICON_CHOICES, ...REWARD_ICON_CHOICES]) {
    assert.ok(typeof choice === 'string' && choice.length > 0);
  }
  // 候选表里的矢量图标必须都能被解析回矢量（无拼写错误）
  for (const choice of TASK_ICON_CHOICES.filter((c) => c.startsWith(MCI_PREFIX))) {
    const v = resolveTaskVisual('x', choice);
    assert.ok(v.mci, `候选 ${choice} 应解析为矢量`);
  }
});

test('所有矢量映射都带类别色，且无 emoji 混入', () => {
  for (const map of [TASK_VECTORS, REWARD_VECTORS]) {
    for (const [key, spec] of Object.entries(map)) {
      assert.match(spec.tint, /^#[0-9A-Fa-f]{6}$/, `${key} 的类别色格式`);
      assert.ok(spec.mci.length > 0);
    }
  }
});
test('旧任务按名称补图，未匹配显示星星，保留家长手选', () => {
  for (const [name, icon] of [
    ['讲礼貌', 'human-greeting'], ['主动打招呼', 'human-greeting'],
    ['吃蔬菜', 'carrot'], ['每天吃一点青菜', 'carrot'],
    ['思维机学习100题', 'numeric'], ['口算20题', 'numeric'],
    ['自己刷牙洗脸', 'toothbrush'], ['收拾玩具', 'teddy-bear'],
    ['早睡早起', 'weather-night'], ['帮忙做家务', 'broom'],
  ]) {
    for (const stored of [null, '', 'mci:check-circle-outline']) {
      assert.equal(resolveTaskVisual(name, stored).mci, icon);
    }
    assert.ok(TASK_ICON_CHOICES.includes('mci:' + icon));
    assert.equal(resolveTaskVisual(name, 'mci:palette').mci, 'palette');
  }
  assert.equal(resolveTaskVisual('新的小挑战').ion, 'star');
});
