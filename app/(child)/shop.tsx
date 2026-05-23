import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Animated,
  RefreshControl,
} from 'react-native';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { useAuthStore } from '../../src/store/authStore';
import { getActiveRewardsForChild, redeemReward, getRedemptionHistory } from '../../src/services/rewardService';
import { getChild } from '../../src/services/childService';
import { COLORS, FONTS, SPACING, RADIUS } from '../../src/constants/theme';
import { Database } from '../../src/services/supabase';

type Reward = Database['rewards'];
type Redemption = Database['reward_redemptions'];

// 礼物图标映射
const REWARD_ICONS: Record<string, string> = {
  '动画片': '📺',
  '电视': '📺',
  '冰淇淋': '🍦',
  '雪糕': '🍦',
  '玩具': '🧸',
  '公园': '🎡',
  '游乐场': '🎠',
  '零食': '🍪',
  '饼干': '🍪',
  '故事': '📚',
  '书': '📚',
  '贴纸': '⭐',
  '游戏': '🎮',
  '蛋糕': '🎂',
  '电影': '🎬',
  '游泳': '🏊',
  '画画': '🎨',
  '积木': '🧱',
};

function getRewardIcon(name: string): string {
  for (const key of Object.keys(REWARD_ICONS)) {
    if (name.includes(key)) return REWARD_ICONS[key];
  }
  return '🎁';
}

const STATUS_INFO: Record<string, { text: string; emoji: string; color: string }> = {
  pending: { text: '等待家长确认', emoji: '⏳', color: COLORS.warning },
  confirmed: { text: '已兑换', emoji: '🎉', color: COLORS.success },
  cancelled: { text: '已取消', emoji: '😢', color: COLORS.danger },
};

// 彩虹卡片颜色
const CARD_COLORS = [
  '#FFE8E8', '#FFF3E0', '#FFFDE7', '#E8F5E9',
  '#E3F2FD', '#F3E5F5', '#FCE4EC', '#E0F7FA',
];

export default function ChildShopScreen() {
  const { selectedChild } = useModeStore();
  const { user } = useAuthStore();
  const { children, updateChild } = useChildStore();
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [history, setHistory] = useState<Redemption[]>([]);
  const [currentPoints, setCurrentPoints] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [redeeming, setRedeeming] = useState<string | null>(null);

  // 星星旋转动画
  const starSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spin = Animated.loop(
      Animated.sequence([
        Animated.timing(starSpin, { toValue: 1, duration: 2000, useNativeDriver: true }),
        Animated.timing(starSpin, { toValue: 0, duration: 2000, useNativeDriver: true }),
      ])
    );
    spin.start();
    return () => spin.stop();
  }, []);

  const starRotation = starSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const child = children.find((c) => c.id === selectedChild?.id) ?? selectedChild;

  async function loadData() {
    if (!selectedChild || !user) return;
    try {
      const [rewardsData, histData, childData] = await Promise.all([
        getActiveRewardsForChild(user.id),
        getRedemptionHistory(selectedChild.id),
        getChild(selectedChild.id),
      ]);
      setRewards(rewardsData);
      setHistory(histData);
      setCurrentPoints(childData.current_points);
      updateChild(selectedChild.id, childData);
    } catch (e: any) {
      console.error('[ChildShop] loadData error:', e);
    }
  }

  useEffect(() => { loadData(); }, [selectedChild]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  async function handleRedeem(reward: Reward) {
    if (!selectedChild) return;

    if (currentPoints < reward.points_cost) {
      Alert.alert(
        '积分不够哦 😢',
        `还需要 ${reward.points_cost - currentPoints} 颗星星才能换这个礼物，继续加油做任务吧！`
      );
      return;
    }

    Alert.alert(
      `要换 ${reward.name} 吗？`,
      `需要 ⭐ ${reward.points_cost} 颗星星\n申请后等爸爸妈妈确认就可以得到啦！`,
      [
        { text: '再想想', style: 'cancel' },
        {
          text: '我要换！',
          onPress: async () => {
            setRedeeming(reward.id);
            try {
              await redeemReward(reward.id, selectedChild.id, reward.name, reward.points_cost);
              Alert.alert('申请成功 🎉', '已经告诉爸爸妈妈啦，等他们同意就可以得到礼物！');
              await loadData();
            } catch (e: any) {
              Alert.alert('申请失败', e.message);
            } finally {
              setRedeeming(null);
            }
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />}
      >
        {/* 积分展示 - 大星星 */}
        <View style={styles.pointsCard}>
          <View style={styles.pointsRow}>
            <Animated.Text style={[styles.bigStar, { transform: [{ rotate: starRotation }] }]}>
              ⭐
            </Animated.Text>
            <View>
              <Text style={styles.pointsValue}>{currentPoints}</Text>
              <Text style={styles.pointsLabel}>我的星星</Text>
            </View>
          </View>
          <View style={styles.pointsBubble}>
            <Text style={styles.bubbleText}>
              {rewards.length > 0
                ? `距离最近的礼物还差 ${Math.max(0, (rewards[0]?.points_cost ?? 999) - currentPoints)} 颗星`
                : '暂无可兑换的礼物'}
            </Text>
          </View>
        </View>

        {/* 礼物列表标题 */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>🎁 礼物橱窗</Text>
          <Text style={styles.sectionCount}>{rewards.length} 个</Text>
        </View>

        {/* 礼物列表 */}
        {rewards.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🎁</Text>
            <Text style={styles.emptyTitle}>还没有礼物呢</Text>
            <Text style={styles.emptyDesc}>让爸爸妈妈帮你添加一些想要的礼物吧！</Text>
          </View>
        ) : (
          rewards.map((reward, index) => {
            const canAfford = currentPoints >= reward.points_cost;
            const icon = getRewardIcon(reward.name);
            const progress = Math.min(100, Math.round((currentPoints / reward.points_cost) * 100));
            const bgColor = CARD_COLORS[index % CARD_COLORS.length];

            return (
              <TouchableOpacity
                key={reward.id}
                onPress={() => handleRedeem(reward)}
                activeOpacity={0.8}
                disabled={redeeming === reward.id}
              >
                <View style={[styles.rewardCard, { borderLeftColor: bgColor }]}>
                  {/* 礼物图标 */}
                  <View style={[styles.rewardIconWrap, { backgroundColor: bgColor }]}>
                    <Text style={styles.rewardIcon}>{icon}</Text>
                  </View>

                  {/* 礼物信息 */}
                  <View style={styles.rewardInfo}>
                    <Text style={styles.rewardName}>{reward.name}</Text>
                    <View style={styles.costRow}>
                      <Text style={[styles.rewardCost, canAfford ? styles.costOk : styles.costLow]}>
                        ⭐ {reward.points_cost}
                      </Text>
                      {!canAfford && (
                        <Text style={styles.costDiff}>
                          还差 {reward.points_cost - currentPoints}
                        </Text>
                      )}
                    </View>

                    {/* 进度条 */}
                    <View style={styles.progressBar}>
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${progress}%`,
                            backgroundColor: canAfford ? COLORS.success : COLORS.primaryLight,
                          },
                        ]}
                      />
                    </View>
                  </View>

                  {/* 兑换按钮 */}
                  <View style={[styles.redeemBtn, canAfford ? styles.redeemBtnActive : styles.redeemBtnDisabled]}>
                    <Text style={[styles.redeemBtnText, !canAfford && styles.redeemBtnTextDisabled]}>
                      {redeeming === reward.id ? '...' : canAfford ? '换！' : '加油'}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })
        )}

        {/* 兑换历史 */}
        {history.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.sectionTitle}>📋 我的兑换记录</Text>
            {history.slice(0, 10).map((item) => {
              const status = STATUS_INFO[item.status] ?? { text: item.status, emoji: '📌', color: COLORS.textMuted };
              return (
                <View key={item.id} style={styles.historyCard}>
                  <View style={styles.historyLeft}>
                    <Text style={styles.historyEmoji}>{status.emoji}</Text>
                    <View>
                      <Text style={styles.historyName}>{item.reward_name}</Text>
                      <Text style={[styles.historyStatus, { color: status.color }]}>{status.text}</Text>
                    </View>
                  </View>
                  <View style={styles.historyRight}>
                    <Text style={styles.historyCost}>⭐ {item.points_spent}</Text>
                    <Text style={styles.historyDate}>{item.redeemed_at.slice(5, 10)}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.childBg },
  scroll: { padding: SPACING.md, paddingBottom: SPACING.xxl },

  // 积分卡片
  pointsCard: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  pointsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm },
  bigStar: { fontSize: 48, marginRight: SPACING.md },
  pointsValue: { fontSize: FONTS.display, fontWeight: '800', color: COLORS.white },
  pointsLabel: { fontSize: FONTS.regular, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  pointsBubble: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    alignSelf: 'flex-start',
  },
  bubbleText: { fontSize: FONTS.small, color: COLORS.white, fontWeight: '600' },

  // 标题
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONTS.large, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.sm },
  sectionCount: {
    fontSize: FONTS.small,
    fontWeight: '700',
    color: COLORS.primary,
    backgroundColor: 'rgba(74, 144, 217, 0.1)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },

  // 空状态
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyEmoji: { fontSize: 60, marginBottom: SPACING.sm },
  emptyTitle: { fontSize: FONTS.large, fontWeight: '700', color: COLORS.textPrimary },
  emptyDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 4 },

  // 礼物卡片
  rewardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderLeftWidth: 5,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  rewardIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  rewardIcon: { fontSize: 30 },
  rewardInfo: { flex: 1 },
  rewardName: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },
  costRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginTop: 2 },
  rewardCost: { fontSize: FONTS.small, fontWeight: '700' },
  costOk: { color: COLORS.success },
  costLow: { color: COLORS.textMuted },
  costDiff: { fontSize: FONTS.tiny, color: COLORS.warning, fontWeight: '600' },
  progressBar: {
    height: 8,
    backgroundColor: COLORS.disabled,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
    marginTop: 6,
  },
  progressFill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },

  // 兑换按钮
  redeemBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.lg,
    marginLeft: SPACING.sm,
  },
  redeemBtnActive: { backgroundColor: COLORS.success },
  redeemBtnDisabled: { backgroundColor: COLORS.disabled },
  redeemBtnText: { fontSize: FONTS.regular, fontWeight: '800', color: COLORS.white },
  redeemBtnTextDisabled: { color: COLORS.textMuted },

  // 兑换历史
  historySection: { marginTop: SPACING.lg },
  historyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.xs,
  },
  historyLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 },
  historyEmoji: { fontSize: 24 },
  historyName: { fontSize: FONTS.small, fontWeight: '600', color: COLORS.textPrimary },
  historyStatus: { fontSize: FONTS.tiny, fontWeight: '600', marginTop: 1 },
  historyRight: { alignItems: 'flex-end' },
  historyCost: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.accent },
  historyDate: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
});
