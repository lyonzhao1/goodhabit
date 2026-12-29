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
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { useAuthStore } from '../../src/store/authStore';
import { fetchChildDashboard } from '../../src/services/dashboardService';
import { getAnimalFactSafe, type AnimalMotion } from '../../src/constants/oceanAnimalFacts';
import {
  CHAPTERS,
  getChapterCreatures,
  getChapterProgress,
  getCollectionProgress,
  type ChapterKey,
} from '../../src/constants/collectibles';
import { COLORS, FONTS, RADIUS, SPACING, hexToRgba } from '../../src/constants/theme';
import { APP_ICONS, POINTS_MARK } from '../../src/constants/icons';
import { getAnimalVisual } from '../../src/constants/oceanAnimals';
import VisualIcon from '../../src/components/common/VisualIcon';
import DinoIcons from '../../src/components/common/DinoIcons';
import type { DinoGlyphName } from '../../src/constants/dinoGlyphs';
import { AnimalDossier, buildOceanDossier } from '../../src/components/child/AnimalDossier';
import { DinosaurDossier, buildDinoDossier } from '../../src/components/child/DinosaurDossier';
import { IntroMovie } from '../../src/components/child/IntroMovie';
import { LivingAnimal } from '../../src/components/child/animations/LivingAnimal';
import { OceanBackdrop } from '../../src/components/child/animations/OceanBackdrop';
import { GlowProgress } from '../../src/components/child/animations/GlowProgress';
import { AnimatedNumber } from '../../src/components/child/animations/AnimatedNumber';

/**
 * 儿童端 —— 探险图鉴（海洋篇 + 恐龙篇）
 *
 * 两篇章共用同一条「历史累计积分」阶梯：海洋 0 ~ 2850，恐龙 3000 ~ 5550。
 * 孩子集齐海洋后，进度条会自然指向恐龙，不会出现「集齐即无事可做」的空窗。
 *
 * 页面结构：
 * 1. 顶部卡片：当前篇章的收集进度、总收集量、下一位还差多少星；
 * 2. 篇章切换：海洋篇 / 恐龙篇，各自显示 已收集/总数；
 * 3. 网格：已解锁的动物按各自运动方式轻轻动起来，未解锁只留极淡轮廓；
 * 4. 点击卡片：打开对应篇章的图鉴详情（会动的形象 + 科普档案）。
 *
 * 解锁完全由「累计积分 total_points」驱动（current_points 会在星愿池消费），
 * 因此这里不能拿可用余额判定收集进度。
 */

const CHAPTER_BG: Record<ChapterKey, { colors: [string, string, string]; accent: string }> = {
  ocean: { colors: ['#0A1F33', '#123A5C', '#1B5E7E'], accent: '#7EC8E3' },
  dino: { colors: ['#1B1206', '#3A2413', '#6B4423'], accent: '#FFB347' },
};

export default function OceanScreen() {
  const { selectedChild } = useModeStore();
  const { children, updateChild } = useChildStore();
  const { width } = useWindowDimensions();
  const [chapter, setChapter] = useState<ChapterKey>('ocean');
  // 滚动时暂停网格动物动画（LivingAnimal 的 active 开关），省电防掉帧
  const [scrolling, setScrolling] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  /** 正在播放 10 秒短片的收集物（关闭图鉴后仍要保留，故单独存） */
  const [intro, setIntro] = useState<{ chapter: ChapterKey; id: number } | null>(null);
  // 秒开：先用全局 store 里的积分渲染（首页/星愿池刚刷新过），再后台校验
  const [totalPoints, setTotalPoints] = useState(
    () => children.find((c) => c.id === selectedChild?.id)?.total_points ?? 0
  );

  const sessionUserId = useAuthStore((s) => s.session?.user?.id);
  useEffect(() => {
    // 未登录不拉数据，避免启动时会话清理期间产生无意义报错
    if (!selectedChild || !sessionUserId) return;
    let mounted = true;
    //  store 有新鲜数据时不必抢跑网络；这里只做一次轻量校验
    fetchChildDashboard(selectedChild.id)
      .then((d) => {
        if (!mounted) return;
        setTotalPoints(d.child.total_points);
        updateChild(selectedChild.id, d.child);
      })
      .catch((e) => console.error('[Ocean] load child error:', e));
    return () => {
      mounted = false;
    };
  }, [selectedChild, sessionUserId]);

  const meta = CHAPTERS[chapter];
  const creatures = useMemo(() => getChapterCreatures(chapter), [chapter]);
  const oceanProgress = useMemo(
    () => getChapterProgress(totalPoints, 'ocean'),
    [totalPoints]
  );
  const dinoProgress = useMemo(
    () => getChapterProgress(totalPoints, 'dino'),
    [totalPoints]
  );
  const chapterProgress = chapter === 'ocean' ? oceanProgress : dinoProgress;
  const overall = useMemo(() => getCollectionProgress(totalPoints), [totalPoints]);

  const unlockedIds = useMemo(
    () => new Set(chapterProgress.unlocked.map((c) => c.id)),
    [chapterProgress.unlocked]
  );
  const progress = chapterProgress.unlockedCount / chapterProgress.totalCount;
  const otherChapter: ChapterKey = chapter === 'ocean' ? 'dino' : 'ocean';

  const introDossier = useMemo(() => {
    if (!intro) return null;
    return intro.chapter === 'ocean'
      ? buildOceanDossier(intro.id, true)
      : buildDinoDossier(intro.id, true);
  }, [intro]);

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
      <LinearGradient colors={CHAPTER_BG[chapter].colors} style={styles.gradient}>
        <OceanBackdrop
          bubbleCount={10}
          bubbleColor={chapter === 'ocean' ? 'rgba(255,255,255,0.45)' : 'rgba(255,214,153,0.35)'}
        />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={() => setScrolling(true)}
          onMomentumScrollBegin={() => setScrolling(true)}
          onMomentumScrollEnd={() => setScrolling(false)}
          onScrollEndDrag={() => setScrolling(false)}
        >
          {/* ===== 头部：当前篇章进度 ===== */}
          <Animated.View entering={FadeInDown.duration(380)} style={styles.headerCard}>
            <View style={styles.headerTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>{meta.title}</Text>
                <Text style={styles.headerSub}>
                  已收集 {chapterProgress.unlockedCount} / {chapterProgress.totalCount} 位朋友
                  {'  ·  '}总共 {overall.unlockedCount} / {overall.totalCount}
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
              color={CHAPTER_BG[chapter].accent}
              trackColor="rgba(255,255,255,0.22)"
              style={styles.headerProgress}
            />

            {chapterProgress.next ? (
              <View style={styles.nextRow}>
                <VisualIcon spec={getAnimalVisual(chapterProgress.next)} size={24} color="#FFFFFF" />
                <Text style={styles.nextText}>
                  下一位神秘朋友还差{' '}
                  {Math.max(0, chapterProgress.next.unlockPoints - totalPoints)} 颗星星
                </Text>
              </View>
            ) : overall.unlockedCount >= overall.totalCount ? (
              /* 两章都集齐：不再互相指，给出终局荣誉与新目标 */
              <View style={styles.chapterDoneRow}>
                <View style={styles.chapterDoneTitleRow}>
                  <MaterialCommunityIcons name="trophy" size={18} color="#FFD93D" />
                  <Text style={styles.chapterDoneText}>38 位朋友全部集齐，超级探险家！</Text>
                </View>
                <Text style={styles.chapterDoneLink}>
                  新目标：连续打卡 7 天拿加成、攒千星里程碑
                </Text>
              </View>
            ) : (
              <Pressable
                onPress={() => setChapter(otherChapter)}
                style={({ pressed }) => [styles.chapterDoneRow, pressed && styles.pressed]}
              >
                <View style={styles.chapterDoneTitleRow}>
                  <MaterialCommunityIcons name="party-popper" size={17} color="#FFD93D" />
                  <Text style={styles.chapterDoneText}>这一章已经集齐啦！</Text>
                </View>
                <Text style={styles.chapterDoneLink}>
                  去{CHAPTERS[otherChapter].tabLabel}看看
                  {CHAPTERS[otherChapter].emoji}
                </Text>
              </Pressable>
            )}
          </Animated.View>

          {/* ===== 篇章切换 ===== */}
          <View style={styles.chapterTabs}>
            {(['ocean', 'dino'] as ChapterKey[]).map((key) => {
              const active = key === chapter;
              const c = CHAPTERS[key];
              const count =
                key === 'ocean' ? oceanProgress.unlockedCount : dinoProgress.unlockedCount;
              const total = getChapterCreatures(key).length;
              return (
                <Pressable
                  key={key}
                  onPress={() => setChapter(key)}
                  style={({ pressed }) => [
                    styles.chapterTab,
                    active && styles.chapterTabActive,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`切换到${c.tabLabel}`}
                >
                  <Text style={styles.chapterTabEmoji}>{c.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.chapterTabLabel, active && styles.chapterTabLabelActive]}>
                      {c.tabLabel}
                    </Text>
                    <Text style={styles.chapterTabCount}>
                      {count} / {total}
                    </Text>
                  </View>
                  {active && (
                    <Ionicons name={APP_ICONS.check} size={15} color={CHAPTER_BG[key].accent} />
                  )}
                </Pressable>
              );
            })}
          </View>

          {/* ===== 收集物网格 ===== */}
          <View style={styles.grid}>
            {creatures.map((creature, index) => {
              const unlocked = unlockedIds.has(creature.id);
              // 「下一位」高亮：让孩子一眼看到再努力一点就能见到谁
              const isNext = chapterProgress.next?.id === creature.id;
              // 海洋动物的运动方式在图鉴数据里，恐龙则直接写在自身数据上
              const motion: AnimalMotion =
                chapter === 'ocean'
                  ? getAnimalFactSafe(creature.id, creature.name).motion
                  : ((creature as { motion?: AnimalMotion }).motion ?? 'sway');
              return (
                <Animated.View
                  key={creature.id}
                  entering={FadeInDown.delay(60 + index * 40).duration(360)}
                  style={[styles.cardWrap, { width: cardSize }]}
                >
                  <Pressable
                    onPress={() => setSelectedId(creature.id)}
                    style={({ pressed }) => [
                      styles.card,
                      { height: cardSize * 1.12 },
                      unlocked
                        ? {
                            backgroundColor: 'rgba(255,255,255,0.94)',
                            borderColor: hexToRgba(creature.color, 0.55),
                          }
                        : isNext
                          ? {
                              backgroundColor: 'rgba(255,255,255,0.22)',
                              borderColor: CHAPTER_BG[chapter].accent,
                              borderWidth: 2,
                            }
                          : {
                              backgroundColor: 'rgba(255,255,255,0.16)',
                              borderColor: 'rgba(255,255,255,0.3)',
                            },
                      pressed && styles.cardPressed,
                    ]}
                  >
                    {unlocked ? (
                      /* 徽章化设计：emoji 坐在主题色圆盘上，像一枚收集徽章 */
                      <View
                        style={[
                          styles.creatureDisc,
                          {
                            width: cardSize * 0.62,
                            height: cardSize * 0.62,
                            borderRadius: cardSize * 0.31,
                            backgroundColor: hexToRgba(creature.color, 0.16),
                          },
                        ]}
                      >
                        <LivingAnimal
                          emoji={creature.emoji}
                          glyph={creature.glyph}
                          motion={motion}
                          size={cardSize * 0.34}
                          intensity={0.45}
                          glowColor={creature.color}
                          active={!scrolling}
                        />
                      </View>
                    ) : (
                      <View style={styles.lockedWrap}>
                        {/* 看得清的「沉睡」形象：孩子知道自己在为谁努力，
                            小锁挂在角落而不是挡住脸 */}
                        {creature.glyph ? (
                          <View style={styles.lockedGlyph}>
                            <DinoIcons
                              name={creature.glyph as DinoGlyphName}
                              size={cardSize * 0.42}
                              color="rgba(255,255,255,0.85)"
                            />
                          </View>
                        ) : (
                          <Text style={[styles.lockedEmoji, { fontSize: cardSize * 0.36 }]}>
                            {creature.emoji}
                          </Text>
                        )}
                        <View style={styles.lockBadge}>
                          <Ionicons name={APP_ICONS.lock} size={11} color="#FFFFFF" />
                        </View>
                      </View>
                    )}

                    <Text
                      style={[styles.cardName, unlocked ? styles.cardNameOn : styles.cardNameOff]}
                      numberOfLines={1}
                    >
                      {creature.name}
                    </Text>

                    <View
                      style={[
                        styles.cardPoints,
                        unlocked && { backgroundColor: hexToRgba(creature.color, 0.16) },
                      ]}
                    >
                      <Text
                        style={[styles.cardPointsText, unlocked && { color: COLORS.textPrimary }]}
                      >
                        {POINTS_MARK} {creature.unlockPoints}
                      </Text>
                    </View>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>
        </ScrollView>
      </LinearGradient>

      {/* ===== 图鉴详情：按篇章选择对应档案 ===== */}
      {chapter === 'ocean' ? (
        <AnimalDossier
          animalId={selectedId}
          unlocked={selectedId !== null && unlockedIds.has(selectedId)}
          currentPoints={totalPoints}
          onClose={() => setSelectedId(null)}
          onWatchIntro={() => {
            if (selectedId === null) return;
            setIntro({ chapter, id: selectedId });
            setSelectedId(null);
          }}
        />
      ) : (
        <DinosaurDossier
          dinoId={selectedId}
          unlocked={selectedId !== null && unlockedIds.has(selectedId)}
          currentPoints={totalPoints}
          onClose={() => setSelectedId(null)}
          onWatchIntro={() => {
            if (selectedId === null) return;
            setIntro({ chapter, id: selectedId });
            setSelectedId(null);
          }}
        />
      )}

      {/* 10 秒图鉴短片 */}
      <IntroMovie dossier={introDossier} onClose={() => setIntro(null)} />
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
    marginBottom: SPACING.md,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
    gap: SPACING.sm,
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
  chapterDoneRow: { marginTop: SPACING.sm, alignItems: 'center' },
  chapterDoneTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chapterDoneText: { fontSize: FONTS.small, color: '#FFD93D', fontWeight: '800' },
  chapterDoneLink: {
    fontSize: FONTS.tiny,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },

  // 篇章切换
  chapterTabs: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },
  chapterTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  chapterTabActive: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderColor: 'rgba(255,255,255,0.45)',
  },
  chapterTabEmoji: { fontSize: 24 },
  chapterTabLabel: { fontSize: FONTS.tiny, fontWeight: '700', color: 'rgba(255,255,255,0.72)' },
  chapterTabLabelActive: { color: '#FFFFFF' },
  chapterTabCount: { fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 1 },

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
  creatureDisc: { alignItems: 'center', justifyContent: 'center' },
  cardName: { fontSize: FONTS.small, fontWeight: '700', marginTop: 2 },
  cardNameOn: { color: COLORS.textPrimary },
  cardNameOff: { color: 'rgba(255,255,255,0.8)' },
  cardPoints: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  cardPointsText: { fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: '700' },
  pressed: { opacity: 0.85 },

  // 未解锁：形象看得清（半透明「沉睡」感），锁挂在右上角不挡脸
  lockedWrap: { alignItems: 'center', justifyContent: 'center' },
  lockedEmoji: { opacity: 0.55 },
  lockedGlyph: { opacity: 0.55 },
  lockBadge: {
    position: 'absolute',
    top: -6,
    right: -10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(10,31,51,0.75)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
