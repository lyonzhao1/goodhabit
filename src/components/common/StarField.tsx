import React, { useEffect, useRef, useMemo } from 'react';
import { Animated, StyleSheet, View, Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

interface Star {
  x: number;
  y: number;
  size: number;
  opacity: Animated.Value;
  duration: number;
}

const STAR_COUNT = 12;
const STAR_CONFIGS: Omit<Star, 'opacity'>[] = Array.from({ length: STAR_COUNT }, (_, i) => ({
  x: (i * 83 + 47) % width,
  y: (i * 137 + 31) % (height * 0.8),
  size: 2 + (i % 4),
  duration: 2000 + (i * 300) % 2000,
}));

export default function StarField() {
  const animations = useRef<Animated.CompositeAnimation[]>([]);

  // 每个组件实例独立创建 Animated.Value，避免跨实例共享内存泄漏
  const stars: Star[] = useMemo(
    () =>
      STAR_CONFIGS.map((config, i) => ({
        ...config,
        opacity: new Animated.Value(i % 2 === 0 ? 0.2 : 0.8),
      })),
    [],
  );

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
  }, []);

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
