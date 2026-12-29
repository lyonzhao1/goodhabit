import * as Speech from 'expo-speech';

/**
 * 打卡语音奖励：不识字的孩子靠「听」获得成就感。
 * 用系统中文 TTS，语气按对幼儿说话调（稍慢、音高上扬）。
 *
 * 容错：旧安装包没有 expo-speech 原生模块、Web 无声、设备无中文语音时
 * 一律静默降级（动画反馈仍在），绝不让奖励流程报错。
 */
export function speakPraise(text: string): void {
  try {
    Speech.stop();
    Speech.speak(text, {
      language: 'zh-CN',
      rate: 0.95,
      pitch: 1.15,
      onError: () => {},
    });
  } catch {
    // 原生模块缺失等：静默降级
  }
}