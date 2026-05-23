import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Modal,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../../src/store/authStore';
import {
  getRewards,
  addReward,
  updateReward,
  deleteReward,
  getPendingRedemptions,
  confirmRedemption,
  cancelRedemption,
} from '../../../src/services/rewardService';
import { getChildren } from '../../../src/services/childService';
import { Button } from '../../../src/components/common/Button';
import { Avatar } from '../../../src/components/common/Avatar';
import { DEFAULT_REWARDS } from '../../../src/constants/defaults';
import { COLORS, FONTS, SPACING, RADIUS } from '../../../src/constants/theme';
import { Database } from '../../../src/services/supabase';

type Reward = Database['rewards'];

export default function ShopManageScreen() {
  const { user } = useAuthStore();
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [pendingList, setPendingList] = useState<any[]>([]);
  const [children, setChildren] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCost, setNewCost] = useState('100');
  const [newStock, setNewStock] = useState('-1');
  const [addLoading, setAddLoading] = useState(false);
  const [addingDefaults, setAddingDefaults] = useState(false);
  const [loading, setLoading] = useState(true);

  // 编辑礼物弹窗
  const [editModal, setEditModal] = useState(false);
  const [editId, setEditId] = useState('');
  const [editName, setEditName] = useState('');
  const [editCost, setEditCost] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  async function loadAll() {
    if (!user) return;
    try {
      const [r, pending, kids] = await Promise.all([
        getRewards(user.id),
        getPendingRedemptions(user.id),
        getChildren(user.id),
      ]);
      setRewards(r);
      setPendingList(pending);
      setChildren(kids);
    } catch (e: any) {
      console.error('[ShopManage] loadAll error:', e);
      Alert.alert('加载失败', e.message ?? '请检查网络后重试');
    }
  }

  useEffect(() => {
    (async () => {
      setLoading(true);
      await loadAll();
      setLoading(false);
    })();
  }, [user]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  }

  async function handleAddReward() {
    if (!user) return;
    const cost = parseInt(newCost, 10);
    const stock = parseInt(newStock, 10);
    if (!newName.trim()) {
      Alert.alert('提示', '请输入礼物名称');
      return;
    }
    if (isNaN(cost) || cost < 1) {
      Alert.alert('提示', '请输入有效积分');
      return;
    }
    setAddLoading(true);
    try {
      const reward = await addReward(user.id, newName.trim(), cost, isNaN(stock) ? -1 : stock);
      setRewards((prev) => [reward, ...prev]);
      setShowAddModal(false);
      setNewName('');
      setNewCost('100');
      setNewStock('-1');
    } catch (e: any) {
      Alert.alert('添加失败', e.message);
    } finally {
      setAddLoading(false);
    }
  }

  // 打开编辑弹窗
  function openEditReward(reward: Reward) {
    setEditId(reward.id);
    setEditName(reward.name);
    setEditCost(String(reward.points_cost));
    setEditStock(String(reward.stock));
    setEditModal(true);
  }

  // 保存编辑
  async function handleEditReward() {
    const cost = parseInt(editCost, 10);
    const stock = parseInt(editStock, 10);
    if (!editName.trim()) {
      Alert.alert('提示', '请输入礼物名称');
      return;
    }
    if (isNaN(cost) || cost < 1) {
      Alert.alert('提示', '请输入有效积分');
      return;
    }
    setEditLoading(true);
    try {
      await updateReward(editId, {
        name: editName.trim(),
        points_cost: cost,
        stock: isNaN(stock) ? -1 : stock,
      });
      setRewards((prev) =>
        prev.map((r) =>
          r.id === editId
            ? { ...r, name: editName.trim(), points_cost: cost, stock: isNaN(stock) ? -1 : stock }
            : r
        )
      );
      setEditModal(false);
    } catch (e: any) {
      Alert.alert('保存失败', e.message);
    } finally {
      setEditLoading(false);
    }
  }

  async function handleAddDefaults() {
    if (!user) return;
    Alert.alert(
      '添加默认礼物',
      `将添加 ${DEFAULT_REWARDS.length} 个适合8岁以下小朋友的礼物，确定吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '添加',
          onPress: async () => {
            setAddingDefaults(true);
            try {
              const existingNames = new Set(rewards.map((r) => r.name));
              const toAdd = DEFAULT_REWARDS.filter((r) => !existingNames.has(r.name));
              if (toAdd.length === 0) {
                Alert.alert('提示', '默认礼物已经全部添加过了');
                return;
              }
              for (const r of toAdd) {
                await addReward(user.id, r.name, r.pointsCost);
              }
              await loadAll();
              Alert.alert('添加成功', `已添加 ${toAdd.length} 个默认礼物`);
            } catch (e: any) {
              Alert.alert('添加失败', e.message);
            } finally {
              setAddingDefaults(false);
            }
          },
        },
      ]
    );
  }

  async function handleDeleteReward(id: string) {
    Alert.alert('删除礼物', '确定删除这个礼物吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteReward(id);
            setRewards((prev) => prev.filter((r) => r.id !== id));
          } catch (e: any) {
            Alert.alert('删除失败', e.message);
          }
        },
      },
    ]);
  }

  async function handleConfirm(redemptionId: string, childId: string, pointsSpent: number) {
    const child = children.find((c) => c.id === childId);
    if (child && child.current_points < pointsSpent) {
      Alert.alert('积分不足', `${child.name} 当前积分不足，无法兑换`);
      return;
    }
    try {
      await confirmRedemption(redemptionId);
      await loadAll();
      Alert.alert('已确认', '礼物已兑换成功！');
    } catch (e: any) {
      Alert.alert('确认失败', e.message);
    }
  }

  async function handleCancel(redemptionId: string) {
    if (!user) return;
    try {
      await cancelRedemption(redemptionId, user.id);
      await loadAll();
    } catch (e: any) {
      Alert.alert('取消失败', e.message);
    }
  }

  // 加载中状态
  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingText}>加载中...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <Text style={styles.pageTitle}>🎁 礼物商店</Text>

        {/* 待确认兑换 */}
        {pendingList.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>⏳ 待确认兑换 ({pendingList.length})</Text>
            {pendingList.map((item) => {
              const child = children.find((c) => c.id === item.child_id);
              return (
                <View key={item.id} style={styles.pendingCard}>
                  <View style={styles.pendingHeader}>
                    <Avatar name={item.child_name} color={child?.avatar_color ?? '#ccc'} size={36} />
                    <View style={styles.pendingInfo}>
                      <Text style={styles.pendingChildName}>{item.child_name}</Text>
                      <Text style={styles.pendingReward}>想换：{item.reward_name}</Text>
                    </View>
                  </View>
                  <View style={styles.pendingBottom}>
                    <Text style={styles.pendingCost}>⭐ {item.points_spent}</Text>
                    <View style={styles.pendingBtns}>
                      <TouchableOpacity
                        style={[styles.pendingBtn, styles.pendingBtnOk]}
                        onPress={() => handleConfirm(item.id, item.child_id, item.points_spent)}
                      >
                        <Text style={styles.pendingBtnTextOk}>✅ 同意</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.pendingBtn, styles.pendingBtnNo]}
                        onPress={() => handleCancel(item.id)}
                      >
                        <Text style={styles.pendingBtnTextNo}>拒绝</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* 礼物列表 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>礼物列表</Text>
            <View style={styles.headerBtns}>
              <TouchableOpacity style={styles.defaultsBtn} onPress={handleAddDefaults} disabled={addingDefaults}>
                <Text style={styles.defaultsBtnText}>
                  {addingDefaults ? '添加中...' : '🎯 一键添加'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.addBtnWrap} onPress={() => setShowAddModal(true)}>
                <Text style={styles.addBtn}>+ 自定义</Text>
              </TouchableOpacity>
            </View>
          </View>

          {rewards.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyEmoji}>🎁</Text>
              <Text style={styles.emptyTitle}>还没有礼物</Text>
              <Text style={styles.emptyDesc}>点击下方按钮快速添加适合小朋友的礼物</Text>
              <TouchableOpacity style={styles.emptyAddBtn} onPress={handleAddDefaults} disabled={addingDefaults}>
                <Text style={styles.emptyAddBtnText}>
                  {addingDefaults ? '添加中...' : '🎯 一键添加推荐礼物'}
                </Text>
              </TouchableOpacity>
              {/* 默认礼物预览 */}
              <View style={styles.defaultsPreview}>
                <Text style={styles.defaultsPreviewTitle}>推荐礼物：</Text>
                {DEFAULT_REWARDS.map((r, i) => (
                  <View key={i} style={styles.defaultRewardChip}>
                    <Text style={styles.defaultRewardEmoji}>{r.icon}</Text>
                    <Text style={styles.defaultRewardName}>{r.name}</Text>
                    <Text style={styles.defaultRewardPts}>⭐{r.pointsCost}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            rewards.map((reward) => (
              <View key={reward.id} style={[styles.rewardCard, !reward.is_active && styles.rewardCardInactive]}>
                <View style={styles.rewardLeft}>
                  <View style={[styles.rewardIconWrap, !reward.is_active && styles.rewardIconInactive]}>
                    <Text style={styles.rewardEmoji}>🎁</Text>
                  </View>
                  <View style={styles.rewardInfo}>
                    <Text style={[styles.rewardName, !reward.is_active && styles.rewardNameInactive]}>
                      {reward.name}
                    </Text>
                    <Text style={styles.rewardCost}>⭐ {reward.points_cost}</Text>
                    <Text style={styles.rewardStock}>
                      {reward.is_active ? (reward.stock === -1 ? '无限库存' : `库存 ${reward.stock}`) : '已暂停'}
                    </Text>
                  </View>
                </View>
                <View style={styles.rewardActions}>
                  <TouchableOpacity style={styles.editRewardBtn} onPress={() => openEditReward(reward)}>
                    <Text style={styles.editRewardBtnText}>✏️</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, reward.is_active ? styles.actionBtnOn : styles.actionBtnOff]}
                    onPress={async () => {
                      try {
                        await updateReward(reward.id, { is_active: !reward.is_active });
                        await loadAll();
                      } catch (e: any) {
                        Alert.alert('操作失败', e.message);
                      }
                    }}
                  >
                    <Text style={styles.actionBtnText}>
                      {reward.is_active ? '✅' : '⏸'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDeleteReward(reward.id)}>
                    <Text style={styles.deleteBtn}>🗑</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* 添加礼物弹窗 */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>添加新礼物</Text>
            <Text style={styles.modalLabel}>礼物名称</Text>
            <TextInput
              style={styles.modalInput}
              value={newName}
              onChangeText={setNewName}
              placeholder="如：看30分钟动画片"
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.modalLabel}>所需星星数</Text>
            <TextInput
              style={styles.modalInput}
              value={newCost}
              onChangeText={setNewCost}
              placeholder="所需积分"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
            />
            <Text style={styles.modalLabel}>库存（-1 = 无限）</Text>
            <TextInput
              style={styles.modalInput}
              value={newStock}
              onChangeText={setNewStock}
              placeholder="-1 表示无限"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numbers-and-punctuation"
            />
            <View style={styles.modalBtns}>
              <Button title="取消" onPress={() => setShowAddModal(false)} variant="ghost" style={{ flex: 1 }} />
              <Button title="添加" onPress={handleAddReward} loading={addLoading} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* 编辑礼物弹窗 */}
      <Modal visible={editModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>✏️ 编辑礼物</Text>
            <Text style={styles.modalLabel}>礼物名称</Text>
            <TextInput
              style={styles.modalInput}
              value={editName}
              onChangeText={setEditName}
              placeholder="礼物名称"
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.modalLabel}>所需星星数</Text>
            <TextInput
              style={styles.modalInput}
              value={editCost}
              onChangeText={setEditCost}
              placeholder="所需积分"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
            />
            <Text style={styles.modalLabel}>库存（-1 = 无限）</Text>
            <TextInput
              style={styles.modalInput}
              value={editStock}
              onChangeText={setEditStock}
              placeholder="-1 表示无限"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numbers-and-punctuation"
            />
            <View style={styles.modalBtns}>
              <Button title="取消" onPress={() => setEditModal(false)} variant="ghost" style={{ flex: 1 }} />
              <Button title="保存" onPress={handleEditReward} loading={editLoading} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  pageTitle: { fontSize: FONTS.title, fontWeight: '800', color: COLORS.textPrimary, marginBottom: SPACING.md },

  // 加载中
  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: SPACING.sm },

  section: { marginBottom: SPACING.lg },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  sectionTitle: { fontSize: FONTS.large, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.xs },
  headerBtns: { flexDirection: 'row', gap: SPACING.sm, alignItems: 'center' },
  defaultsBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
  },
  defaultsBtnText: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.textPrimary },
  addBtnWrap: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
  },
  addBtn: { color: COLORS.white, fontSize: FONTS.small, fontWeight: '700' },

  // 待确认
  pendingCard: {
    backgroundColor: COLORS.accentLight,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 2,
    borderColor: COLORS.accent,
  },
  pendingHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm },
  pendingInfo: { flex: 1 },
  pendingChildName: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },
  pendingReward: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 1 },
  pendingBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pendingCost: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.accent },
  pendingBtns: { flexDirection: 'row', gap: SPACING.sm },
  pendingBtn: { paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.md },
  pendingBtnOk: { backgroundColor: COLORS.success },
  pendingBtnNo: { backgroundColor: COLORS.danger },
  pendingBtnTextOk: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.white },
  pendingBtnTextNo: { fontSize: FONTS.small, fontWeight: '600', color: COLORS.white },

  // 空状态
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl, backgroundColor: COLORS.white, borderRadius: RADIUS.xl },
  emptyEmoji: { fontSize: 60, marginBottom: SPACING.sm },
  emptyTitle: { fontSize: FONTS.large, fontWeight: '700', color: COLORS.textPrimary },
  emptyDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 4, textAlign: 'center', paddingHorizontal: SPACING.lg },
  emptyAddBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    marginTop: SPACING.md,
  },
  emptyAddBtnText: { fontSize: FONTS.regular, fontWeight: '800', color: COLORS.textPrimary },
  defaultsPreview: { marginTop: SPACING.lg, width: '100%', paddingHorizontal: SPACING.md },
  defaultsPreviewTitle: { fontSize: FONTS.small, fontWeight: '600', color: COLORS.textMuted, marginBottom: SPACING.sm },
  defaultRewardChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    marginBottom: SPACING.xs,
    gap: 6,
  },
  defaultRewardEmoji: { fontSize: 18 },
  defaultRewardName: { fontSize: FONTS.tiny, fontWeight: '600', color: COLORS.textPrimary, flex: 1 },
  defaultRewardPts: { fontSize: 12, color: COLORS.accent, fontWeight: '700' },

  // 礼物卡片
  rewardCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  rewardCardInactive: { opacity: 0.6 },
  rewardLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: SPACING.sm },
  rewardIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rewardIconInactive: { backgroundColor: COLORS.disabled },
  rewardEmoji: { fontSize: 24 },
  rewardInfo: { flex: 1 },
  rewardName: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  rewardNameInactive: { color: COLORS.textMuted },
  rewardCost: { fontSize: FONTS.small, color: COLORS.accent, fontWeight: '700', marginTop: 1 },
  rewardStock: { fontSize: FONTS.tiny, color: COLORS.textMuted, marginTop: 1 },
  rewardActions: { alignItems: 'flex-end', gap: SPACING.sm },
  editRewardBtn: { padding: 2 },
  editRewardBtnText: { fontSize: 16 },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnOn: { backgroundColor: '#E8F5E9' },
  actionBtnOff: { backgroundColor: COLORS.disabled },
  actionBtnText: { fontSize: 18 },
  deleteBtn: { fontSize: 20, padding: 4 },

  // 弹窗
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xxl,
    borderTopRightRadius: RADIUS.xxl,
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  modalTitle: { fontSize: FONTS.title, fontWeight: '800', color: COLORS.textPrimary, marginBottom: SPACING.md },
  modalLabel: { fontSize: FONTS.small, fontWeight: '600', color: COLORS.textSecondary, marginBottom: SPACING.xs },
  modalInput: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    fontSize: FONTS.regular,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.background,
    marginBottom: SPACING.md,
  },
  modalBtns: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
});
