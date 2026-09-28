import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View, useWindowDimensions } from 'react-native';

const STAR_COUNT = 12;

interface Star {
  x: number;
  y: number;
  size: number;
  opacity: Animated.Value;
  duration: number;
}

export default function StarField() {
  // 用 useWindowDimensions 而不是模块级 Dimensions.get，
  // 保证 Web 端窗口变化 / 折叠屏展开后星星位置重新计算
  const { width, height } = useWindowDimensions();

  // 预生成固定星星，避免每次渲染随机位置；
  // 尺寸变化时重新生成，因此放在 useMemo 里而不是模块作用域
  const stars = useMemo<Star[]>(
    () =>
      Array.from({ length: STAR_COUNT }, (_, i) => ({
        x: (i * 83 + 47) % width,
        y: (i * 137 + 31) % (height * 0.8),
        size: 2 + (i % 4),
        opacity: new Animated.Value(i % 2 === 0 ? 0.2 : 0.8),
        duration: 2000 + ((i * 300) % 2000),
      })),
    [width, height]
  );

  const animations = useRef<Animated.CompositeAnimation[]>([]);

  useEffect(() => {
    animations.current = stars.map((star) => {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(star.opacity, {
            toValue: 0.9,
            duration: star.duration,
            useNativeDriver: true,
          }),
          Animated.timing(star.opacity, {
            toValue: 0.1,
            duration: star.duration,
            useNativeDriver: true,
          }),
        ]),
      );
      anim.start();
      return anim;
    });

    return () => {
      animations.current.forEach((a) => a.stop());
    };
  }, [stars]);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {stars.map((star, i) => (
        <Animated.View
          key={i}
          style={[
            styles.star,
            {
              left: star.x,
              top: star.y,
              width: star.size,
              height: star.size,
              borderRadius: star.size / 2,
              opacity: star.opacity,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
});
