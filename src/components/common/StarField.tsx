import React, { useEffect, useRef } from 'react';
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

// 预生成固定星星，避免每次渲染随机位置
const STARS: Star[] = Array.from({ length: STAR_COUNT }, (_, i) => ({
  x: (i * 83 + 47) % width,
  y: (i * 137 + 31) % (height * 0.8),
  size: 2 + (i % 4),
  opacity: new Animated.Value(i % 2 === 0 ? 0.2 : 0.8),
  duration: 2000 + (i * 300) % 2000,
}));

export default function StarField() {
  const animations = useRef<Animated.CompositeAnimation[]>([]);

  useEffect(() => {
    animations.current = STARS.map((star) => {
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
        ])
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
      {STARS.map((star, i) => (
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
