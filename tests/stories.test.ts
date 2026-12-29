import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_CREATURES } from '../src/constants/collectibles';
import { DEFAULT_TASKS } from '../src/constants/defaults';
import { ANSWERS, getIntroScript } from '../src/constants/introScripts';
import { getAnimalVisual } from '../src/constants/oceanAnimals';

test('每位伙伴有五句短故事、独立结尾和对应的插画', () => {
  const endings = new Set<string>();
  for (const friend of ALL_CREATURES) {
    const story = getIntroScript(friend.id);
    assert.ok(story, friend.name);
    assert.equal(story.length, 5);
    assert.ok(story.every(line => line.trim().length > 0 && line.length <= 18), friend.name);
    endings.add(story[4]);
    const { friendId } = getAnimalVisual(friend);
    assert.equal(friendId, friend.id);
    assert.ok(readFileSync(`assets/friends/${friendId}.png`).length > 1000);
  }
  assert.equal(endings.size, ALL_CREATURES.length);
});

test('全部默认习惯都可离线显示绘本图标', () => {
  for (const task of DEFAULT_TASKS) {
    const name = task.icon.replace(/^mci:/, '');
    assert.ok(readFileSync(`assets/habits/${name}.png`).length > 1000);
  }
});

test('每段先报名字，再给出解锁提示，最后留一道回想题', () => {
  for (const friend of ALL_CREATURES) {
    const story = getIntroScript(friend.id)!;
    assert.ok(story[0].includes(friend.name), friend.name);
    assert.ok(story[1].endsWith('。') || story[1].endsWith('！'), friend.name);
    assert.ok(story[4].endsWith('？'), friend.name);
    assert.ok(ANSWERS[friend.id]?.trim(), friend.name);
  }
});
