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
import Sticker from '../../src/components/common/Sticker';
import { Avatar } from '../../src/components/common/Avatar';
import { APP_ICONS } from '../../src/constants/icons';
import { notifyError, confirmAction } from '../../src/utils/dialog';
import { COLORS, FONTS, SPACING, RADIUS, hexToRgba } from '../../src/constants/theme';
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

  // 家长点按钮进入儿童模式，返回时需要长按右上角。
  function handleSwitchToChild(child: Child) {
    switchToChildMode(child);
    router.replace('/(child)');
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <View style={styles.header}>
          <Sticker id={5} size={66} />
          <View style={styles.account}>
            <Text style={styles.greeting}>你好，家长</Text>
            <Text style={styles.subtitle} numberOfLines={1} ellipsizeMode="middle">{user?.email}</Text>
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
              <Ionicons name={APP_ICONS.logout} size={18} color={COLORS.white} />
              <Text style={styles.logoutText}>退出</Text>
            </View>
          </TouchableOpacity>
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
              <Text style={styles.setupTitle}>给星愿池添个礼物吧</Text>
              <Text style={styles.setupDesc}>
                一起选个小心愿，比如周末去公园。
              </Text>
            </View>
            <Ionicons name={APP_ICONS.forward} size={18} color="#835E30" />
          </TouchableOpacity>
        )}

        {/* 孩子列表 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>我的宝贝</Text>
            {children.length > 0 && (
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => router.push('/(parent)/child/add')}
                accessibilityRole="button"
                accessibilityLabel="添加小朋友"
              >
                <Ionicons name={APP_ICONS.add} size={20} color={COLORS.primary} />
                <Text style={styles.addButtonText}>添加小朋友</Text>
              </TouchableOpacity>
            )}
          </View>

          {children.length === 0 ? (
            <View style={styles.emptyCard}>
              <Sticker id={15} size={116} />
              <Text style={styles.emptyTitle}>和孩子一起摘星星</Text>
              <Text style={styles.emptyDesc}>先取个名字，挑一张喜欢的头像吧。</Text>
              <TouchableOpacity
                style={styles.emptyAddBtn}
                accessibilityRole="button"
                onPress={() => router.push('/(parent)/child/add')}
              >
                <Text style={styles.emptyAddBtnText}>添加小朋友</Text>
              </TouchableOpacity>
            </View>
          ) : (
            children.map((child) => (
              <View key={child.id} style={styles.childCard}>
                <View style={styles.childLeft}>
                  <TouchableOpacity
                    onPress={() => router.push({ pathname: '/(parent)/child/[id]', params: { id: child.id, editAvatar: '1' } })}
                    style={[styles.avatarWrap, { backgroundColor: hexToRgba(child.avatar_color, 0.2) }]}
                    accessibilityRole="button"
                    accessibilityLabel={`给${child.name}换头像`}
                  >
                    <Avatar childId={child.id} parentId={child.parent_id} name={child.name} color={child.avatar_color} size={60} />
                    <View style={styles.editBadge}>
                      <Ionicons name={APP_ICONS.edit} size={14} color={COLORS.white} />
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.manage}
                    onPress={() => router.push(`/(parent)/child/${child.id}`)}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={`管理 ${child.name} 的任务和礼物`}
                  >
                    <View style={styles.childText}>
                      <View style={styles.nameRow}>
                        <Text style={styles.childName} numberOfLines={1}>{child.name}</Text>
                        <View style={styles.arrowWrap}>
                          <Text style={styles.manageText}>管理</Text>
                          <Ionicons name={APP_ICONS.forward} size={16} color={COLORS.primary} />
                        </View>
                      </View>
                      <View style={styles.pointsRow}>
                        <View style={styles.pointsChip}>
                          <Sticker id="star" size={20} />
                          <Text style={styles.pointsChipText}>可用 {child.current_points}</Text>
                        </View>
                        <Text style={styles.childTotalPoints}>累计 {child.total_points} 颗</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                </View>

                {/* 下半区：醒目的大按钮 = 把设备交给孩子玩 */}
                <TouchableOpacity
                  onPress={() => handleSwitchToChild(child)}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={`把设备交给 ${child.name}，进入儿童模式`}
                >
                  <LinearGradient
                    colors={['#168476', '#09695F']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.playBtn}
                  >
                    <Sticker id="star" size={26} />
                    <Text style={[styles.playBtnText, { flexShrink: 1 }]} numberOfLines={1}>交给 {child.name}</Text>
                    <Text style={styles.playBtnText} numberOfLines={1}>去摘星星</Text>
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
  container: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingBottom: SPACING.xxl },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16,
    paddingVertical: 22, borderBottomLeftRadius: RADIUS.xl, borderBottomRightRadius: RADIUS.xl,
    backgroundColor: COLORS.primaryDark,
  },
  account: { flex: 1, gap: 4 },
  greeting: { fontSize: 23, fontWeight: '800', color: COLORS.white },
  subtitle: { fontSize: FONTS.tiny, color: '#C9F2E9' },
  logoutChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10,
    minHeight: 44, borderRadius: RADIUS.full, backgroundColor: 'rgba(255,255,255,0.12)',
  },
  logoutText: { color: COLORS.white, fontSize: FONTS.tiny, fontWeight: '600' },

  // 新手引导横幅
  setupBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginHorizontal: SPACING.md,
    marginTop: SPACING.md,
    padding: SPACING.md,
    backgroundColor: '#FFEDD1',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: '#FFB34766',
  },
  setupTitle: { fontSize: FONTS.body, fontWeight: '800', color: COLORS.textPrimary },
  setupDesc: { fontSize: FONTS.tiny, color: COLORS.textSecondary, marginTop: 2, lineHeight: 18 },

  // 孩子列表
  section: { padding: 16 },
  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 10, flexWrap: 'wrap',
  },
  sectionTitle: { fontSize: 22, fontWeight: '800', color: '#163F46' },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingHorizontal: 4 },
  addButtonText: { color: COLORS.primary, fontSize: FONTS.small, fontWeight: '700' },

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

  childCard: {
    backgroundColor: COLORS.white, borderRadius: RADIUS.xl, marginBottom: SPACING.md,
    padding: 16, borderWidth: 1, borderBottomWidth: 3, borderColor: '#EEE4D1',
  },
  childLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  avatarWrap: { padding: 4, borderRadius: RADIUS.full },
  editBadge: {
    position: 'absolute', bottom: -1, right: -1,
    padding: 5, borderRadius: RADIUS.full, backgroundColor: COLORS.primary,
    borderWidth: 2, borderColor: COLORS.white,
  },
  manage: { flex: 1 },
  childText: { gap: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  childName: { flexShrink: 1, fontSize: FONTS.large, fontWeight: '800', color: '#163F46' },
  arrowWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  manageText: { color: COLORS.primary, fontWeight: '700', fontSize: FONTS.tiny },
  pointsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  pointsChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#FFF2CC',
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: RADIUS.full,
  },
  pointsChipText: { fontSize: FONTS.tiny, color: '#89430A', fontWeight: '700' },
  childTotalPoints: { fontSize: FONTS.tiny, color: COLORS.textSecondary },
  playBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    padding: 12, borderRadius: RADIUS.md,
  },
  playBtnText: { flexShrink: 0, color: COLORS.white, fontSize: FONTS.regular, fontWeight: '800' },
});
