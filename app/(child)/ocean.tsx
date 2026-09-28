import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { getChild } from '../../src/services/childService';
import { OCEAN_ANIMALS, getUnlockedAnimals } from '../../src/constants/oceanAnimals';
import { getAnimalFactSafe } from '../../src/constants/oceanAnimalFacts';
import { COLORS, FONTS, RADIUS, SPACING } from '../../src/constants/theme';
import { APP_ICONS, POINTS_MARK } from '../../src/constants/icons';
import { AnimalDossier } from '../../src/components/child/AnimalDossier';
import { LivingAnimal } from '../../src/components/child/animations/LivingAnimal';
import { OceanBackdrop } from '../../src/components/child/animations/OceanBackdrop';
import { GlowProgress } from '../../src/components/child/animations/GlowProgress';
import { AnimatedNumber } from '../../src/components/child/animations/AnimatedNumber';

/**
 * 儿童端 —— 星海探险
 *
 * 20 只海洋动物按积分阶梯排布。本轮改造重点：
 * 1. 点动物不再是「emoji + 一句话」的简陋弹窗，而是打开 AnimalDossier 图鉴：
 *    会动的动物、英文名、分类、体型/寿命/栖息地/深度、IUCN 保护等级、三条趣味知识。
 * 2. 已解锁的动物在网格里就会按各自的运动方式轻微游动/漂浮/发光，
 *    让整个页面是「活」的，而不是一张静态图鉴表。
 * 3. 未解锁的只显示极淡的轮廓 + 名字打码为「？？？」，不剧透，保留悬念。
 * 4. 叠加水下气泡背景、卡片交错入场、进度条流光。
 */
export default function OceanScreen() {
  const { selectedChild } = useModeStore();
  const { updateChild } = useChildStore();
  const { width } = useWindowDimensions();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  // 解锁完全由「累计积分 total_points」驱动（与 oceanAnimals.getUnlockedAnimals 一致），
  // current_points 是可在星愿池消费余额，会随兑换减少，不能用来判定收集进度。
  const [totalPoints, setTotalPoints] = useState(0);

  useEffect(() => {
    if (!selectedChild) return;
    let mounted = true;
    getChild(selectedChild.id)
      .then((c) => {
        if (!mounted) return;
        setTotalPoints(c.total_points);
        updateChild(selectedChild.id, c);
      })
      .catch((e) => console.error('[Ocean] load child error:', e));
    return () => {
      mounted = false;
    };
  }, [selectedChild]);

  const { unlocked, nextAnimal } = useMemo(
    () => getUnlockedAnimals(totalPoints),
    [totalPoints]
  );
  const unlockedIds = useMemo(() => new Set(unlocked.map((a) => a.id)), [unlocked]);
  const unlockedCount = unlockedIds.size;
  const progress = unlockedCount / OCEAN_ANIMALS.length;

  // 三列网格：屏宽减去左右页边距与两个列间距
  const cardSize = (width - SPACING.lg * 2 - SPACING.sm * 2) / 3;

  if (!selectedChild) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <LinearGradient
          colors={['#0A1F33', '#123A5C', '#1B5E7E']}
          style={[styles.gradient, styles.center]}
        >
          <Ionicons name={APP_ICONS.info} size={28} color="rgba(255,255,255,0.8)" />
          <Text style={styles.noChild}>请先在家长模式选择小朋友</Text>
        </LinearGradient>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <LinearGradient colors={['#0A1F33', '#123A5C', '#1B5E7E']} style={styles.gradient}>
        <OceanBackdrop bubbleCount={12} />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {/* ===== 头部：收集进度 ===== */}
          <Animated.View entering={FadeInDown.duration(380)} style={styles.headerCard}>
            <View style={styles.headerTop}>
              <View>
                <Text style={styles.headerTitle}>星海探险</Text>
                <Text style={styles.headerSub}>
                  已收集 {unlockedCount} / {OCEAN_ANIMALS.length} 位朋友
                </Text>
              </View>
              <View style={styles.pointsBadge}>
                <Text style={styles.pointsMark}>{POINTS_MARK}</Text>
                <AnimatedNumber
                  value={totalPoints}
                  style={styles.pointsValue}
                  duration={600}
                />
              </View>
            </View>

            <GlowProgress
              progress={progress}
              height={12}
              color="#7EC8E3"
              trackColor="rgba(255,255,255,0.22)"
              style={styles.headerProgress}
            />

            {nextAnimal ? (
              <View style={styles.nextRow}>
                <Text style={styles.nextEmoji}>{nextAnimal.emoji}</Text>
                <Text style={styles.nextText}>
                  下一位神秘朋友还差 {Math.max(0, nextAnimal.unlockPoints - totalPoints)} 颗星星
                </Text>
              </View>
            ) : (
              <Text style={styles.allDone}>🎉 你已经集齐了整片星海！</Text>
            )}
          </Animated.View>

          {/* ===== 动物网格 ===== */}
          <View style={styles.grid}>
            {OCEAN_ANIMALS.map((animal, index) => {
              const unlocked = unlockedIds.has(animal.id);
              const fact = getAnimalFactSafe(animal.id, animal.name);
              return (
                <Animated.View
                  key={animal.id}
                  entering={FadeInDown.delay(60 + index * 40).duration(360)}
                  style={[styles.cardWrap, { width: cardSize }]}
                >
                  <Pressable
                    onPress={() => setSelectedId(animal.id)}
                    style={({ pressed }) => [
                      styles.card,
                      { height: cardSize * 1.12 },
                      unlocked
                        ? { backgroundColor: 'rgba(255,255,255,0.94)' }
                        : { backgroundColor: 'rgba(255,255,255,0.14)' },
                      pressed && styles.cardPressed,
                    ]}
                  >
                    {unlocked ? (
                      <LivingAnimal
                        emoji={animal.emoji}
                        motion={fact.motion}
                        size={cardSize * 0.36}
                        intensity={0.45}
                        glowColor={animal.color}
                      />
                    ) : (
                      <View style={styles.lockedWrap}>
                        {/* 极淡轮廓：让孩子知道「这里有东西」但看不清是什么 */}
                        <Text style={[styles.lockedEmoji, { fontSize: cardSize * 0.36 }]}>
                          {animal.emoji}
                        </Text>
                        <View style={styles.lockBadge}>
                          <Ionicons name={APP_ICONS.lock} size={13} color="#FFFFFF" />
                        </View>
                      </View>
                    )}

                    <Text
                      style={[styles.cardName, unlocked ? styles.cardNameOn : styles.cardNameOff]}
                      numberOfLines={1}
                    >
                      {unlocked ? animal.name : '？？？'}
                    </Text>

                    <View
                      style={[
                        styles.cardPoints,
                        unlocked && { backgroundColor: 'rgba(126,200,227,0.2)' },
                      ]}
                    >
                      <Text
                        style={[styles.cardPointsText, unlocked && { color: COLORS.primaryDark }]}
                      >
                        {POINTS_MARK} {animal.unlockPoints}
                      </Text>
                    </View>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        </ScrollView>
      </LinearGradient>

      {/* ===== 图鉴详情 ===== */}
      <AnimalDossier
        animalId={selectedId}
        unlocked={selectedId !== null && unlockedIds.has(selectedId)}
        currentPoints={totalPoints}
        onClose={() => setSelectedId(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0A1F33' },
  gradient: { flex: 1 },
  center: { justifyContent: 'center', alignItems: 'center', gap: SPACING.sm },
  noChild: { color: 'rgba(255,255,255,0.8)', fontSize: FONTS.regular },
  content: { padding: SPACING.lg, paddingBottom: SPACING.xxl },

  // 头部
  headerCard: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    marginBottom: SPACING.lg,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  headerTitle: { fontSize: FONTS.h2, fontWeight: '900', color: '#FFFFFF' },
  headerSub: { fontSize: FONTS.tiny, color: 'rgba(255,255,255,0.72)', marginTop: 3 },
  pointsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,217,61,0.2)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(255,217,61,0.4)',
  },
  pointsMark: { fontSize: FONTS.body, color: '#FFD93D', fontWeight: '900' },
  pointsValue: { fontSize: FONTS.h3, fontWeight: '900', color: '#FFD93D' },
  headerProgress: { marginBottom: SPACING.xs },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: SPACING.sm },
  nextEmoji: { fontSize: 22 },
  nextText: { fontSize: FONTS.tiny, color: 'rgba(255,255,255,0.85)', flex: 1 },
  allDone: {
    fontSize: FONTS.small,
    color: '#FFD93D',
    fontWeight: '800',
    textAlign: 'center',
    marginTop: SPACING.sm,
  },

  // 网格
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },
  cardWrap: { marginBottom: 0 },
  card: {
    borderRadius: RADIUS.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    gap: 3,
  },
  cardPressed: { transform: [{ scale: 0.95 }], opacity: 0.88 },
  cardName: { fontSize: FONTS.tiny, fontWeight: '700', marginTop: 2 },
  cardNameOn: { color: COLORS.textPrimary },
  cardNameOff: { color: 'rgba(255,255,255,0.55)' },
  cardPoints: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  cardPointsText: { fontSize: 11, color: 'rgba(255,255,255,0.8)', fontWeight: '700' },

  // 未解锁
  lockedWrap: { alignItems: 'center', justifyContent: 'center' },
  lockedEmoji: { opacity: 0.16 },
  lockBadge: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(10,31,51,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
