import React, { useEffect, memo } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  FadeIn,
  ZoomIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { getAnimalVisual } from '../../constants/oceanAnimals';
import {
  CHAPTERS,
  getCreatureChapter,
  type Collectible,
} from '../../constants/collectibles';
import { FONTS, RADIUS, SPACING, hexToRgba, readableOn, lighten } from '../../constants/theme';
import { APP_ICONS } from '../../constants/icons';
import { getIntroScript } from '../../constants/introScripts';
import VisualIcon from '../common/VisualIcon';

/**
 * UnlockModal —— 新朋友解锁庆祝
 *
 * 设计原则：每只动物有自己的「登场氛围」，而不是千篇一律的深色卡片。
 * - 背景光晕、旋转光芒、徽章描边、按钮渐变全部由 animal.color 派生；
 * - 彩屑用 ★ 文本字形 + 圆点混合（可着色、全平台一致），16 颗错峰飘落；
 * - 全部动画跑在 Reanimated UI 线程，不占 JS 线程，低端平板也流畅。
 */

interface UnlockModalProps {
  visible: boolean;
  /** 海洋动物或恐龙都满足 Collectible 结构 */
  animal: Collectible | null;
  onClose: () => void;
  /** 提供时展示「看故事短片」入口 */
  onWatchIntro?: () => void;
}

// ---------- 彩屑 ----------
interface ConfettiSeed {
  left: number;      // 0~1 屏宽比例
  delay: number;
  duration: number;
  size: number;
  drift: number;     // 水平漂移 px
  spin: number;      // 旋转角度
  color: string;
  star: boolean;     // ★ 字形 or 圆点
}

/** 固定种子伪随机：同一只动物每次解锁彩屑形态一致，不闪变 */
function makeConfetti(animal: Collectible, screenW: number): ConfettiSeed[] {
  let seed = animal.id * 7919 + 13;
  const rand = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const palette = [animal.color, '#FFD93D', '#FFFFFF', '#FFAC85', lighten(animal.color, 0.35)];
  return Array.from({ length: 16 }, (_, i) => ({
    left: rand(),
    delay: rand() * 650,
    duration: 1700 + rand() * 1100,
    size: 10 + rand() * 13,
    drift: (rand() - 0.5) * 90,
    spin: 180 + rand() * 360,
    color: palette[i % palette.length],
    star: rand() > 0.4,
  })).map((s) => ({ ...s, left: s.left * screenW }));
}

function ConfettiPiece({ seed, screenH }: { seed: ConfettiSeed; screenH: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(
      seed.delay,
      withTiming(1, { duration: seed.duration, easing: Easing.in(Easing.quad) })
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(t.value, [0, 0.08, 0.72, 1], [0, 1, 1, 0]),
    transform: [
      { translateY: interpolate(t.value, [0, 1], [-50, screenH + 30]) },
      { translateX: t.value * seed.drift },
      { rotate: `${t.value * seed.spin}deg` },
    ],
  }));

  if (seed.star) {
    return (
      <Animated.Text
        pointerEvents="none"
        style={[
          styles.confettiStar,
          { left: seed.left, fontSize: seed.size, color: seed.color, lineHeight: seed.size * 1.2 },
          style,
        ]}
      >
        ★
      </Animated.Text>
    );
  }
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.confettiDot,
        {
          left: seed.left,
          width: seed.size * 0.55,
          height: seed.size * 0.55,
          borderRadius: seed.size * 0.28,
          backgroundColor: seed.color,
        },
        style,
      ]}
    />
  );
}

// ---------- 旋转光芒 ----------
function Sunburst({ color }: { color: string }) {
  const spin = useSharedValue(0);
  useEffect(() => {
    spin.value = withRepeat(
      withTiming(1, { duration: 14000, easing: Easing.linear }),
      -1,
      false
    );
  }, []);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value * 360}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[styles.sunburst, style]}>
      {Array.from({ length: 8 }, (_, i) => (
        <View
          key={i}
          style={[
            styles.ray,
            {
              backgroundColor: hexToRgba(color, 0.28),
              transform: [{ rotate: `${i * 45}deg` }, { translateY: -78 }],
            },
          ]}
        />
      ))}
    </Animated.View>
  );
}

// ---------- 徽章光晕呼吸 ----------
function GlowRing({ color }: { color: string }) {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(
      withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
  }, []);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(pulse.value, [0, 1], [0.4, 0.12]),
    transform: [{ scale: interpolate(pulse.value, [0, 1], [0.92, 1.22]) }],
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.glowRing, { backgroundColor: hexToRgba(color, 0.5) }, style]}
    />
  );
}

function UnlockModal({ visible, animal, onClose, onWatchIntro }: UnlockModalProps) {
  const { width: screenW, height: screenH } = useWindowDimensions();

  if (!animal) return null;

  const chapter = CHAPTERS[getCreatureChapter(animal.id)];
  const confetti = makeConfetti(animal, screenW);
  const btnText = readableOn(animal.color);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {/* 动物主题色氛围光（三层同心圆模拟径向渐变） */}
        <View pointerEvents="none" style={styles.ambient}>
          <View style={[styles.ambientCircle, { width: 460, height: 460, borderRadius: 230, backgroundColor: hexToRgba(animal.color, 0.1) }]} />
          <View style={[styles.ambientCircle, { width: 320, height: 320, borderRadius: 160, backgroundColor: hexToRgba(animal.color, 0.12) }]} />
          <View style={[styles.ambientCircle, { width: 200, height: 200, borderRadius: 100, backgroundColor: hexToRgba(animal.color, 0.14) }]} />
        </View>

        {/* 彩屑飘落 */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {visible
            ? confetti.map((seed, i) => <ConfettiPiece key={`${animal.id}-${i}`} seed={seed} screenH={screenH} />)
            : null}
        </View>

        <Animated.View
          entering={ZoomIn.springify().damping(13).stiffness(120)}
          style={[styles.card, { borderColor: hexToRgba(animal.color, 0.45) }]}
        >
          {/* 顶部主题色渐变条 */}
          <LinearGradient
            colors={[animal.color, lighten(animal.color, 0.4)]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.accentBar}
          />

          {/* 篇章徽章 */}
          <Animated.View entering={FadeIn.delay(150)} style={[styles.chapterChip, { backgroundColor: hexToRgba(animal.color, 0.16) }]}>
            <Text style={[styles.chapterText, { color: lighten(animal.color, 0.45) }]}>
              {chapter.tabLabel} · 新朋友来啦！
            </Text>
          </Animated.View>

          {/* 登场舞台：光芒 + 光晕 + 徽章 */}
          <View style={styles.stage}>
            <Sunburst color={animal.color} />
            <GlowRing color={animal.color} />
            <Animated.View entering={ZoomIn.springify().damping(11).delay(120)}>
              <LinearGradient
                colors={[hexToRgba(animal.color, 0.3), hexToRgba(animal.color, 0.08)]}
                style={[styles.badge, { borderColor: hexToRgba(animal.color, 0.65) }]}
              >
                <VisualIcon spec={getAnimalVisual(animal)} size={94} color={animal.color} />
              </LinearGradient>
            </Animated.View>
          </View>

          <Text style={[styles.name, { color: lighten(animal.color, 0.3) }]}>{animal.name}</Text>

          <View style={[styles.descBox, { borderColor: hexToRgba(animal.color, 0.25) }]}>
            <Text style={styles.desc}>{getIntroScript(animal.id)?.[1] ?? animal.description}</Text>
          </View>

          {onWatchIntro ? (
            <Pressable
              onPress={onWatchIntro}
              style={({ pressed }) => [styles.introBtnWrap, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel={`观看${animal.name}的特点介绍`}
            >
              <LinearGradient
                colors={[animal.color, lighten(animal.color, 0.28)]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.introBtn}
              >
                <Ionicons name={APP_ICONS.enable} size={20} color={btnText} />
                <Text style={[styles.introBtnText, { color: btnText }]}>听听我的特点</Text>
              </LinearGradient>
            </Pressable>
          ) : null}

          <Pressable
            onPress={onClose}
            style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`收下新朋友 ${animal.name}`}
          >
            <Text style={styles.closeBtnText}>回去打卡</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}

export default memo(UnlockModal);

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(4,28,36,0.86)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  ambient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ambientCircle: { position: 'absolute' },
  confettiStar: { position: 'absolute', top: 0, fontWeight: '900' },
  confettiDot: { position: 'absolute', top: 0 },

  card: {
    backgroundColor: '#103F4B',
    borderRadius: RADIUS.xxl,
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.lg,
    alignItems: 'center',
    width: '100%',
    maxWidth: 360,
    overflow: 'hidden',
    borderWidth: 1.5,
  },
  accentBar: {
    alignSelf: 'stretch',
    height: 5,
    marginHorizontal: -SPACING.xl,
    marginBottom: SPACING.md,
  },
  chapterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    marginBottom: SPACING.sm,
  },
  chapterEmoji: { fontSize: 15 },
  chapterText: { fontSize: FONTS.small, fontWeight: '800' },

  stage: {
    width: 220,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  sunburst: {
    position: 'absolute',
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ray: {
    position: 'absolute',
    width: 4,
    height: 64,
    borderRadius: 2,
  },
  glowRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
  },
  badge: {
    width: 136,
    height: 136,
    borderRadius: 68,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },

  name: {
    fontSize: FONTS.heading,
    fontWeight: '900',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  descBox: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    width: '100%',
    borderWidth: 1,
  },
  desc: {
    fontSize: FONTS.regular,
    color: 'rgba(255,255,255,0.78)',
    textAlign: 'center',
    lineHeight: 26,
  },
  introBtnWrap: { width: '100%', marginBottom: SPACING.sm },
  introBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
  },
  introBtnText: { fontSize: FONTS.regular, fontWeight: '900' },
  closeBtn: {
    paddingVertical: SPACING.sm + 2,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
    width: '100%',
    alignItems: 'center',
  },
  closeBtnText: { fontSize: FONTS.body, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },
  pressed: { opacity: 0.85 },
});