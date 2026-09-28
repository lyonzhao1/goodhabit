import React, { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { COLORS } from '../../../constants/theme';

/**
 * GlowProgress —— 会流动的进度条
 *
 * 原来 ocean.tsx / index.tsx 里的进度条是静态 width 百分比，数值变化时
 * 「啪」地跳过去，孩子感受不到「正在接近目标」的过程。这里改成：
 *   1. 宽度用 spring 过渡，有弹性推进感
 *   2. 表面叠一道循环流光，让进度条看起来是「活」的
 *   3. 快满时（>=0.85）整体发光，制造「就差一点」的期待感
 *
 * 两个实现上的坑（已规避）：
 * - 不用 CSS filter: blur 做光晕。React Native 在 Android 上对 filter 支持
 *   不完整，改用「比轨道大一圈的半透明色块 + opacity 动画」模拟发光。
 * - 光晕层必须放在 overflow:hidden 的轨道**外面**，否则会被裁掉。
 *   所以结构是 wrap(不裁剪) > [glowLayer, track(裁剪) > fill > shimmer]。
 *
 * 注意 withSpring 在 Reanimated 4 的默认配置已改为 { damping:120, mass:4,
 * stiffness:900 }（比 v3 硬很多），这里显式给出适合儿童 UI 的柔和参数。
 */

interface Props {
  /** 0 ~ 1 */
  progress: number;
  height?: number;
  color?: string;
  trackColor?: string;
  /** 是否播放流光 */
  shimmer?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function GlowProgress({
  progress,
  height = 12,
  color = COLORS.primary,
  trackColor = 'rgba(255,255,255,0.35)',
  shimmer = true,
  style,
}: Props) {
  const clamped = Math.max(0, Math.min(1, progress));
  const width = useSharedValue(clamped);
  const flow = useSharedValue(0);
  const glow = useSharedValue(0);

  useEffect(() => {
    width.value = withSpring(clamped, { damping: 18, stiffness: 120, mass: 0.8 });
    glow.value = withTiming(clamped >= 0.85 ? 1 : 0, { duration: 500 });
  }, [clamped]);

  useEffect(() => {
    if (!shimmer) return;
    flow.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.quad) }),
      -1,
      false
    );
  }, [shimmer]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${interpolate(width.value, [0, 1], [0, 100])}%`,
  }));

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(flow.value, [0, 1], [-70, 320]) }],
    opacity: interpolate(flow.value, [0, 0.25, 0.75, 1], [0, 0.6, 0.6, 0]),
  }));

  // 三层递进的半透明光晕，替代 blur
  const glowStyle = useAnimatedStyle(() => ({
    opacity: interpolate(glow.value, [0, 1], [0, 1]),
  }));

  return (
    <View style={[styles.wrap, { height: height + 16 }, style]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glowOuter,
          {
            height: height + 16,
            borderRadius: (height + 16) / 2,
            backgroundColor: color,
            opacity: 0,
          },
          glowStyle,
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.glowInner,
          {
            height: height + 8,
            borderRadius: (height + 8) / 2,
            backgroundColor: color,
          },
          glowStyle,
        ]}
      />

      <View
        style={[
          styles.track,
          { height, borderRadius: height / 2, backgroundColor: trackColor },
        ]}
      >
        <Animated.View
          style={[styles.fill, { borderRadius: height / 2, backgroundColor: color }, fillStyle]}
        >
          {shimmer ? (
            <Animated.View pointerEvents="none" style={[styles.shimmer, shimmerStyle]} />
          ) : null}
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { justifyContent: 'center' },
  // 外层光晕更淡更大，内层更实更小，两层叠加近似柔和发光
  glowOuter: { position: 'absolute', left: -6, right: -6, opacity: 0.16 },
  glowInner: { position: 'absolute', left: -2, right: -2, opacity: 0.3 },
  track: { overflow: 'hidden', justifyContent: 'center' },
  fill: { height: '100%', overflow: 'hidden', justifyContent: 'center' },
  shimmer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 46,
    backgroundColor: 'rgba(255,255,255,0.8)',
    transform: [{ skewX: '-18deg' }],
  },
});

export default GlowProgress;
