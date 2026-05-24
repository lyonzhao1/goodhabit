import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  Alert,
  Animated,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { useAuthStore } from '../../src/store/authStore';
import { getActiveRewardsForChild, redeemReward, getRedemptionHistory } from '../../src/services/rewardService';
import { getChild } from '../../src/services/childService';
import { COLORS, FONTS, SPACING, RADIUS, CHILD_NIGHT_GRADIENT, SCORE_GRADIENT } from '../../src/constants/theme';
import { Database } from '../../src/services/supabase';
import StarField from '../../src/components/common/StarField';

type Reward = Database['rewards'];
type Redemption = Database['reward_redemptions'];

const { width } = Dimensions.get('window');
const CARD_WIDTH = (width - SPACING.md * 2 - SPACING.sm) / 2;

const REWARD_ICONS: Record<string, string> = {
  '动画片': '📺', '电视': '📺', '冰淇淋': '🍦', '雪糕': '🍦',
  '玩具': '🧸', '公园': '🎡', '游乐场': '🎠', '零食': '🍪',
  '饼干': '🍪', '故事': '📚', '书': '📚', '贴纸': '⭐',
  '游戏': '🎮', '蛋糕': '🎂', '电影': '🎬', '游泳': '🏊',
  '画画': '🎨', '积木': '🧱',
};

function getRewardIcon(name: string): string {
  for (const key of Object.keys(REWARD_ICONS)) {
    if (name.includes(key)) return REWARD_ICONS[key];
  }
  return '🎁';
}

const STATUS_INFO: Record<string, { text: string; emoji: string; color: string }> = {
  pending: { text: '等待确认', emoji: '⏳', color: COLORS.warning },
  confirmed: { text: '已兑换', emoji: '🎉', color: COLORS.success },
  cancelled: { text: '已取消', emoji: '😢', color: COLORS.danger },
};

// 网格卡片图标背景色
const ICON_BG_COLORS = [
  '#FFE8E8', '#FFF0E0', '#FFF9E0', '#E0F7F4',
  '#EDE0FF', '#FFE0F5', '#E0EEFF', '#E0FFF5',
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

  const starRotation = starSpin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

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
      Alert.alert('星星不够哦 😢', `还需要 ${reward.points_cost - currentPoints} 颗星星，继续加油做任务吧！`);
      return;
    }
    Alert.alert(
      `要换 ${reward.name} 吗？`,
      `需要 ⭐ ${reward.points_cost} 颗星星\n申请后等爸爸妈妈确认就可以了！`,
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

  const renderRewardCard = ({ item, index }: { item: Reward; index: number }) => {
    const canAfford = currentPoints >= item.points_cost;
    const icon = getRewardIcon(item.name);
    const iconBg = ICON_BG_COLORS[index % ICON_BG_COLORS.length];
    const progress = Math.min(100, Math.round((currentPoints / item.points_cost) * 100));

    return (
      <TouchableOpacity
        style={styles.gridCard}
        onPress={() => handleRedeem(item)}
        activeOpacity={0.8}
        disabled={redeeming === item.id}
      >
        {/* 圆形图标区 */}
        <View style={[styles.gridIconWrap, { backgroundColor: iconBg }]}>
          <Text style={styles.gridIcon}>{icon}</Text>
        </View>

        {/* 礼物名 */}
        <Text style={styles.gridName} numberOfLines={2}>{item.name}</Text>

        {/* 积分 */}
        <Text style={[styles.gridCost, canAfford ? styles.costAfford : styles.costCant]}>
          ⭐ {item.points_cost}
        </Text>

        {/* 进度条 */}
        <View style={styles.gridProgressBg}>
          <LinearGradient
            colors={canAfford ? ['#6EE7B7', '#34D399'] : ['#7C5CFC', '#F0ABFC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.gridProgressFill, { width: `${progress}%` as any }]}
          />
        </View>

        {/* 兑换按钮 */}
        <TouchableOpacity
          style={[styles.gridRedeemBtn, canAfford ? styles.redeemActive : styles.redeemDisabled]}
          onPress={() => handleRedeem(item)}
          disabled={redeeming === item.id}
        >
          <Text style={[styles.gridRedeemText, !canAfford && styles.redeemTextDisabled]}>
            {redeeming === item.id ? '...' : canAfford ? '立即兑换 ✨' : `还差 ${item.points_cost - currentPoints}`}
          </Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={CHILD_NIGHT_GRADIENT.colors as [string, string, string]}
        style={StyleSheet.absoluteFill}
      />
      <StarField />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#A78BFA" />}
      >
        {/* 积分卡片 - 粉紫渐变 */}
        <LinearGradient
          colors={SCORE_GRADIENT.colors as [string, string, string]}
          start={SCORE_GRADIENT.start}
          end={SCORE_GRADIENT.end}
          style={styles.pointsCard}
        >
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
        </LinearGradient>

        {/* 礼物标题 */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>💫 星愿池</Text>
          <Text style={styles.sectionCount}>{rewards.length} 个心愿</Text>
        </View>

        {/* 礼物网格 */}
        {rewards.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>💫</Text>
            <Text style={styles.emptyTitle}>还没有心愿呢</Text>
            <Text style={styles.emptyDesc}>让爸爸妈妈帮你添加一些想要的礼物吧！</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {rewards.map((reward, index) => renderRewardCard({ item: reward, index }))}
          </View>
        )}

        {/* 兑换历史 */}
        {history.length > 0 && (
          <View style={styles.historySection}>
            <Text style={styles.sectionTitle}>📋 兑换记录</Text>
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
        <View style={{ height: SPACING.xxl }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: SPACING.md },

  // 积分卡片
  pointsCard: {
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
    shadowColor: '#7C5CFC',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  pointsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm },
  bigStar: { fontSize: 48, marginRight: SPACING.md },
  pointsValue: { fontSize: FONTS.display, fontWeight: '800', color: '#FFFFFF' },
  pointsLabel: { fontSize: FONTS.regular, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  pointsBubble: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    alignSelf: 'flex-start',
  },
  bubbleText: { fontSize: FONTS.small, color: '#FFFFFF', fontWeight: '600' },

  // 标题
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONTS.large, fontWeight: '700', color: '#FFFFFF', marginBottom: SPACING.sm },
  sectionCount: {
    fontSize: FONTS.small,
    fontWeight: '700',
    color: '#A78BFA',
    backgroundColor: 'rgba(167,139,250,0.2)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.3)',
  },

  // 空状态
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyEmoji: { fontSize: 60, marginBottom: SPACING.sm },
  emptyTitle: { fontSize: FONTS.large, fontWeight: '700', color: '#FFFFFF' },
  emptyDesc: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.6)', marginTop: 4 },

  // 2列网格
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },

  // 网格卡片
  gridCard: {
    width: CARD_WIDTH,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
  },
  gridIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  gridIcon: { fontSize: 38 },
  gridName: {
    fontSize: FONTS.regular,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: SPACING.xs,
  },
  gridCost: { fontSize: FONTS.small, fontWeight: '700', marginBottom: SPACING.xs },
  costAfford: { color: '#6EE7B7' },
  costCant: { color: 'rgba(255,255,255,0.6)' },
  gridProgressBg: {
    width: '100%',
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: RADIUS.full,
    overflow: 'hidden',
    marginBottom: SPACING.sm,
  },
  gridProgressFill: { height: '100%', borderRadius: RADIUS.full },

  // 兑换按钮
  gridRedeemBtn: {
    width: '100%',
    paddingVertical: 10,
    borderRadius: RADIUS.full,
    alignItems: 'center',
  },
  redeemActive: {
    backgroundColor: '#F472B6',
  },
  redeemDisabled: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  gridRedeemText: { fontSize: FONTS.small, fontWeight: '800', color: '#FFFFFF' },
  redeemTextDisabled: { color: 'rgba(255,255,255,0.4)' },

  // 兑换历史
  historySection: { marginTop: SPACING.lg },
  historyCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.xs,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  historyLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 },
  historyEmoji: { fontSize: 24 },
  historyName: { fontSize: FONTS.small, fontWeight: '600', color: '#FFFFFF' },
  historyStatus: { fontSize: FONTS.tiny, fontWeight: '600', marginTop: 1 },
  historyRight: { alignItems: 'flex-end' },
  historyCost: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.accent },
  historyDate: { fontSize: 11, color: 'rgba(255,255,255,0.4)', marginTop: 2 },
});
