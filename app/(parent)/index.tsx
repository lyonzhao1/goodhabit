import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/store/authStore';
import { useChildStore } from '../../src/store/childStore';
import { useModeStore } from '../../src/store/modeStore';
import { getChildren } from '../../src/services/childService';
import { hasPinCode } from '../../src/services/authService';
import { Avatar } from '../../src/components/common/Avatar';
import { Button } from '../../src/components/common/Button';
import { COLORS, FONTS, SPACING, RADIUS } from '../../src/constants/theme';
import { Database } from '../../src/services/supabase';
import PinModal from '../../src/components/parent/PinModal';

type Child = Database['children'];

export default function ParentHomeScreen() {
  const { user, signOut } = useAuthStore();
  const { children, setChildren, setLoading } = useChildStore();
  const { switchToChildMode } = useModeStore();
  const [refreshing, setRefreshing] = useState(false);
  const [pinModalVisible, setPinModalVisible] = useState(false);
  const [selectedChildForSwitch, setSelectedChildForSwitch] = useState<Child | null>(null);

  async function loadChildren() {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getChildren(user.id);
      setChildren(data);
    } catch (e: any) {
      Alert.alert('加载失败', e.message);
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

  async function handleSwitchToChild(child: Child) {
    if (!user) return;
    const hasPin = await hasPinCode(user.id);
    if (!hasPin) {
      Alert.alert(
        '需要设置 PIN 码',
        '切换到儿童模式前，请先在「其它设置」中设置 PIN 码，防止孩子随意退出',
        [
          { text: '去设置', onPress: () => router.push('/(parent)/settings') },
          { text: '取消', style: 'cancel' },
        ]
      );
      return;
    }
    setSelectedChildForSwitch(child);
    setPinModalVisible(true);
  }

  function handlePinSuccess() {
    if (selectedChildForSwitch) {
      switchToChildMode(selectedChildForSwitch);
      setPinModalVisible(false);
      setSelectedChildForSwitch(null);
      router.replace('/(child)/');
    }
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
                <Text style={styles.greeting}>👋 你好，家长</Text>
                <Text style={styles.subtitle}>{user?.email}</Text>
              </View>
              <TouchableOpacity onPress={() => Alert.alert('退出登录', '确定要退出吗？', [
                { text: '取消', style: 'cancel' },
                { text: '退出', style: 'destructive', onPress: signOut },
              ])}>
                <View style={styles.logoutChip}>
                  <Text style={styles.logoutText}>退出</Text>
                </View>
              </TouchableOpacity>
            </View>

            {/* 快速切换到儿童模式 */}
            {children.length > 0 && (
              <View style={styles.switchSection}>
                <Text style={styles.switchLabel}>🌊 点击头像进入儿童模式</Text>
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
            <Text style={styles.sectionTitle}>👨‍👧‍👦 我的宝贝</Text>
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => router.push('/(parent)/child/add')}
            >
              <Text style={styles.addButtonText}>+ 添加</Text>
            </TouchableOpacity>
          </View>

          {children.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>🐣</Text>
              <Text style={styles.emptyTitle}>还没有添加小朋友</Text>
              <Text style={styles.emptyDesc}>点击右上角「+ 添加」开始吧</Text>
              <TouchableOpacity
                style={styles.emptyAddBtn}
                onPress={() => router.push('/(parent)/child/add')}
              >
                <Text style={styles.emptyAddBtnText}>添加小朋友 🎉</Text>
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
                          <Text style={styles.pointsChipText}>⭐ {child.current_points} 可用</Text>
                        </View>
                      </View>
                      <Text style={styles.childTotalPoints}>
                        累计 {child.total_points} 分
                      </Text>
                    </View>
                  </View>
                  <View style={styles.arrowWrap}>
                    <Text style={styles.arrow}>›</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </ScrollView>

      {/* PIN 验证弹窗 */}
      {user && (
        <PinModal
          visible={pinModalVisible}
          userId={user.id}
          title={`验证 PIN 码`}
          subtitle={`切换到 ${selectedChildForSwitch?.name ?? ''} 的儿童模式`}
          onSuccess={handlePinSuccess}
          onCancel={() => { setPinModalVisible(false); setSelectedChildForSwitch(null); }}
        />
      )}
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
  emptyEmoji: { fontSize: 60, marginBottom: SPACING.sm },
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
