import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp, ZoomIn } from 'react-native-reanimated';
import { COLORS, FONTS, RADIUS, SPACING, hexToRgba, readableOn } from '../../constants/theme';
import { APP_ICONS, type IoniconName } from '../../constants/icons';
import type { AnimalMotion } from '../../constants/oceanAnimalFacts';
import { LivingAnimal } from './animations/LivingAnimal';
import { OceanBackdrop } from './animations/OceanBackdrop';
import DinoIcons from '../common/DinoIcons';
import type { DinoGlyphName } from '../../constants/dinoGlyphs';

/**
 * CreatureDossier —— 通用收集物图鉴详情页
 *
 * 海洋动物与恐龙共用同一套版式：登场动画 → 名字/分类 → 徽章 →
 * 四格档案 → 标尺（海洋是深度尺，恐龙是时代轴）→ 三条趣味知识 → 简介。
 * 差异全部由数据驱动（stats / badge / timeline / theme），
 * 避免为恐龙再复制一份四百行的弹窗。
 */

export interface DossierStat {
  icon: IoniconName;
  label: string;
  value: string;
}

export interface DossierBadge {
  text: string;
  color: string;
  bg: string;
  icon?: IoniconName;
}

export interface DossierTimeline {
  title: string;
  /** 0 ~ 1，标记在标尺上的位置 */
  ratio: number;
  labels: [string, string, string];
  /** 标尺渐变色（左 → 右） */
  gradient: [string, string, string, string];
}

export interface CreatureDossierData {
  id: number;
  name: string;
  enName: string;
  emoji: string;
  /** 专属矢量字形（恐龙/海马），有则优先于 emoji */
  glyph?: string;
  /** 主题色，用于趣味知识序号底色与按钮 */
  color: string;
  category: string;
  description: string;
  facts: string[];
  motion: AnimalMotion;
  unlockPoints: number;
  unlocked: boolean;
  stats: DossierStat[];
  badge?: DossierBadge | null;
  timeline?: DossierTimeline | null;
  theme: 'ocean' | 'land';
}

interface Props {
  /** null 表示关闭 */
  creature: CreatureDossierData | null;
  /** 当前累计积分，用于未解锁时提示还差多少 */
  currentPoints: number;
  onClose: () => void;
  /** 已解锁时展示「看10秒介绍」；不传则只保留关闭按钮 */
  onWatchIntro?: () => void;
}

const THEME = {
  ocean: {
    unlockedGradient: ['#EAF7FF', '#FFFFFF'],
    lockedGradient: ['#F1F2F4', '#FFFFFF'],
    backdropColor: 'rgba(126,200,227,0.4)',
    shafts: true,
  },
  land: {
    unlockedGradient: ['#FFF7E8', '#FFFFFF'],
    lockedGradient: ['#F5F3F0', '#FFFFFF'],
    backdropColor: 'rgba(255,179,71,0.3)',
    shafts: false,
  },
} as const;

export function CreatureDossier({
  creature,
  currentPoints,
  onClose,
  onWatchIntro,
}: Props) {
  if (!creature) return null;

  const theme = THEME[creature.theme];
  const stillNeed = Math.max(0, creature.unlockPoints - currentPoints);

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View entering={FadeInUp.duration(260)} style={styles.sheet}>
          <LinearGradient
            colors={
              creature.unlocked
                ? (theme.unlockedGradient as unknown as [string, string])
                : (theme.lockedGradient as unknown as [string, string])
            }
            style={styles.gradient}
          >
            <View style={styles.handle} />

            {creature.unlocked ? (
              <OceanBackdrop
                bubbleCount={9}
                showShafts={theme.shafts}
                bubbleColor={theme.backdropColor}
              />
            ) : null}

            <ScrollView
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {/* ===== 登场 ===== */}
              <View style={styles.stage}>
                {creature.unlocked ? (
                  <>
                    {/* 主题色聚光：每只动物有自己的登场氛围，不再是统一白底 */}
                    <View
                      pointerEvents="none"
                      style={[styles.stageGlow, { backgroundColor: hexToRgba(creature.color, 0.16) }]}
                    />
                    <View
                      pointerEvents="none"
                      style={[styles.stageRing, { borderColor: hexToRgba(creature.color, 0.4) }]}
                    />
                    <Animated.View entering={ZoomIn.springify().damping(14).delay(80)}>
                      <LivingAnimal
                        emoji={creature.emoji}
                        glyph={creature.glyph}
                        motion={creature.motion}
                        size={96}
                        intensity={1}
                        glowColor={creature.color}
                      />
                    </Animated.View>
                  </>
                ) : (
                  <View style={styles.lockedStage}>
                    {/* 看得清的「沉睡」形象：孩子知道自己在为谁努力 */}
                    {creature.glyph ? (
                      <View style={styles.lockedGlyph}>
                        <DinoIcons name={creature.glyph as DinoGlyphName} size={104} color="#5A6B7A" />
                      </View>
                    ) : (
                      <Text style={styles.lockedSilhouette}>{creature.emoji}</Text>
                    )}
                    <View style={styles.lockBadge}>
                      <Ionicons name={APP_ICONS.lock} size={18} color="#FFFFFF" />
                    </View>
                  </View>
                )}
              </View>

              {/* ===== 名字与分类 ===== */}
              <Animated.View entering={FadeInDown.delay(140).duration(320)} style={styles.titleBlock}>
                <Text style={styles.name}>{creature.name}</Text>
                {creature.unlocked && creature.enName ? (
                  <Text style={[styles.enName, { color: creature.color }]}>{creature.enName}</Text>
                ) : null}
                <Text style={styles.category}>
                  {creature.unlocked ? creature.category : '还没解锁的神秘朋友'}
                </Text>

                {creature.unlocked && creature.badge ? (
                  <View style={[styles.badge, { backgroundColor: creature.badge.bg }]}>
                    {creature.badge.icon ? (
                      <Ionicons name={creature.badge.icon} size={13} color={creature.badge.color} />
                    ) : null}
                    <Text style={[styles.badgeText, { color: creature.badge.color }]}>
                      {creature.badge.text}
                    </Text>
                  </View>
                ) : null}
              </Animated.View>

              {creature.unlocked ? (
                <>
                  {/* ===== 档案数据 ===== */}
                  <Animated.View entering={FadeInDown.delay(200).duration(320)} style={styles.statGrid}>
                    {creature.stats.map((stat) => (
                      <StatCell
                        key={stat.label}
                        icon={stat.icon}
                        label={stat.label}
                        value={stat.value}
                        accent={creature.color}
                      />
                    ))}
                  </Animated.View>

                  {/* ===== 标尺（深度 / 时代） ===== */}
                  {creature.timeline ? (
                    <Animated.View entering={FadeInDown.delay(280).duration(320)} style={styles.scaleBox}>
                      <Text style={styles.sectionTitle}>{creature.timeline.title}</Text>
                      <View style={styles.scaleTrack}>
                        <LinearGradient
                          colors={creature.timeline.gradient}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 0 }}
                          style={styles.scaleGradient}
                        />
                        <Animated.View
                          entering={ZoomIn.springify().damping(12).delay(420)}
                          style={[
                            styles.scaleMarker,
                            { left: `${Math.max(0, Math.min(1, creature.timeline.ratio)) * 100}%` },
                          ]}
                        >
                          {creature.glyph ? (
                            <DinoIcons name={creature.glyph as DinoGlyphName} size={34} color={creature.color} />
                          ) : (
                            <Text style={styles.scaleMarkerEmoji}>{creature.emoji}</Text>
                          )}
                        </Animated.View>
                      </View>
                      <View style={styles.scaleLabels}>
                        {creature.timeline.labels.map((label) => (
                          <Text key={label} style={styles.scaleLabel}>
                            {label}
                          </Text>
                        ))}
                      </View>
                    </Animated.View>
                  ) : null}

                  {/* ===== 趣味知识 ===== */}
                  <View style={styles.factsBlock}>
                    <Text style={styles.sectionTitle}>你知道吗？</Text>
                    {creature.facts.map((text, i) => (
                      <Animated.View
                        key={i}
                        entering={FadeInDown.delay(340 + i * 110).duration(340)}
                        style={styles.factCard}
                      >
                        <View style={[styles.factIndex, { backgroundColor: creature.color }]}>
                          <Text style={styles.factIndexText}>{i + 1}</Text>
                        </View>
                        <Text style={styles.factText}>{text}</Text>
                      </Animated.View>
                    ))}
                  </View>

                  {/* ===== 一句话简介 ===== */}
                  <Animated.View
                    entering={FadeInDown.delay(700).duration(320)}
                    style={[
                      styles.descBox,
                      {
                        backgroundColor: hexToRgba(creature.color, 0.09),
                        borderLeftColor: creature.color,
                      },
                    ]}
                  >
                    <Text style={styles.descText}>{creature.description}</Text>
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
                          width: `${Math.min(100, (currentPoints / creature.unlockPoints) * 100)}%`,
                          backgroundColor: creature.color,
                        },
                      ]}
                    />
                  </View>
                  <Text style={styles.lockedProgressText}>
                    {currentPoints} / {creature.unlockPoints} ⭐
                  </Text>
                </Animated.View>
              )}
            </ScrollView>

            {/* ===== 底部操作 ===== */}
            <View style={styles.footer}>
              <View style={styles.footerBtns}>
                {creature.unlocked && onWatchIntro ? (
                  <Pressable
                    onPress={onWatchIntro}
                    style={({ pressed }) => [
                      styles.introBtn,
                      {
                        borderColor: creature.color,
                        backgroundColor: hexToRgba(creature.color, 0.08),
                      },
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`观看${creature.name}的故事短片`}
                  >
                    <Ionicons name={APP_ICONS.enable} size={16} color={creature.color} />
                    <Text style={[styles.introBtnText, { color: creature.color }]}>看故事短片</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    { backgroundColor: creature.unlocked ? creature.color : COLORS.primary },
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.closeBtnText,
                      { color: creature.unlocked ? readableOn(creature.color) : '#FFFFFF' },
                    ]}
                  >
                    {creature.unlocked ? '我记住啦' : '回去继续努力'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

function StatCell({ icon, label, value, accent }: DossierStat & { accent: string }) {
  return (
    <View style={styles.statCell}>
      <View style={styles.statIconRow}>
        <Ionicons name={icon} size={13} color={accent} />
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

  // 登场
  stage: { alignItems: 'center', justifyContent: 'center', minHeight: 168, zIndex: 1 },
  stageGlow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
  },
  stageRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2,
  },
  lockedStage: { alignItems: 'center', justifyContent: 'center' },
  lockedSilhouette: { fontSize: 88, opacity: 0.5 },
  lockedGlyph: { opacity: 0.5 },
  lockBadge: {
    position: 'absolute',
    right: -8,
    bottom: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(10,31,51,0.75)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 标题
  titleBlock: { alignItems: 'center', marginBottom: SPACING.lg },
  name: { fontSize: FONTS.h1, fontWeight: '900', color: COLORS.textPrimary },
  enName: {
    fontSize: FONTS.small,
    fontWeight: '700',
    marginTop: 2,
    letterSpacing: 0.6,
  },
  category: { fontSize: FONTS.tiny, color: COLORS.textSecondary, marginTop: 5 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginTop: SPACING.sm,
  },
  badgeText: { fontSize: 12, fontWeight: '800' },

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

  // 标尺
  scaleBox: {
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
  scaleTrack: {
    height: 26,
    borderRadius: 13,
    overflow: 'visible',
    marginTop: SPACING.xs,
    marginBottom: 6,
  },
  scaleGradient: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 13 },
  scaleMarker: {
    position: 'absolute',
    top: -9,
    marginLeft: -22,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleMarkerEmoji: { fontSize: 30 },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  scaleLabel: { fontSize: 11, color: COLORS.textMuted },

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

  // 简介（底色与描边随动物主题色，见组件内联样式）
  descBox: {
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    borderLeftWidth: 4,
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
  footerBtns: { flexDirection: 'row', gap: SPACING.sm },
  introBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderRadius: RADIUS.full,
    paddingVertical: SPACING.md,
    borderWidth: 1.5,
  },
  introBtnText: { fontSize: FONTS.body, fontWeight: '800' },
  closeBtn: {
    flex: 1,
    borderRadius: RADIUS.full,
    paddingVertical: SPACING.md,
    alignItems: 'center',
  },
  closeBtnText: { fontSize: FONTS.body, fontWeight: '800' },
  pressed: { opacity: 0.85 },
});

export default CreatureDossier;
