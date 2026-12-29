import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

/**
 * OceanBackdrop —— 水下氛围背景
 *
 * 星海探险页原本只有一层静态渐变，缺少「身在海里」的沉浸感。
 * 这里叠加两层程序化动画：
 *   1. 气泡：从底部上浮，带左右轻微摆动，升到顶部前淡出
 *   2. 光斑：水面透下来的光柱，缓慢横向漂移 + 透明度呼吸
 *
 * 全部用 Reanimated 在 UI 线程跑，不占 JS 线程。气泡位置用固定种子的伪随机
 * 生成，保证每次进入页面分布一致，不会因为重新随机而闪变。
 */

interface BubbleConfig {
  size: number;
  left: number;
  duration: number;
  delay: number;
  sway: number;
}

function Bubble({
  config,
  height,
  color,
}: {
  config: BubbleConfig;
  height: number;
  color: string;
}) {
  const rise = useSharedValue(0);
  const sway = useSharedValue(0);

  useEffect(() => {
    rise.value = withRepeat(
      withDelay(
        config.delay,
        withTiming(1, { duration: config.duration, easing: Easing.linear })
      ),
      -1,
      false
    );
    sway.value = withRepeat(
      withTiming(1, { duration: config.duration / 4, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [config.delay, config.duration]);

  // 用 translateY 而非 bottom 做上浮：bottom 是布局属性，每帧触发 native 布局；
  // transform 走合成线程，低端平板不掉帧
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(rise.value, [0, 1], [0, -(height + config.size * 2)]) },
      { translateX: interpolate(sway.value, [0, 1], [-config.sway, config.sway]) },
    ],
    // 刚出现和快消失时淡入淡出，避免气泡凭空出现或突然消失
    opacity: interpolate(rise.value, [0, 0.08, 0.75, 1], [0, 0.6, 0.4, 0]),
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.bubble,
        {
          left: config.left,
          bottom: -config.size,
          width: config.size,
          height: config.size,
          borderRadius: config.size / 2,
          backgroundColor: color,
        },
        style,
      ]}
    />
  );
}

function LightShaft({ index, width }: { index: number; width: number }) {
  const drift = useSharedValue(0);

  useEffect(() => {
    drift.value = withRepeat(
      withTiming(1, { duration: 6000 + index * 1800, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, [index]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(drift.value, [0, 0.5, 1], [0.05, 0.14, 0.05]),
    transform: [
      { translateX: interpolate(drift.value, [0, 1], [-18, 18]) },
      { scaleX: interpolate(drift.value, [0, 1], [0.9, 1.15]) },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.shaft,
        { left: width * (0.08 + index * 0.28), width: width * (0.16 + index * 0.05) },
        style,
      ]}
    />
  );
}

interface Props {
  /** 气泡数量，0 表示关闭气泡层 */
  bubbleCount?: number;
  /** 是否显示水面光柱 */
  showShafts?: boolean;
  /** 气泡填充色 */
  bubbleColor?: string;
}

export function OceanBackdrop({
  bubbleCount = 14,
  showShafts = true,
  bubbleColor = 'rgba(255,255,255,0.45)',
}: Props) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.width || height !== size.height) {
      setSize({ width, height });
    }
  };

  const bubbles = useMemo<BubbleConfig[]>(() => {
    if (!size.width || bubbleCount <= 0) return [];
    // 固定种子伪随机：同一台设备每次进入页面气泡分布一致
    let seed = 20260917;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    return Array.from({ length: bubbleCount }, () => {
      const s = 5 + rand() * 13;
      return {
        size: s,
        left: rand() * (size.width - s),
        duration: 7000 + rand() * 9000,
        delay: rand() * 8000,
        sway: 4 + rand() * 12,
      };
    });
  }, [bubbleCount, size.width]);

  const shaftCount = size.width > 0 ? Math.min(3, Math.max(2, Math.round(size.width / 180))) : 0;

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents="none">
      {showShafts
        ? Array.from({ length: shaftCount }, (_, i) => (
            <LightShaft key={i} index={i} width={size.width} />
          ))
        : null}
      {bubbles.map((config, i) => (
        <Bubble key={i} config={config} height={size.height} color={bubbleColor} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.9)',
  },
  shaft: {
    position: 'absolute',
    top: -40,
    height: '130%',
    backgroundColor: 'rgba(255,255,255,0.5)',
    transform: [{ rotate: '12deg' }],
    opacity: 0.08,
  },
});

export default OceanBackdrop;
