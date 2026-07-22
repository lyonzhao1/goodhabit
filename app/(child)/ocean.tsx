import React, { useState, memo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { OCEAN_ANIMALS, getUnlockedAnimals } from '../../src/constants/oceanAnimals';
import { COLORS, FONTS, SPACING, RADIUS, CHILD_NIGHT_GRADIENT, SCORE_GRADIENT } from '../../src/constants/theme';
import StarField from '../../src/components/common/StarField';

const { width } = Dimensions.get('window');
const CARD_SIZE = (width - SPACING.md * 2 - SPACING.sm * 2) / 3;

// 提取动物卡片为 memo 组件，避免整个网格重渲染
const AnimalCard = memo(function AnimalCard({
  animal,
  isUnlocked,
  onPress,
}: {
  animal: (typeof OCEAN_ANIMALS)[number];
  isUnlocked: boolean;
  onPress: (animal: (typeof OCEAN_ANIMALS)[number]) => void;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.animalCard,
        isUnlocked
          ? { backgroundColor: animal.color + '25', borderColor: animal.color + '60' }
          : styles.animalCardLocked,
      ]}
      onPress={() => onPress(animal)}
      activeOpacity={0.7}
    >
      <View style={styles.emojiContainer}>
        <Text style={[styles.animalEmoji, !isUnlocked && styles.emojiLocked]}>
          {animal.emoji}
        </Text>
        {!isUnlocked && (
          <View style={styles.lockCorner}>
            <Text style={styles.lockSmall}>🔒</Text>
          </View>
        )}
      </View>
      <Text
        style={[
          styles.animalName,
          isUnlocked ? { color: animal.color } : styles.nameLocked,
        ]}
        numberOfLines={1}
      >
        {animal.name}
      </Text>
      {!isUnlocked && (
        <Text style={styles.pointsNeeded}>{animal.unlockPoints}⭐</Text>
      )}
    </TouchableOpacity>
  );
});

export default function OceanScreen() {
  const { selectedChild } = useModeStore();
  const { children } = useChildStore();
  const [selectedAnimal, setSelectedAnimal] = useState<any>(null);
  const [showUnlockHint, setShowUnlockHint] = useState<{ animal: any; pointsNeeded: number } | null>(null);

  const child = children.find((c) => c.id === selectedChild?.id) ?? selectedChild;
  const totalPoints = child?.total_points ?? 0;
  const { unlocked, nextAnimal, progressToNext } = getUnlockedAnimals(totalPoints);

  const handleAnimalPress = useCallback((animal: any) => {
    const isUnlocked = animal.unlockPoints <= totalPoints;
    if (isUnlocked) {
      setSelectedAnimal(animal);
    } else {
      setShowUnlockHint({ animal, pointsNeeded: animal.unlockPoints - totalPoints });
    }
  }, [totalPoints]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={CHILD_NIGHT_GRADIENT.colors as [string, string, string]}
        style={StyleSheet.absoluteFill}
      />
      <StarField />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* 头部卡片 - 粉紫渐变 */}
        <LinearGradient
          colors={SCORE_GRADIENT.colors as [string, string, string]}
          start={SCORE_GRADIENT.start}
          end={SCORE_GRADIENT.end}
          style={styles.headerCard}
        >
          <Text style={styles.headerTitle}>🌊 星海探险记</Text>
          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{unlocked.length}</Text>
              <Text style={styles.statLabel}>已发现</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{OCEAN_ANIMALS.length}</Text>
              <Text style={styles.statLabel}>总数</Text>
            </View>
          </View>

          {nextAnimal && (
            <View style={styles.progressSection}>
              <View style={styles.progressRow}>
                <View style={styles.nextAnimalInfo}>
                  <Text style={styles.nextEmoji}>{nextAnimal.emoji}</Text>
                  <Text style={styles.nextLabel}>下一个: {nextAnimal.name}</Text>
                </View>
                <Text style={styles.progressPct}>{progressToNext}%</Text>
              </View>
              <View style={styles.progressBg}>
                <LinearGradient
                  colors={['rgba(255,255,255,0.9)', 'rgba(255,255,255,0.6)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.progressFill, { width: `${progressToNext}%` as any }]}
                />
              </View>
            </View>
          )}

          {!nextAnimal && (
            <View style={styles.allUnlockedBox}>
              <Text style={styles.allUnlockedEmoji}>🎊</Text>
              <Text style={styles.allUnlockedText}>太厉害啦！你发现了所有朋友！</Text>
            </View>
          )}
        </LinearGradient>

        {/* 网格标题 */}
        <Text style={styles.sectionTitle}>✨ 我的星海朋友</Text>

        {/* 动物网格 */}
        <View style={styles.grid}>
          {OCEAN_ANIMALS.map((animal) => {
            const isUnlocked = animal.unlockPoints <= totalPoints;
            return (
              <AnimalCard
                key={animal.id}
                animal={animal}
                isUnlocked={isUnlocked}
                onPress={handleAnimalPress}
              />
            );
          })}
        </View>
        <View style={{ height: SPACING.xxl }} />
      </ScrollView>

      {/* 动物详情弹窗 */}
      <Modal visible={!!selectedAnimal} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedAnimal(null)}
        >
          <View style={styles.modalBox}>
            <View style={[styles.modalTopBar, { backgroundColor: selectedAnimal?.color }]} />
            <View style={[styles.modalEmojiBg, { backgroundColor: (selectedAnimal?.color ?? '#7C5CFC') + '25' }]}>
              <Text style={styles.modalEmoji}>{selectedAnimal?.emoji}</Text>
            </View>
            <Text style={[styles.modalName, { color: selectedAnimal?.color }]}>
              {selectedAnimal?.name}
            </Text>
            <Text style={styles.modalDesc}>{selectedAnimal?.description}</Text>
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: selectedAnimal?.color }]}
              onPress={() => setSelectedAnimal(null)}
            >
              <Text style={styles.closeBtnText}>太棒啦！继续探索 🌊</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* 未解锁提示弹窗 */}
      <Modal visible={!!showUnlockHint} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowUnlockHint(null)}
        >
          <View style={styles.hintModalBox}>
            <Text style={styles.hintEmoji}>🔒</Text>
            <Text style={styles.hintTitle}>还没发现这位朋友哦</Text>
            <Text style={styles.hintDesc}>
              还需要 <Text style={styles.highlight}>{showUnlockHint?.pointsNeeded} ⭐</Text> 才能见到 {showUnlockHint?.animal?.name}
            </Text>
            <Text style={styles.hintMotivation}>加油完成任务吧！</Text>
            <TouchableOpacity
              style={styles.hintCloseBtn}
              onPress={() => setShowUnlockHint(null)}
            >
              <Text style={styles.hintCloseBtnText}>好的，我会努力的！💪</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: SPACING.md },

  // 头部卡片
  headerCard: {
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    shadowColor: '#7C5CFC',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 8,
  },
  headerTitle: { fontSize: FONTS.title, fontWeight: '800', color: '#FFFFFF', marginBottom: SPACING.md, textAlign: 'center' },
  statsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: SPACING.md },
  statItem: { alignItems: 'center', paddingHorizontal: SPACING.lg },
  statNumber: { fontSize: FONTS.heading, fontWeight: '800', color: '#FFFFFF' },
  statLabel: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.8)' },
  statDivider: { width: 1, height: 40, backgroundColor: 'rgba(255,255,255,0.3)' },

  progressSection: { marginTop: SPACING.sm },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  nextAnimalInfo: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  nextEmoji: { fontSize: 24 },
  nextLabel: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.95)', fontWeight: '600' },
  progressPct: { fontSize: FONTS.small, color: COLORS.accent, fontWeight: '700' },
  progressBg: { height: 10, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: RADIUS.full, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: RADIUS.full },

  allUnlockedBox: { alignItems: 'center', marginTop: SPACING.sm },
  allUnlockedEmoji: { fontSize: 36, marginBottom: 4 },
  allUnlockedText: { fontSize: FONTS.regular, color: COLORS.accent, fontWeight: '700', textAlign: 'center' },

  // 网格
  sectionTitle: { fontSize: FONTS.large, fontWeight: '700', color: '#FFFFFF', marginBottom: SPACING.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },

  animalCard: {
    width: CARD_SIZE,
    height: CARD_SIZE + 10,
    borderRadius: RADIUS.lg,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xs,
  },
  animalCardLocked: {
    backgroundColor: 'rgba(124,92,252,0.15)',
    borderColor: 'rgba(167,139,250,0.3)',
  },
  emojiContainer: { position: 'relative', marginBottom: 4 },
  animalEmoji: { fontSize: 40 },
  emojiLocked: { opacity: 0.3 },
  lockCorner: { position: 'absolute', bottom: -2, right: -6 },
  lockSmall: { fontSize: 12 },
  animalName: { fontSize: FONTS.small, fontWeight: '700', textAlign: 'center' },
  nameLocked: { color: 'rgba(255,255,255,0.4)' },
  pointsNeeded: { fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 2 },

  // 详情弹窗
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: SPACING.lg },
  modalBox: {
    backgroundColor: 'rgba(30,20,60,0.95)',
    borderRadius: RADIUS.xxl,
    padding: SPACING.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.3)',
    overflow: 'hidden',
  },
  modalTopBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  modalEmojiBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
    marginTop: SPACING.sm,
  },
  modalEmoji: { fontSize: 60 },
  modalName: { fontSize: FONTS.title, fontWeight: '800', marginBottom: SPACING.md },
  modalDesc: { fontSize: FONTS.regular, color: 'rgba(255,255,255,0.7)', textAlign: 'center', lineHeight: 26, marginBottom: SPACING.lg },
  closeBtn: { paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md, borderRadius: RADIUS.full },
  closeBtnText: { fontSize: FONTS.regular, fontWeight: '700', color: '#FFFFFF' },

  // 未解锁提示弹窗
  hintModalBox: {
    backgroundColor: 'rgba(30,20,60,0.95)',
    borderRadius: RADIUS.xxl,
    padding: SPACING.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.3)',
  },
  hintEmoji: { fontSize: 60, marginBottom: SPACING.md },
  hintTitle: { fontSize: FONTS.large, fontWeight: '700', color: '#FFFFFF', marginBottom: SPACING.sm, textAlign: 'center' },
  hintDesc: { fontSize: FONTS.regular, color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginBottom: SPACING.sm },
  highlight: { color: COLORS.accent, fontWeight: '800' },
  hintMotivation: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.5)', marginBottom: SPACING.lg },
  hintCloseBtn: { backgroundColor: COLORS.primary, paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md, borderRadius: RADIUS.full },
  hintCloseBtnText: { fontSize: FONTS.regular, fontWeight: '700', color: '#FFFFFF' },
});
