import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { APP_ICONS } from '../../constants/icons';
import { OCEAN_ANIMALS, type OceanAnimal } from '../../constants/oceanAnimals';
import {
  IUCN_META,
  getAnimalFactSafe,
  type AnimalFact,
} from '../../constants/oceanAnimalFacts';
import { LivingAnimal } from './animations/LivingAnimal';
import { OceanBackdrop } from './animations/OceanBackdrop';

/**
 * AnimalDossier —— 星海朋友图鉴详情页
 *
 * 取代 ocean.tsx 里原来那个只有「emoji + 一句话」的简陋弹窗。
 * 解锁一个动物后，孩子能看到它会动、有名字、有分类、有体型寿命、
 * 有保护等级，还有三条趣味知识 —— 把「收集」变成「认识」。
 *
 * 关于视频：
 * AnimalFact 预留了 videoUrl 字段，但当前 APK 未打包 expo-video
 * （已实证 dex 中 0 命中），真视频需要重新构建安装包。在那之前，
 * 这里用 LivingAnimal 的程序化动画让动物真的在屏幕里游动/漂浮/发光，
 * 对儿童来说可交互的动画比被动看视频更抓人，且零体积、离线可用。
 * 将来接入视频时，只需在头部区域按 videoUrl 是否存在做条件渲染。
 */

/** 深度尺用对数刻度：动物深度跨度从 15 米到 4000 米，线性刻度会把浅海生物全挤在最左边 */
const MAX_DEPTH = 4000;
function depthToRatio(meters: number): number {
  if (meters <= 0) return 0;
  return Math.min(1, Math.log10(meters + 1) / Math.log10(MAX_DEPTH + 1));
}

interface Props {
  /** 要展示的动物 id，null 表示关闭 */
  animalId: number | null;
  /** 该动物是否已解锁。未解锁时只展示剪影与提示，不剧透内容 */
  unlocked: boolean;
  /** 当前积分，用于未解锁时提示还差多少 */
  currentPoints: number;
  onClose: () => void;
}

export function AnimalDossier({ animalId, unlocked, currentPoints, onClose }: Props) {
  const animal: OceanAnimal | undefined = useMemo(
    () => OCEAN_ANIMALS.find((a) => a.id === animalId),
    [animalId]
  );

  if (!animal) return null;

  const fact: AnimalFact = getAnimalFactSafe(animal.id, animal.name);
  const iucn = fact.iucn ? IUCN_META[fact.iucn] : null;
  const depthRatio = depthToRatio(fact.depthMeters);
  const stillNeed = Math.max(0, animal.unlockPoints - currentPoints);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View entering={FadeInUp.duration(260)} style={styles.sheet}>
          <LinearGradient
            colors={unlocked ? ['#EAF7FF', '#FFFFFF'] : ['#F1F2F4', '#FFFFFF']}
            style={styles.gradient}
          >
            {/* 下滑关闭的视觉提示 */}
            <View style={styles.handle} />

            {unlocked ? (
              <OceanBackdrop bubbleCount={9} showShafts={false} />
            ) : null}

            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {/* ===== 动物登场 ===== */}
              <View style={styles.stage}>
                {unlocked ? (
                  <Animated.View entering={ZoomIn.springify().damping(14).delay(80)}>
                    <LivingAnimal
                      emoji={animal.emoji}
                      motion={fact.motion}
                      size={96}
                      intensity={1}
                      glowColor={animal.color}
                    />
                  </Animated.View>
                ) : (
                  <View style={styles.lockedStage}>
                    <Text style={styles.lockedSilhouette}>{animal.emoji}</Text>
                    <View style={styles.lockBadge}>
                      <Ionicons name={APP_ICONS.lock} size={26} color="#FFFFFF" />
                    </View>
                  </View>
                )}
              </View>

              {/* ===== 名字与分类 ===== */}
              <Animated.View entering={FadeInDown.delay(140).duration(320)} style={styles.titleBlock}>
                <Text style={styles.name}>{unlocked ? animal.name : '？？？'}</Text>
                {unlocked && fact.enName ? (
                  <Text style={styles.enName}>{fact.enName}</Text>
                ) : null}
                <Text style={styles.category}>{unlocked ? fact.category : '还没解锁的神秘朋友'}</Text>

                {iucn ? (
                  <View style={[styles.iucnBadge, { backgroundColor: iucn.bg }]}>
                    <Ionicons name={APP_ICONS.shield} size={13} color={iucn.color} />
                    <Text style={[styles.iucnText, { color: iucn.color }]}>
                      IUCN {iucn.short} · {iucn.label}
                    </Text>
                  </View>
                ) : null}
              </Animated.View>

              {unlocked ? (
                <>
                  {/* ===== 档案数据 ===== */}
                  <Animated.View entering={FadeInDown.delay(200).duration(320)} style={styles.statGrid}>
                    <StatCell icon={APP_ICONS.ruler} label="体型" value={fact.sizeText} />
                    <StatCell icon={APP_ICONS.clock} label="寿命" value={fact.lifespanText} />
                    <StatCell icon={APP_ICONS.location} label="住在哪" value={fact.habitat} />
                    <StatCell icon={APP_ICONS.wave} label="活动深度" value={fact.depthText} />
                  </Animated.View>

                  {/* ===== 深度尺 ===== */}
                  {fact.depthMeters > 0 ? (
                    <Animated.View entering={FadeInDown.delay(280).duration(320)} style={styles.depthBox}>
                      <Text style={styles.sectionTitle}>它住在多深的地方？</Text>
                      <View style={styles.depthTrack}>
                        <LinearGradient
                          colors={['#BFE9FF', '#4FA8D8', '#1B4F72', '#0A1F33']}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={styles.depthGradient}
                        />
                        <Animated.View
                          entering={ZoomIn.springify().damping(12).delay(420)}
                          style={[styles.depthMarker, { left: `${depthRatio * 100}%` }]}
                        >
                          <Text style={styles.depthMarkerEmoji}>{animal.emoji}</Text>
                        </Animated.View>
                      </View>
                      <View style={styles.depthLabels}>
                        <Text style={styles.depthLabel}>海面</Text>
                        <Text style={styles.depthLabel}>1000 米</Text>
                        <Text style={styles.depthLabel}>4000 米</Text>
                      </View>
                    </Animated.View>
                  ) : null}

                  {/* ===== 趣味知识 ===== */}
                  <View style={styles.factsBlock}>
                    <Text style={styles.sectionTitle}>你知道吗？</Text>
                    {fact.facts.map((text, i) => (
                      <Animated.View
                        key={i}
                        entering={FadeInDown.delay(340 + i * 110).duration(340)}
                        style={styles.factCard}
                      >
                        <View style={[styles.factIndex, { backgroundColor: animal.color }]}>
                          <Text style={styles.factIndexText}>{i + 1}</Text>
                        </View>
                        <Text style={styles.factText}>{text}</Text>
                      </Animated.View>
                    ))}
                  </View>

                  {/* ===== 一句话简介 ===== */}
                  <Animated.View entering={FadeInDown.delay(700).duration(320)} style={styles.descBox}>
                    <Text style={styles.descText}>{animal.description}</Text>
                  </Animated.View>
                </>
              ) : (
                /* ===== 未解锁：不剧透，只给目标感 ===== */
                <Animated.View entering={FadeInDown.delay(200).duration(320)} style={styles.lockedBox}>
                  <Text style={styles.lockedTitle}>这位朋友还在睡觉</Text>
                  <Text style={styles.lockedDesc}>
                    再收集 {stillNeed} 颗星星就能唤醒它，
                    {'\n'}到时候它会告诉你自己的秘密。
                  </Text>
                  <View style={styles.lockedProgressTrack}>
                    <View
                      style={[
                        styles.lockedProgressFill,
                        {
                          width: `${Math.min(100, (currentPoints / animal.unlockPoints) * 100)}%`,
                          backgroundColor: animal.color,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.lockedProgressText}>
                    {currentPoints} / {animal.unlockPoints} ⭐
                  </Text>
                </Animated.View>
              )}
            </ScrollView>

            {/* ===== 关闭 ===== */}
            <View style={styles.footer}>
              <Pressable
                onPress={onClose}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.pressed]}
              >
                <Text style={styles.closeBtnText}>
                  {unlocked ? '我记住啦' : '回去继续努力'}
                </Text>
              </Pressable>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

function StatCell({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={styles.statCell}>
      <View style={styles.statIconRow}>
        <Ionicons name={icon as any} size={13} color={COLORS.primary} />
        <Text style={styles.statLabel}>{label}</Text>
      </View>
      <Text style={styles.statValue} numberOfLines={3}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,26,46,0.62)', justifyContent: 'flex-end' },
  sheet: {
    height: '88%',
    borderTopLeftRadius: RADIUS.xxl,
    borderTopRightRadius: RADIUS.xxl,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  gradient: { flex: 1 },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(10,31,51,0.18)',
    alignSelf: 'center',
    marginTop: SPACING.sm,
    zIndex: 2,
  },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.xl,
  },

  // 动物登场
  stage: { alignItems: 'center', justifyContent: 'center', minHeight: 168, zIndex: 1 },
  lockedStage: { alignItems: 'center', justifyContent: 'center' },
  lockedSilhouette: { fontSize: 88, opacity: 0.16 },
  lockBadge: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(10,31,51,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 标题
  titleBlock: { alignItems: 'center', marginBottom: SPACING.lg },
  name: { fontSize: FONTS.h1, fontWeight: '900', color: COLORS.textPrimary },
  enName: {
    fontSize: FONTS.small,
    color: COLORS.primary,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: 0.6,
  },
  category: { fontSize: FONTS.tiny, color: COLORS.textSecondary, marginTop: 5 },
  iucnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginTop: SPACING.sm,
  },
  iucnText: { fontSize: 12, fontWeight: '800' },

  // 档案数据
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginBottom: SPACING.lg },
  statCell: {
    flexGrow: 1,
    flexBasis: '44%',
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statIconRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 5 },
  statLabel: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '700' },
  statValue: { fontSize: 13, color: COLORS.textPrimary, fontWeight: '600', lineHeight: 18 },

  // 深度尺
  depthBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    fontSize: FONTS.body,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  depthTrack: {
    height: 26,
    borderRadius: 13,
    overflow: 'visible',
    marginTop: SPACING.xs,
    marginBottom: 6,
  },
  depthGradient: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 13 },
  depthMarker: {
    position: 'absolute',
    top: -9,
    marginLeft: -22,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  depthMarkerEmoji: { fontSize: 30 },
  depthLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  depthLabel: { fontSize: 11, color: COLORS.textMuted },

  // 趣味知识
  factsBlock: { marginBottom: SPACING.lg },
  factCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.sm,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  factIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  factIndexText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  factText: { flex: 1, fontSize: FONTS.small, color: COLORS.textPrimary, lineHeight: 21 },

  // 简介
  descBox: {
    backgroundColor: 'rgba(79,168,216,0.1)',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  descText: { fontSize: FONTS.small, color: COLORS.textPrimary, lineHeight: 21 },

  // 未解锁
  lockedBox: { alignItems: 'center', paddingVertical: SPACING.xl },
  lockedTitle: { fontSize: FONTS.h3, fontWeight: '800', color: COLORS.textPrimary },
  lockedDesc: {
    fontSize: FONTS.small,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  lockedProgressTrack: {
    width: '78%',
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(10,31,51,0.08)',
    overflow: 'hidden',
  },
  lockedProgressFill: { height: '100%', borderRadius: 6 },
  lockedProgressText: {
    fontSize: FONTS.tiny,
    color: COLORS.textSecondary,
    fontWeight: '700',
    marginTop: SPACING.sm,
  },

  // 底部按钮
  footer: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.lg,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  closeBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
    paddingVertical: SPACING.md,
    alignItems: 'center',
  },
  closeBtnText: { color: '#FFFFFF', fontSize: FONTS.body, fontWeight: '800' },
  pressed: { opacity: 0.85 },
});

export default AnimalDossier;
