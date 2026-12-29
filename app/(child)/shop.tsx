import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { useAuthStore } from '../../src/store/authStore';
import { redeemReward } from '../../src/services/rewardService';
import {
  fetchChildDashboard,
  readDashboardCache,
  patchShopCacheAfterRedeem,
  type ChildDashboard,
} from '../../src/services/dashboardService';
import { COLORS, FONTS, SPACING, RADIUS, CHILD_NIGHT_GRADIENT, SCORE_GRADIENT, hexToRgba } from '../../src/constants/theme';
import { APP_ICONS, POINTS_MARK, resolveRewardVisual } from '../../src/constants/icons';
import { notify, notifyError, confirmAction } from '../../src/utils/dialog';
import { Database } from '../../src/services/supabase';
import StarField from '../../src/components/common/StarField';
import VisualIcon from '../../src/components/common/VisualIcon';

type Reward = Database['rewards'];
type Redemption = Database['reward_redemptions'];

const STATUS_INFO: Record<
  string,
  { text: string; ion: keyof typeof APP_ICONS; color: string }
> = {
  confirmed: { text: '已兑换', ion: 'check', color: COLORS.success },
  cancelled: { text: '没换成功，星星已退回', ion: 'close', color: COLORS.danger },
};

// 网格卡片图标背景色
const ICON_BG_COLORS = [
  '#FFE8E8', '#FFF0E0', '#FFF9E0', '#E0F7F4',
  '#EDE0FF', '#FFE0F5', '#E0EEFF', '#E0FFF5',
];

export default function ChildShopScreen() {
  const { selectedChild } = useModeStore();
  const { user } = useAuthStore();
  const { updateChild } = useChildStore();
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [history, setHistory] = useState<Redemption[]>([]);
  const [balance, setCurrentPoints] = useState<number | null>(null);
  const currentPoints = balance ?? 0;
  const [refreshing, setRefreshing] = useState(false);
  const [redeeming, setRedeeming] = useState<string | null>(null);
  // 加载失败且无数据：显示「网络不好+重试」，不误导成「没有心愿」
  const [loadFailed, setLoadFailed] = useState(false);

  // 用 useWindowDimensions 而不是模块级的 Dimensions.get，
  // 保证 Web 端窗口变化 / 折叠屏展开后网格宽度会重新计算
  const { width } = useWindowDimensions();
  const cardWidth = (width - SPACING.md * 2 - SPACING.sm) / 2;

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

  // 拉取序号：兑换后的刷新与在途请求可能重叠，只认最新一次结果
  const loadSeqRef = useRef(0);

  function applyShop(d: ChildDashboard) {
    if (!selectedChild) return;
    setLoadFailed(false);
    setRewards(d.rewards ?? []);
    setHistory(d.redemptions ?? []);
    setCurrentPoints(d.child.current_points);
    updateChild(selectedChild.id, d.child);
  }

  async function loadData() {
    if (!selectedChild || !user) return;
    const seq = ++loadSeqRef.current;
    setRefreshing(true);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const cached = await readDashboardCache(selectedChild.id, true);
    if (cached && seq === loadSeqRef.current) applyShop(cached);
    try {
      const fresh = await Promise.race([
        fetchChildDashboard(selectedChild.id, true),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error('加载超时')), 15000);
        }),
      ]);
      if (seq !== loadSeqRef.current) return;
      applyShop(fresh);
    } catch (e: any) {
      if (seq !== loadSeqRef.current) return;
      console.error('[ChildShop] loadData error:', e);
      setLoadFailed(true);
    } finally {
      clearTimeout(timer);
      if (seq === loadSeqRef.current) setRefreshing(false);
    }
  }

  // 登录状态就绪后再加载（loadData 内部已有 user 守卫）
  useEffect(() => {
    setCurrentPoints(null);
    setRewards([]);
    setHistory([]);
    setLoadFailed(false);
    void loadData();
    return () => { loadSeqRef.current++; };
  }, [selectedChild?.id, user?.id]);

  async function handleRefresh() {
    if (!refreshing) await loadData();
  }

  async function handleRedeem(reward: Reward) {
    if (!selectedChild) return;
    if (currentPoints < reward.points_cost) {
      notify('星星不够哦', `还需要 ${reward.points_cost - currentPoints} 颗星星，继续加油做任务吧！`);
      return;
    }
    confirmAction({
      title: `要换 ${reward.name} 吗？`,
      message: `需要 ${POINTS_MARK} ${reward.points_cost} 颗星星，兑换后立即生效，星星会马上扣除。`,
      confirmText: '我要换！',
      onConfirm: async () => {
        setRedeeming(reward.id);
        try {
          // 兑换即成交（服务端原子执行：扣分 + 扣库存 + 写入已兑换记录）
          const result = await redeemReward(reward.id, selectedChild.id);
          // 同步修补本地缓存，下次进页面秒开即是最新余额
          void patchShopCacheAfterRedeem(
            selectedChild.id,
            {
              id: result.redemptionId,
              reward_id: reward.id,
              child_id: selectedChild.id,
              reward_name: result.rewardName,
              points_spent: result.pointsSpent,
              status: 'confirmed',
              points_reserved: true,
              redeemed_at: new Date().toISOString(),
              confirmed_at: new Date().toISOString(),
              fulfilled_at: null,
            },
            reward.id
          );
          await loadData();
          notify('换到啦！', `${result.rewardName} 已经兑换成功，去找爸爸妈妈领取吧。`);
        } catch (e: any) {
          notifyError(e.message, '兑换失败');
        } finally {
          setRedeeming(null);
        }
      },
    });
  }

  const renderRewardCard = ({ item, index }: { item: Reward; index: number }) => {
    const canAfford = currentPoints >= item.points_cost;
    const busy = redeeming === item.id;
    // 图标类别色优先（同类礼物同色），无类别色时才用轮换底色
    const visual = resolveRewardVisual(item.name, item.icon);
    const iconBg = visual.tint ? hexToRgba(visual.tint, 0.16) : ICON_BG_COLORS[index % ICON_BG_COLORS.length];
    const progress = Math.min(100, Math.round((currentPoints / item.points_cost) * 100));

    return (
      <TouchableOpacity
        key={item.id}
        style={[styles.gridCard, { width: cardWidth }]}
        onPress={() => handleRedeem(item)}
        activeOpacity={0.8}
        disabled={!canAfford || busy}
        accessibilityRole="button"
        accessibilityLabel={
          canAfford
            ? `兑换 ${item.name}，需要 ${item.points_cost} 颗星星`
            : `${item.name}，还差 ${item.points_cost - currentPoints} 颗星星`
        }
      >
        {/* 圆形图标区（类别色芯片） */}
        <View style={[styles.gridIconWrap, { backgroundColor: iconBg }]}>
          <VisualIcon
            spec={visual}
            size={36}
            color={COLORS.primary}
          />
        </View>

        {/* 礼物名 */}
        <Text style={styles.gridName} numberOfLines={2}>{item.name}</Text>

        {/* 积分 */}
        <Text style={[styles.gridCost, canAfford ? styles.costAfford : styles.costCant]}>
          {POINTS_MARK} {item.points_cost}
        </Text>

        {/* 进度条 */}
        <View style={styles.gridProgressBg}>
          <LinearGradient
            colors={canAfford ? ['#6EE7B7', '#34D399'] : ['#13796F', '#FFAC85']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.gridProgressFill, { width: `${progress}%` as any }]}
          />
        </View>

        {/* 兑换按钮（非交互元素，点击交给整张卡片处理） */}
        <View style={[styles.gridRedeemBtn, canAfford ? styles.redeemActive : styles.redeemDisabled]}>
          <Text style={[styles.gridRedeemText, !canAfford && styles.redeemTextDisabled]}>
            {busy ? '兑换中...' : canAfford ? '立即兑换 ✨' : `还差 ${item.points_cost - currentPoints}`}
          </Text>
        </View>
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#83E6CB" />}
      >
        {/* 积分卡片 - 粉紫渐变 */}
        <LinearGradient
          colors={SCORE_GRADIENT.colors as [string, string, string]}
          start={SCORE_GRADIENT.start}
          end={SCORE_GRADIENT.end}
          style={styles.pointsCard}
        >
          <View style={styles.pointsRow}>
            <Animated.Text
              style={[styles.bigStar, { transform: [{ rotate: starRotation }] }]}
              allowFontScaling={false}
            >
              {POINTS_MARK}
            </Animated.Text>
            <View>
              <Text style={styles.pointsValue}>{balance ?? '—'}</Text>
              <Text style={styles.pointsLabel}>我的星星</Text>
            </View>
          </View>
          <View style={styles.pointsBubble}>
            <Text style={styles.bubbleText}>
              {balance === null ? (refreshing ? '正在找心愿…' : '心愿还没取到') : rewards.length > 0
                ? `距离最近的礼物还差 ${Math.max(0, (rewards[0]?.points_cost ?? 999) - currentPoints)} 颗星`
                : '暂无可兑换的礼物'}
            </Text>
          </View>
        </LinearGradient>

        {/* 礼物标题 */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>星愿池</Text>
          <Text style={styles.sectionCount}>{balance === null ? '—' : rewards.length + ' 个心愿'}</Text>
        </View>

        {/* 加载失败且无数据：说人话 + 重试入口 */}
        {loadFailed && (
          <View style={styles.emptyCard}>
            <Ionicons name={APP_ICONS.alert} size={40} color={COLORS.warning} />
            <Text style={styles.emptyTitle}>{refreshing ? '正在重新加载…' : '心愿暂时没取到'}</Text>
            <Text style={styles.emptyDesc}>{balance === null ? '请稍后再试一次' : '现在显示的是上次的记录'}</Text>
            <TouchableOpacity style={styles.retryBtn} disabled={refreshing} onPress={handleRefresh} accessibilityRole="button">
              <Ionicons name={APP_ICONS.refresh} size={16} color="#FFFFFF" />
              <Text style={styles.retryBtnText}>{refreshing ? '重试中…' : '重试'}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 礼物网格 */}
        {balance !== null && rewards.length === 0 && !loadFailed ? (
          <View style={styles.emptyCard}>
            <Ionicons name={APP_ICONS.tabWish} size={44} color={COLORS.primaryLight} />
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
            <Text style={styles.sectionTitle}>兑换记录</Text>
            {history.slice(0, 10).map((item) => {
              const status =
                STATUS_INFO[item.status] ?? {
                  text: item.status,
                  ion: 'info' as const,
                  color: COLORS.textMuted,
                };
              return (
                <View key={item.id} style={styles.historyCard}>
                  <View style={styles.historyLeft}>
                    <Ionicons name={APP_ICONS[status.ion]} size={22} color={status.color} />
                    <View>
                      <Text style={styles.historyName}>{item.reward_name}</Text>
                      <Text style={[styles.historyStatus, { color: status.color }]}>{status.text}</Text>
                    </View>
                  </View>
                  <View style={styles.historyRight}>
                    <Text style={styles.historyCost}>
                      {POINTS_MARK} {item.points_spent}
                    </Text>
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
    shadowColor: '#13796F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  pointsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm },
  // 货币符号用文字星形 ★（可着色、全平台一致）
  bigStar: { fontSize: 48, color: COLORS.accent, marginRight: SPACING.md },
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
    color: '#83E6CB',
    backgroundColor: 'rgba(134,228,204,0.2)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(134,228,204,0.3)',
  },

  // 空状态
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl, gap: SPACING.sm },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: FONTS.small, fontWeight: '800' },
  emptyTitle: { fontSize: FONTS.large, fontWeight: '700', color: '#FFFFFF' },
  emptyDesc: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.6)', marginTop: 4 },

  // 2列网格
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm },

  // 网格卡片（宽度由 useWindowDimensions 计算后内联传入）
  gridCard: {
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
  historyDate: { fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
});
