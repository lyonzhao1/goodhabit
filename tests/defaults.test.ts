// 默认任务 / 礼物 / 扣分模板的数据不变量测试
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TASKS,
  DEFAULT_REWARDS,
  DEFAULT_PENALTIES,
  TASK_TEMPLATE_GROUPS,
  ALL_TEMPLATE_TASKS,
} from '../src/constants/defaults';
import { MCI_PREFIX } from '../src/constants/icons';

test('模板任务名全局唯一（一键添加的去重前提）', () => {
  const names = ALL_TEMPLATE_TASKS.map((t) => t.name);
  assert.equal(new Set(names).size, names.length, '存在重名任务模板');
});

test('任务分值均为正整数，图标为合法 mci: 格式', () => {
  for (const t of ALL_TEMPLATE_TASKS) {
    assert.ok(Number.isInteger(t.points) && t.points > 0, `${t.name} 分值非法`);
    assert.ok(t.icon.startsWith(MCI_PREFIX), `${t.name} 图标应为矢量格式`);
  }
});

test('基础任务组与 DEFAULT_TASKS 完全一致（老用户一键添加行为不变）', () => {
  const basic = TASK_TEMPLATE_GROUPS.find((g) => g.key === 'basic');
  assert.ok(basic);
  assert.deepEqual(basic.tasks, DEFAULT_TASKS);
});

test('扣分模板：分值 5~15 的正数（单次不超过孩子一天能挣的量）', () => {
  for (const p of DEFAULT_PENALTIES) {
    assert.ok(Number.isInteger(p.points) && p.points >= 5 && p.points <= 15, `${p.name} 扣分越界`);
    assert.ok(p.icon.length > 0);
  }
});

test('默认礼物：价格为正整数，图标为合法 mci: 格式', () => {
  for (const r of DEFAULT_REWARDS) {
    assert.ok(Number.isInteger(r.pointsCost) && r.pointsCost > 0, `${r.name} 价格非法`);
    assert.ok(r.icon.startsWith(MCI_PREFIX), `${r.name} 图标应为矢量格式`);
  }
});