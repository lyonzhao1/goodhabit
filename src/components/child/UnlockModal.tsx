import React, { useEffect, useRef, memo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  useWindowDimensions,
} from 'react-native';
import { OceanAnimal, getAnimalVisual } from '../../constants/oceanAnimals';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import VisualIcon from '../common/VisualIcon';

// 彩屑配置：位置/延迟/字号集中管理，避免散落在 JSX 里
interface ConfettiSpec {
  emoji: string;
  left: `${number}%`;
  size: number;
  delay: number;
}

const CONFETTI: ConfettiSpec[] = [
  { emoji: '🎊', left: '6%', size: 28, delay: 0 },
  { emoji: '✨', left: '24%', size: 26, delay: 120 },
  { emoji: '🎉', left: '44%', size: 30, delay: 60 },
  { emoji: '⭐', left: '63%', size: 24, delay: 200 },
  { emoji: '🌟', left: '81%', size: 28, delay: 160 },
];

interface UnlockModalProps {
  visible: boolean;
  animal: OceanAnimal | null;
  onClose: () => void;
}

// 不直接 export default：文件末尾以 export default memo(UnlockModal) 导出（避免重渲染）
function UnlockModal({ visible, animal, onClose }: UnlockModalProps) {
  // 彩屑需要飘落整屏，高度用 useWindowDimensions 实时取
  const { height: screenHeight } = useWindowDimensions();
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const confettiAnims = useRef(CONFETTI.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (visible) {
      scaleAnim.setValue(0);
      rotateAnim.setValue(0);
      opacityAnim.setValue(0);
      confettiAnims.forEach((a) => a.setValue(0));

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 50,
          friction: 5,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(rotateAnim, { toValue: -0.1, duration: 100, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: 0.1, duration: 200, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: -0.05, duration: 150, useNativeDriver: true }),
          Animated.timing(rotateAnim, { toValue: 0, duration: 100, useNativeDriver: true }),
        ]),
        // 逐条飘落，用 transform 驱动（top 等布局属性不支持原生驱动）
        ...CONFETTI.map((item, i) =>
          Animated.sequence([
            Animated.delay(item.delay),
            Animated.timing(confettiAnims[i], {
              toValue: 1,
              duration: 1500,
              useNativeDriver: true,
            }),
          ])
        ),
      ]).start();
    }
  }, [visible]);

  if (!animal) return null;

  const rotate = rotateAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-30deg', '30deg'],
  });

  return (
    <Modal visible={visible} transparent animationType="none">
      <Animated.View style={[styles.overlay, { opacity: opacityAnim }]}>
        {/* 彩色纸屑效果 */}
        <View style={styles.confettiContainer} pointerEvents="none">
          {CONFETTI.map((item, i) => (
            <Animated.Text
              key={i}
              style={[
                styles.confetti,
                {
                  left: item.left,
                  fontSize: item.size,
                  opacity: confettiAnims[i].interpolate({
                    inputRange: [0, 0.15, 0.8, 1],
                    outputRange: [0, 1, 1, 0],
                  }),
                  transform: [
                    {
                      translateY: confettiAnims[i].interpolate({
                        inputRange: [0, 1],
                        outputRange: [-40, screenHeight],
                      }),
                    },
                    {
                      rotate: confettiAnims[i].interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '240deg'],
                      }),
                    },
                  ],
                },
              ]}
            >
              {item.emoji}
            </Animated.Text>
          ))}
        </View>

        <Animated.View
          style={[
            styles.container,
            { borderTopColor: animal.color, borderTopWidth: 6 },
            { transform: [{ scale: scaleAnim }, { rotate }] },
          ]}
        >
          <Text style={styles.congratsText}>新朋友来啦！</Text>

          <View style={[styles.animalBadge, { backgroundColor: animal.color + '25' }]}>
            <VisualIcon spec={getAnimalVisual(animal)} size={68} color={animal.color} />
          </View>

          <Text style={[styles.animalName, { color: animal.color }]}>{animal.name}</Text>

          <View style={styles.descContainer}>
            <Text style={styles.description}>{animal.description}</Text>
          </View>

          <TouchableOpacity
            style={[styles.closeBtn, { backgroundColor: animal.color }]}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={`收下新朋友 ${animal.name}`}
          >
            <Text style={styles.closeBtnText}>太棒啦！继续探索</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

export default memo(UnlockModal);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  confettiContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  confetti: {
    position: 'absolute',
    top: 0,
  },
  container: {
    backgroundColor: 'rgba(20,15,50,0.97)',
    borderRadius: RADIUS.xxl,
    padding: SPACING.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.3)',
  },
  congratsText: {
    fontSize: FONTS.large,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.85)',
    marginBottom: SPACING.sm,
  },
  animalBadge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  animalName: {
    fontSize: FONTS.heading,
    fontWeight: '800',
    marginBottom: SPACING.md,
  },
  descContainer: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    width: '100%',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  description: {
    fontSize: FONTS.regular,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    lineHeight: 26,
  },
  closeBtn: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    width: '100%',
    alignItems: 'center',
  },
  closeBtnText: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.white },
});
