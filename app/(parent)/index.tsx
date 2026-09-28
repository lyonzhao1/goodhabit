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
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/store/authStore';
import { useChildStore } from '../../src/store/childStore';
import { useModeStore } from '../../src/store/modeStore';
import { usePendingStore } from '../../src/store/pendingStore';
import { getChildren } from '../../src/services/childService';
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
  const refreshPending = usePendingStore((s) => s.refresh);
  const [refreshing, setRefreshing] = useState(false);

  async function loadChildren() {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getChildren(user.id);
      setChildren(data);
      // 顺带刷新待确认兑换数量，让孩子提交的申请在角标上可见
      refreshPending(user.id);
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

            {/* 快速切换到儿童模式 */}
            {children.length > 0 && (
              <View style={styles.switchSection}>
                <Text style={styles.switchLabel}>
                  点击头像进入儿童模式
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.childRow}>
                  {children.map((child) => (
                    <TouchableOpacity
                      key={child.id}
                      style={styles.childSwitchBtn}
                      onPress={() => handleSwitchToChild(child)}
                    >
                      <Avatar name={child.name} color={child.avatar_color} size={56} />
                      <Text style={styles.childSwitchName}>{child.name}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
          {/* 底部波浪装饰 */}
          <View style={styles.waveDecor}>
            <Text style={styles.waveText}>~~~~~~~~~~~~~~~~~~~~</Text>
          </View>
        </View>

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
              <TouchableOpacity
                key={child.id}
                onPress={() => router.push(`/(parent)/child/${child.id}`)}
                activeOpacity={0.8}
              >
                <View style={[styles.childCard, { borderLeftColor: child.avatar_color }]}>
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
                        累计 {child.total_points} 分
                      </Text>
                    </View>
                  </View>
                  <View style={styles.arrowWrap}>
                    <Ionicons name={APP_ICONS.forward} size={18} color={COLORS.textMuted} />
                  </View>
                </View>
              </TouchableOpacity>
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

  // 切换儿童模式
  switchSection: { marginTop: SPACING.xs },
  switchLabel: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.85)', marginBottom: SPACING.sm, fontWeight: '600' },
  childRow: { flexDirection: 'row' },
  childSwitchBtn: { alignItems: 'center', marginRight: SPACING.lg },
  childSwitchName: { fontSize: FONTS.tiny, color: COLORS.white, marginTop: 6, fontWeight: '600' },

  // 波浪
  waveDecor: { alignItems: 'center', marginTop: SPACING.xs },
  waveText: { fontSize: 16, color: 'rgba(255,255,255,0.3)', letterSpacing: 2 },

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

  // 孩子卡片
  childCard: {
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
    shadowRadius: 10,
    elevation: 3,
  },
  childLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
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
