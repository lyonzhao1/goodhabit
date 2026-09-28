import React, { useEffect, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { Easing, useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/**
 * AnimatedNumber —— 数字滚动增长
 *
 * 儿童 App 里「积分 +5」如果瞬间跳变，孩子感知不到自己挣到了东西。
 * 让数字从旧值滚到新值，配合星星飞入的动画，才能形成完整的奖励闭环。
 *
 * 实现说明：
 * 插值在 UI 线程（worklet）跑以保证流畅，但 Text 的内容更新必须回到 JS 线程，
 * 所以用 useAnimatedReaction 监听取整后的值，变化时通过 scheduleOnRN 回传。
 * 这里刻意用 react-native-worklets 的 scheduleOnRN 而非 reanimated 的 runOnJS
 * —— 后者在 Reanimated 4 已标记 @deprecated。
 */

interface Props {
  value: number;
  style?: StyleProp<TextStyle>;
  /** 滚动时长，默认 700ms。太长会让孩子等得着急 */
  duration?: number;
  prefix?: string;
  suffix?: string;
}

export function AnimatedNumber({ value, style, duration = 700, prefix = '', suffix = '' }: Props) {
  const progress = useSharedValue(value);
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    progress.value = withTiming(value, { duration, easing: Easing.out(Easing.cubic) });
  }, [value, duration]);

  useAnimatedReaction(
    () => Math.round(progress.value),
    (current, previous) => {
      // 只在整数真正变化时才回传，避免每帧都触发 JS 线程 setState
      if (current !== previous) {
        scheduleOnRN(setDisplay, current);
      }
    },
    []
  );

  return (
    <Text style={style}>
      {prefix}
      {display}
      {suffix}
    </Text>
  );
}

export default AnimatedNumber;
