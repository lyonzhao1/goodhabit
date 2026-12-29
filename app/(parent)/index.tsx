import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/store/authStore';
import { useChildStore } from '../../src/store/childStore';
import { useModeStore } from '../../src/store/modeStore';
import { getChildren } from '../../src/services/childService';
import { getRewards } from '../../src/services/rewardService';
import { Avatar } from '../../src/components/common/Avatar';
import { APP_ICONS, POINTS_MARK } from '../../src/constants/icons';
import { notifyError, confirmAction } from '../../src/utils/dialog';
import { COLORS, FONTS, SPACING, RADIUS } from '../../src/constants/theme';
import { Database } from '../../src/services/supabase';

type Child = Database['children'];

export default function ParentHomeScreen() {
  const { user, signOut } = useAuthStore();
  const { children, setChildren, setLoading } = useChildStore();
  const { switchToChildMode } = useModeStore();
  const [refreshing, setRefreshing] = useState(false);
  // 新手引导断点提示：有孩子但没备礼物时，提醒家长去布置星愿池
  const [noRewards, setNoRewards] = useState(false);

  async function loadChildren() {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getChildren(user.id);
      setChildren(data);
      if (data.length > 0) {
        const rewards = await getRewards(user.id);
        setNoRewards(rewards.filter((r) => r.is_active).length === 0);
      } else {
        setNoRewards(false);
      }
    } catch (e: any) {
      notifyError(e.message, '加载失败');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadChildren(); }, [user]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadChildren();
    setRefreshing(false);
  }

  // 进入 / 退出儿童模式均无需 PIN（家长已登录）；退出仅保留一次轻量确认，见 (child)/_layout.tsx
  function handleSwitchToChild(child: Child) {
    switchToChildMode(child);
    router.replace('/(child)');
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        {/* 顶部 Header - 蓝色渐变风格 */}
        <View style={styles.header}>
          <View style={styles.headerContent}>
            <View style={styles.headerTop}>
              <View>
                <Text style={styles.greeting}>你好，家长</Text>
                <Text style={styles.subtitle}>{user?.email}</Text>
              </View>
              <TouchableOpacity
                onPress={() =>
                  confirmAction({
                    title: '退出登录',
                    message: '确定要退出吗？',
                    confirmText: '退出',
                    destructive: true,
                    onConfirm: () => {
                      signOut();
                    },
                  })
                }
                accessibilityRole="button"
                accessibilityLabel="退出登录"
              >
                <View style={styles.logoutChip}>
                  <Ionicons name={APP_ICONS.logout} size={14} color={COLORS.white} />
                  <Text style={styles.logoutText}>退出</Text>
                </View>
              </TouchableOpacity>
            </View>

          </View>
        </View>

        {/* 新手引导：任务有了但礼物没备，动机链会断在星愿池 */}
        {noRewards && children.length > 0 && (
          <TouchableOpacity
            style={styles.setupBanner}
            onPress={() => router.push('/(parent)/shop')}
            accessibilityRole="button"
            accessibilityLabel="去布置礼物"
          >
            <Ionicons name={APP_ICONS.tabShop} size={22} color={COLORS.warning} />
            <View style={{ flex: 1 }}>
              <Text style={styles.setupTitle}>还差一步：备几个礼物</Text>
              <Text style={styles.setupDesc}>
                孩子赚的星星要有处花，第一天才有动力。点我去布置星愿池 →
              </Text>
            </View>
          </TouchableOpacity>
        )}

        {/* 孩子列表 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>我的宝贝</Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => router.push('/(parent)/child/add')}
              accessibilityRole="button"
              accessibilityLabel="添加小朋友"
            >
              <Ionicons name={APP_ICONS.add} size={16} color={COLORS.white} />
              <Text style={styles.addButtonText}>添加</Text>
            </TouchableOpacity>
          </View>

          {children.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name={APP_ICONS.tabChildren} size={32} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>还没有添加小朋友</Text>
              <Text style={styles.emptyDesc}>点击右上角「添加」开始吧</Text>
              <TouchableOpacity
                style={styles.emptyAddBtn}
                onPress={() => router.push('/(parent)/child/add')}
              >
                <Text style={styles.emptyAddBtnText}>添加小朋友</Text>
              </TouchableOpacity>
            </View>
          ) : (
            children.map((child) => (
              <View
                key={child.id}
                style={[styles.childCard, { borderLeftColor: child.avatar_color }]}
              >
                {/* 上半区：点卡片 = 管理这个孩子的任务/礼物/记录 */}
                <TouchableOpacity
                  onPress={() => router.push(`/(parent)/child/${child.id}`)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`管理 ${child.name} 的任务和礼物`}
                >
                  <View style={styles.childLeft}>
                    <Avatar name={child.name} color={child.avatar_color} size={56} />
                    <View style={styles.childText}>
                      <Text style={styles.childName}>{child.name}</Text>
                      <View style={styles.pointsRow}>
                        <View style={styles.pointsChip}>
                          <Text style={styles.pointsChipText}>
                            {POINTS_MARK} {child.current_points} 可用
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.childTotalPoints}>
                        累计 {child.total_points} 分 · 点卡片管理
                      </Text>
                    </View>
                    <View style={styles.arrowWrap}>
                      <Ionicons name={APP_ICONS.forward} size={18} color={COLORS.textMuted} />
                    </View>
                  </View>
                </TouchableOpacity>

                {/* 下半区：醒目的大按钮 = 把设备交给孩子玩 */}
                <TouchableOpacity
                  onPress={() => handleSwitchToChild(child)}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={`把设备交给 ${child.name}，进入儿童模式`}
                >
                  <LinearGradient
                    colors={['#13796F', '#42B59F']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.playBtn}
                  >
                    <Ionicons name={APP_ICONS.points} size={18} color="#FFD93D" />
                    <Text style={styles.playBtnText}>交给 {child.name} 去摘星星</Text>
                    <Ionicons name={APP_ICONS.forward} size={16} color="rgba(255,255,255,0.9)" />
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { paddingBottom: SPACING.xxl },

  // 顶部 Header
  header: {
    backgroundColor: COLORS.primary,
    paddingBottom: SPACING.md,
    borderBottomLeftRadius: RADIUS.xxl,
    borderBottomRightRadius: RADIUS.xxl,
    overflow: 'hidden',
  },
  headerContent: { padding: SPACING.md },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
  },
  greeting: { fontSize: FONTS.title, fontWeight: '800', color: COLORS.white },
  subtitle: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.7)', marginTop: 2 },
  logoutChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  logoutText: { color: COLORS.white, fontSize: FONTS.small, fontWeight: '600' },

  // 新手引导横幅
  setupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    padding: SPACING.md,
    backgroundColor: '#FFF7E8',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#FFB34766',
  },
  setupTitle: { fontSize: FONTS.body, fontWeight: '800', color: COLORS.textPrimary },
  setupDesc: { fontSize: FONTS.tiny, color: COLORS.textSecondary, marginTop: 2, lineHeight: 18 },

  // 孩子列表
  section: { padding: SPACING.md },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONTS.large, fontWeight: '800', color: COLORS.textPrimary },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
  },
  addButtonText: { color: COLORS.white, fontSize: FONTS.small, fontWeight: '700' },

  // 空状态
  emptyCard: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xxl,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 4,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.primary + '14',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  emptyTitle: { fontSize: FONTS.large, fontWeight: '700', color: COLORS.textPrimary },
  emptyDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 4 },
  emptyAddBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    marginTop: SPACING.lg,
  },
  emptyAddBtnText: { color: COLORS.white, fontSize: FONTS.regular, fontWeight: '700' },

  // 孩子卡片：上半区管理、下半区「交给孩子玩」大按钮，两种操作不再混淆
  childCard: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    marginBottom: SPACING.md,
    borderLeftWidth: 5,
    overflow: 'hidden',
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 3,
  },
  childLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, padding: SPACING.md },
  playBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    marginHorizontal: SPACING.md,
    marginBottom: SPACING.md,
    borderRadius: RADIUS.lg,
  },
  playBtnText: { color: COLORS.white, fontSize: FONTS.regular, fontWeight: '800' },
  childText: { flex: 1 },
  childName: { fontSize: FONTS.large, fontWeight: '800', color: COLORS.textPrimary },
  pointsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  pointsChip: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  pointsChipText: { fontSize: FONTS.small, color: COLORS.accent, fontWeight: '700' },
  childTotalPoints: { fontSize: FONTS.tiny, color: COLORS.textMuted, marginTop: 3 },
  arrowWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrow: { fontSize: 22, color: COLORS.textMuted, fontWeight: '600' },
});
