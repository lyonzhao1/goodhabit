import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  Dimensions,
} from 'react-native';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { OCEAN_ANIMALS, getUnlockedAnimals } from '../../src/constants/oceanAnimals';
import { COLORS, FONTS, SPACING, RADIUS } from '../../src/constants/theme';

const { width } = Dimensions.get('window');
const CARD_SIZE = (width - SPACING.md * 2 - SPACING.sm * 2) / 3;

export default function OceanScreen() {
  const { selectedChild } = useModeStore();
  const { children } = useChildStore();
  const [selectedAnimal, setSelectedAnimal] = useState<any>(null);
  const [showUnlockHint, setShowUnlockHint] = useState<{ animal: any; pointsNeeded: number } | null>(null);

  const child = children.find((c) => c.id === selectedChild?.id) ?? selectedChild;
  const totalPoints = child?.total_points ?? 0;
  const { unlocked, locked, nextAnimal, progressToNext } = getUnlockedAnimals(totalPoints);

  const handleAnimalPress = (animal: any) => {
    const isUnlocked = animal.unlockPoints <= totalPoints;
    if (isUnlocked) {
      setSelectedAnimal(animal);
    } else {
      setShowUnlockHint({
        animal,
        pointsNeeded: animal.unlockPoints - totalPoints,
      });
    }
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* 海洋探险头部 */}
        <View style={styles.headerCard}>
          <Text style={styles.headerTitle}>🌊 海洋探险记</Text>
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
                <View style={[styles.progressFill, { width: `${progressToNext}%` }]} />
              </View>
            </View>
          )}

          {!nextAnimal && (
            <View style={styles.allUnlockedBox}>
              <Text style={styles.allUnlockedEmoji}>🎊</Text>
              <Text style={styles.allUnlockedText}>太厉害啦！你发现了所有海洋朋友！</Text>
            </View>
          )}
        </View>

        {/* 海洋动物网格 */}
        <Text style={styles.sectionTitle}>🐠 我的海洋朋友</Text>
        <View style={styles.grid}>
          {OCEAN_ANIMALS.map((animal) => {
            const isUnlocked = animal.unlockPoints <= totalPoints;
            return (
              <TouchableOpacity
                key={animal.id}
                style={[
                  styles.animalCard,
                  isUnlocked
                    ? { backgroundColor: animal.color + '20', borderColor: animal.color + '60' }
                    : styles.animalCardLocked,
                ]}
                onPress={() => handleAnimalPress(animal)}
                activeOpacity={0.7}
              >
                <View style={styles.emojiContainer}>
                  {/* 始终显示动物 emoji，未解锁时半透明 */}
                  <Text style={[styles.animalEmoji, !isUnlocked && styles.emojiLocked]}>
                    {animal.emoji}
                  </Text>
                  {/* 未解锁时小锁角标 */}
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
          })}
        </View>
      </ScrollView>

      {/* 动物详情弹窗 */}
      <Modal visible={!!selectedAnimal} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setSelectedAnimal(null)}
        >
          <View
            style={[
              styles.modalBox,
              selectedAnimal && { borderTopColor: selectedAnimal.color, borderTopWidth: 4 },
            ]}
          >
            <View style={[styles.modalEmojiBg, { backgroundColor: selectedAnimal?.color + '20' }]}>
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
  container: { flex: 1, backgroundColor: COLORS.childBg },
  scroll: { padding: SPACING.md, paddingBottom: SPACING.xxl },

  // 头部卡片
  headerCard: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  headerTitle: { fontSize: FONTS.title, fontWeight: '800', color: COLORS.white, marginBottom: SPACING.md, textAlign: 'center' },
  statsRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: SPACING.md },
  statItem: { alignItems: 'center', paddingHorizontal: SPACING.lg },
  statNumber: { fontSize: FONTS.heading, fontWeight: '800', color: COLORS.white },
  statLabel: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.8)' },
  statDivider: { width: 1, height: 40, backgroundColor: 'rgba(255,255,255,0.3)' },

  // 进度
  progressSection: { marginTop: SPACING.sm },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  nextAnimalInfo: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  nextEmoji: { fontSize: 24 },
  nextLabel: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  progressPct: { fontSize: FONTS.small, color: COLORS.accent, fontWeight: '700' },
  progressBg: { height: 10, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: RADIUS.full, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: COLORS.accent, borderRadius: RADIUS.full },

  allUnlockedBox: { alignItems: 'center', marginTop: SPACING.sm },
  allUnlockedEmoji: { fontSize: 36, marginBottom: 4 },
  allUnlockedText: { fontSize: FONTS.regular, color: COLORS.accent, fontWeight: '700', textAlign: 'center' },

  // 网格
  sectionTitle: { fontSize: FONTS.large, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.md },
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
    backgroundColor: COLORS.disabled,
    borderColor: COLORS.border,
  },
  emojiContainer: { position: 'relative', marginBottom: 4 },
  animalEmoji: { fontSize: 40 },
  emojiLocked: { opacity: 0.35 },
  lockCorner: {
    position: 'absolute',
    bottom: -2,
    right: -6,
  },
  lockSmall: { fontSize: 12 },
  animalName: { fontSize: FONTS.small, fontWeight: '700', textAlign: 'center' },
  nameLocked: { color: COLORS.textMuted },
  pointsNeeded: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },

  // 详情弹窗
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: SPACING.lg },
  modalBox: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xxl,
    padding: SPACING.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
  },
  modalEmojiBg: {
    width: 100,
    height: 100,
    borderRadius: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  modalEmoji: { fontSize: 60 },
  modalName: { fontSize: FONTS.title, fontWeight: '800', marginBottom: SPACING.md },
  modalDesc: { fontSize: FONTS.regular, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 26, marginBottom: SPACING.lg },
  closeBtn: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
  },
  closeBtnText: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.white },

  // 未解锁提示弹窗
  hintModalBox: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xxl,
    padding: SPACING.xl,
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  hintEmoji: { fontSize: 60, marginBottom: SPACING.md },
  hintTitle: { fontSize: FONTS.large, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.sm, textAlign: 'center' },
  hintDesc: { fontSize: FONTS.regular, color: COLORS.textSecondary, textAlign: 'center', marginBottom: SPACING.sm },
  highlight: { color: COLORS.accent, fontWeight: '800' },
  hintMotivation: { fontSize: FONTS.small, color: COLORS.textMuted, marginBottom: SPACING.lg },
  hintCloseBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
  },
  hintCloseBtnText: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.white },
});
