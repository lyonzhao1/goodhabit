import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { POINTS_MARK } from '../../../constants/icons';

/**
 * FlyingStars —— 星星从任务卡飞向积分卡
 *
 * 这是「摘星星」页最核心的即时反馈：孩子点掉一个任务，几颗星星真的从
 * 那张卡片沿抛物线飞到顶部的积分卡里，紧接着积分数字滚动增长。
 * 没有这一段，奖励就只是「数字变了」；有了它，才是「我摘到了星星」。
 *
 * 轨迹实现：
 * x 用线性插值，y 在线性插值基础上减去 sin(t·π)·arc 形成一个拱形，
 * 比单纯用 easing 模拟重力更可控，也不会因为起终点高低差而变形。
 *
 * 字符选择：用 POINTS_MARK（★ 文本字形）而不是 ⭐ emoji。
 * 这是项目既定的设计约定 —— ★ 可被 color 着色、各平台渲染一致，
 * 且与海洋收集物「海星」的 ⭐ 明确区分，避免孩子混淆「积分」和「动物」。
 */

export interface StarBurst {
  /** 变化即触发一轮新的飞行，通常传 Date.now() */
  id: number;
  /** 起点，屏幕绝对坐标（measureInWindow 得到） */
  fromX: number;
  fromY: number;
  /** 终点，屏幕绝对坐标 */
  toX: number;
  toY: number;
  /** 星星数量，默认 5 */
  count?: number;
  /** 单颗飞行时长，默认 850ms */
  duration?: number;
}

interface Props {
  burst: StarBurst | null;
  /** 全部星星飞完后回调，用于此时再让积分数字开始滚动 */
  onFinished?: () => void;
  color?: string;
  size?: number;
}

interface StarSeed {
  key: number;
  delay: number;
  arc: number;
  offsetX: number;
  offsetY: number;
  scale: number;
}

/** 固定种子伪随机，让每轮飞行的散开形态自然但不失控 */
function makeSeeds(count: number, burstId: number): StarSeed[] {
  let seed = (burstId % 100000) + 7;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: count }, (_, i) => ({
    key: i,
    delay: i * 70 + rand() * 60,
    arc: 46 + rand() * 54,
    offsetX: (rand() - 0.5) * 46,
    offsetY: (rand() - 0.5) * 34,
    scale: 0.72 + rand() * 0.5,
  }));
}

function OneStar({
  fromX,
  fromY,
  toX,
  toY,
  seed,
  duration,
  color,
  size,
}: {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  seed: StarSeed;
  duration: number;
  color: string;
  size: number;
}) {
  const t = useSharedValue(0);

  useEffect(() => {
    t.value = withDelay(
      seed.delay,
      withTiming(1, { duration, easing: Easing.inOut(Easing.cubic) })
    );
  }, []);

  const style = useAnimatedStyle(() => {
    const p = t.value;
    const x = interpolate(p, [0, 1], [fromX + seed.offsetX * 0.3, toX]);
    const yBase = interpolate(p, [0, 1], [fromY + seed.offsetY * 0.3, toY]);
    // 拱形：中段抬高，形成抛物线观感
    const arc = Math.sin(p * Math.PI) * seed.arc;
    return {
      transform: [
        { translateX: x },
        { translateY: yBase - arc },
        // 起飞时放大、落地前缩小，强化「被吸进去」的感觉
        { scale: interpolate(p, [0, 0.18, 0.82, 1], [0.35, seed.scale * 1.25, seed.scale, 0.42]) },
        { rotate: `${interpolate(p, [0, 1], [0, 200 + seed.delay])}deg` },
      ],
      opacity: interpolate(p, [0, 0.1, 0.86, 1], [0, 1, 1, 0]),
    };
  });

  return (
    <Animated.Text
      pointerEvents="none"
      style={[
        styles.star,
        { color, fontSize: size, lineHeight: size * 1.25, marginLeft: -size / 2, marginTop: -size / 2 },
        style,
      ]}
    >
      {POINTS_MARK}
    </Animated.Text>
  );
}

export function FlyingStars({
  burst,
  onFinished,
  color = '#FFD93D',
  size = 26,
}: Props) {
  const [active, setActive] = useState<StarBurst | null>(null);
  const [seeds, setSeeds] = useState<StarSeed[]>([]);

  useEffect(() => {
    if (!burst) return;
    setActive(burst);
    setSeeds(makeSeeds(burst.count ?? 5, burst.id));

    const total = (burst.duration ?? 850) + (burst.count ?? 5) * 70 + 120;
    const timer = setTimeout(() => {
      setActive(null);
      onFinished?.();
    }, total);
    return () => clearTimeout(timer);
  }, [burst?.id]);

  if (!active) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {seeds.map((seed) => (
        <OneStar
          key={`${active.id}-${seed.key}`}
          fromX={active.fromX}
          fromY={active.fromY}
          toX={active.toX}
          toY={active.toY}
          seed={seed}
          duration={active.duration ?? 850}
          color={color}
          size={size}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  star: {
    position: 'absolute',
    left: 0,
    top: 0,
    fontWeight: '900',
    textShadowColor: 'rgba(255,180,0,0.55)',
    textShadowRadius: 8,
    textShadowOffset: { width: 0, height: 0 },
  },
});

export default FlyingStars;
