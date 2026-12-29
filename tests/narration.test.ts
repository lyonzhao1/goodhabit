import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chooseMandarin, delivery } from '../src/utils/narration';
import { INTRO_EDITION, INTRO_SCRIPTS } from '../src/constants/introScripts';

test('普通话优先，粤语或其他语言不能抢占普通话声线', () => {
  const voice = (language: string, name: string, quality = 'Default') =>
    ({ language, name, identifier: name, quality });
  const voices = [voice('zh-HK', '女声'), voice('en-US', 'Tingting'), voice('zh_TW', 'Meijia')];
  assert.equal(chooseMandarin(voices.slice(0, 2)), undefined);
  assert.equal(chooseMandarin([...voices, voice('zh-CN', '普通话'), voice('zh-Hans-CN', '婷婷', 'Enhanced')]), '婷婷');
  assert.equal(chooseMandarin([]), undefined);
});

test('问句留出接话时间，结尾放慢，所有分镜都给朗读留足时间', () => {
  assert.ok(delivery('在哪里？', 2).gap >= 1500);
  assert.ok(delivery('找到了。', 4).rate < delivery('找到了。', 1).rate);
  for (const story of Object.values(INTRO_SCRIPTS)) {
    story.forEach((line, i) => {
      const style = delivery(line, i);
      assert.ok(style.cap >= line.length * 330 + style.gap);
      assert.ok(Math.abs(style.pitch - 1) <= 0.05);
    });
  }
});

test('38 段故事各自有录音，每段有四个依次递增的字幕切换时间', async () => {
  // 测试环境没有手机端的素材加载器，用文件路径代替打包后的编号。
  const { createRequire } = await import('node:module');
  const loader = createRequire(import.meta.url);
  loader.extensions['.mp3'] = (module, path) => { module.exports = path; };
  try {
    const { recordings, RECORDING_EDITION } = loader('../src/constants/recordings') as typeof import('../src/constants/recordings');
    assert.equal(RECORDING_EDITION, INTRO_EDITION, "录音和字幕版本不符会退回系统朗读");
    assert.deepEqual(Object.keys(recordings), Object.keys(INTRO_SCRIPTS));
    for (const [id, story] of Object.entries(INTRO_SCRIPTS)) {
      const recording = recordings[Number(id)];
      assert.ok(recording);
      assert.ok(String(recording.source).endsWith('/' + id + '.mp3'));
      if (recording.captions) assert.equal(recording.captions.length, story.length);
      assert.equal(recording.cues.length, story.length - 1);
      recording.cues.forEach((time, i) => assert.ok(time > (recording.cues[i - 1] ?? 0)));
    }
  } finally {
    delete loader.extensions['.mp3'];
  }
});
