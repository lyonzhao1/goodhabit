import React, { useEffect } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import type { AnimalMotion } from '../../../constants/oceanAnimalFacts';
import type { DinoGlyphName } from '../../../constants/dinoGlyphs';
import DinoIcons from '../../common/DinoIcons';

/**
 * LivingAnimal —— 让 emoji 动物真正「活起来」
 *
 * 为什么不用 Lottie：
 * 20 个动物各配一份 Lottie JSON 需要额外找资源、增加体积，且 emoji 已经是
 * 孩子们熟悉的视觉语言。这里改用 Reanimated 程序化动画：按动物的运动方式
 * （游动/漂浮/爬行/喷射…）驱动位移、旋转、缩放与光晕呼吸，零资源、零体积、
 * 可随 OTA 更新，且颜色能自动跟随每个动物的主题色。
 *
 * 实现要点：
 * 用单个 0→1 的循环进度值 progress 驱动所有插值，而不是给每个属性各起一条
 * 动画。这样各属性天然同步，也便于用 intensity 统一调节幅度（列表里用小幅度、
 * 详情页用大幅度），避免同屏几十个动画各自为政导致掉帧。
 */

interface MotionSpec {
  /** 水平位移幅度（px） */
  dx: number;
  /** 垂直位移幅度（px） */
  dy: number;
  /** 旋转幅度（度） */
  rotate: number;
  /** 缩放终值 */
  scale: number;
  /** 单程时长（ms） */
  duration: number;
  /** 是否叠加光晕呼吸 */
  glow?: boolean;
  /** 是否往返播放。false = 单向循环（用于持续旋转） */
  reverse?: boolean;
  /** 是否用线性缓动（持续旋转时需要，否则会有顿挫感） */
  linear?: boolean;
}

const MOTION_SPECS: Record<AnimalMotion, MotionSpec> = {
  // 小鱼摆尾式游动：幅度小、频率快
  swim: { dx: 10, dy: 3, rotate: 7, scale: 1.02, duration: 1500 },
  // 大型海洋生物巡游：幅度大、节奏慢，显得沉稳
  cruise: { dx: 22, dy: 5, rotate: 3, scale: 1.01, duration: 2800 },
  // 水母漂浮：以垂直起伏 + 伞盖胀缩为主
  float: { dx: 4, dy: 14, rotate: 4, scale: 1.09, duration: 2200 },
  // 头足类喷射推进：快速收缩再舒展
  jet: { dx: 8, dy: 6, rotate: 5, scale: 0.9, duration: 1100 },
  // 螃蟹龙虾横行：水平为主，带一点颠簸
  crawl: { dx: 12, dy: 2, rotate: 5, scale: 1.0, duration: 1800 },
  // 海龟海星缓慢漂移：极慢，营造悠闲感
  drift: { dx: 16, dy: 6, rotate: 12, scale: 1.03, duration: 3600 },
  // 海獭海狮弹跳：垂直起落明显
  bounce: { dx: 5, dy: 16, rotate: 6, scale: 1.05, duration: 1300 },
  // 珊瑚海马原地摇摆：以旋转为主，几乎不位移
  sway: { dx: 3, dy: 4, rotate: 14, scale: 1.05, duration: 2600 },
  // 深海发光生物：叠加光晕呼吸
  glow: { dx: 9, dy: 5, rotate: 4, scale: 1.07, duration: 1700, glow: true },
  // 美人鱼：单向持续旋转 + 星光，传说生物专属
  magic: {
    dx: 6,
    dy: 10,
    rotate: 360,
    scale: 1.12,
    duration: 4200,
    glow: true,
    reverse: false,
    linear: true,
  },
  // 恐龙篇：大型四足恐龙踏地，垂直起伏明显、节奏慢
  stomp: { dx: 6, dy: 9, rotate: 3, scale: 1.04, duration: 2100 },
  // 恐龙篇：兽脚类低身前行的搜索感，水平位移大、幅度稳
  prowl: { dx: 18, dy: 4, rotate: 5, scale: 1.02, duration: 1600 },
  // 恐龙篇：拍翼飞行，上下幅度与水平位移都大
  fly: { dx: 20, dy: 13, rotate: 8, scale: 1.05, duration: 1700 },
};

interface Props {
  emoji: string;
  /** 有专属矢量字形时优先渲染字形（恐龙/海马），名字与形象一一对应 */
  glyph?: string;
  motion: AnimalMotion;
  /** emoji 字号，同时决定容器与光晕大小 */
  size?: number;
  /** 动画幅度倍率：列表卡片用 0.5 左右，详情页用 1 */
  intensity?: number;
  /** 光晕颜色，默认取动物主题色 */
  glowColor?: string;
  /** 是否播放动画。列表滚动时可关掉省性能 */
  active?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function LivingAnimal({
  emoji,
  glyph,
  motion,
  size = 64,
  intensity = 1,
  glowColor = '#7EC8E3',
  active = true,
  style,
}: Props) {
  const spec = MOTION_SPECS[motion] ?? MOTION_SPECS.swim;
  const progress = useSharedValue(0);
  const glowProgress = useSharedValue(0);

  useEffect(() => {
    if (!active) {
      // 停用时归零，避免残留位移导致布局跳动
      progress.value = withTiming(0, { duration: 200 });
      glowProgress.value = withTiming(0, { duration: 200 });
      return;
    }
    const duration = spec.duration / Math.max(0.3, intensity);
    progress.value = withRepeat(
      withTiming(1, {
        duration,
        easing: spec.linear ? Easing.linear : Easing.inOut(Easing.sin),
      }),
      -1,
      spec.reverse !== false
    );
    if (spec.glow) {
      glowProgress.value = withRepeat(
        withTiming(1, { duration: duration * 0.8, easing: Easing.inOut(Easing.quad) }),
        -1,
        true
      );
    }
  }, [motion, intensity, active]);

  const bodyStyle = useAnimatedStyle(() => {
    const p = progress.value;
    const k = intensity;
    return {
      transform: [
        { translateX: p * spec.dx * k },
        { translateY: p * spec.dy * k },
        { rotate: `${p * spec.rotate * (spec.linear ? 1 : k)}deg` },
        { scale: 1 + (spec.scale - 1) * p * k },
      ],
    };
  });

  const glowStyle = useAnimatedStyle(() => {
    if (!spec.glow) return { opacity: 0 };
    const g = glowProgress.value;
    return {
      opacity: interpolate(g, [0, 1], [0.25, 0.7]),
      transform: [{ scale: interpolate(g, [0, 1], [0.85, 1.25]) }],
    };
  });

  const box = size * 1.6;

  return (
    <View style={[styles.wrap, { width: box, height: box }, style]}>
      {spec.glow ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glow,
            {
              width: size * 1.5,
              height: size * 1.5,
              borderRadius: size * 0.75,
              backgroundColor: glowColor,
            },
            glowStyle,
          ]}
        />
      ) : null}
      <Animated.View style={[styles.body, bodyStyle]}>
        {glyph ? (
          <DinoIcons name={glyph as DinoGlyphName} size={size * 1.2} color={glowColor} />
        ) : (
          <Text style={{ fontSize: size, lineHeight: size * 1.2 }}>{emoji}</Text>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', opacity: 0 },
  body: { alignItems: 'center', justifyContent: 'center' },
});

export default LivingAnimal;
