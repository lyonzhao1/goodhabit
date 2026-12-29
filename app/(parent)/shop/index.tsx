import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../src/store/authStore';
import {
  getRewards,
  addReward,
  updateReward,
  deleteReward,
} from '../../../src/services/rewardService';
import { Button } from '../../../src/components/common/Button';
import VisualIcon from '../../../src/components/common/VisualIcon';
import IconPicker from '../../../src/components/common/IconPicker';
import { DEFAULT_REWARDS } from '../../../src/constants/defaults';
import {
  APP_ICONS,
  POINTS_MARK,
  REWARD_ICON_CHOICES,
  resolveRewardVisual,
  suggestRewardIcon,
} from '../../../src/constants/icons';
import { notify, notifyError, confirmAction } from '../../../src/utils/dialog';
import { COLORS, FONTS, SPACING, RADIUS } from '../../../src/constants/theme';
import { Database } from '../../../src/services/supabase';

type Reward = Database['rewards'];

export default function ShopManageScreen() {
  const { user } = useAuthStore();
  const [rewards, setRewards] = useState<Reward[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCost, setNewCost] = useState('100');
  const [newStock, setNewStock] = useState('-1');
  const [newIcon, setNewIcon] = useState('');
  const [addLoading, setAddLoading] = useState(false);
  const [addingDefaults, setAddingDefaults] = useState(false);
  const [loading, setLoading] = useState(true);

  // 编辑礼物弹窗
  const [editModal, setEditModal] = useState(false);
  const [editId, setEditId] = useState('');
  const [editName, setEditName] = useState('');
  const [editCost, setEditCost] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editIcon, setEditIcon] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  async function loadAll() {
    if (!user) return;
    try {
      const r = await getRewards(user.id);
      setRewards(r);
    } catch (e: any) {
      console.error('[ShopManage] loadAll error:', e);
      notifyError(e.message ?? '请检查网络后重试', '加载失败');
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
      notify('提示', '请输入礼物名称');
      return;
    }
    if (isNaN(cost) || cost < 1) {
      notify('提示', '请输入有效积分');
      return;
    }
    setAddLoading(true);
    try {
      const reward = await addReward(
        user.id,
        newName.trim(),
        cost,
        isNaN(stock) ? -1 : stock,
        newIcon || null
      );
      setRewards((prev) => [reward, ...prev]);
      setShowAddModal(false);
      setNewName('');
      setNewCost('100');
      setNewStock('-1');
      setNewIcon('');
    } catch (e: any) {
      notifyError(e.message, '添加失败');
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
    setEditIcon(reward.icon ?? '');
    setEditModal(true);
  }

  // 保存编辑
  async function handleEditReward() {
    const cost = parseInt(editCost, 10);
    const stock = parseInt(editStock, 10);
    if (!editName.trim()) {
      notify('提示', '请输入礼物名称');
      return;
    }
    if (isNaN(cost) || cost < 1) {
      notify('提示', '请输入有效积分');
      return;
    }
    setEditLoading(true);
    try {
      const patch = {
        name: editName.trim(),
        points_cost: cost,
        stock: isNaN(stock) ? -1 : stock,
        icon: editIcon || null,
      };
      await updateReward(editId, patch);
      setRewards((prev) => prev.map((r) => (r.id === editId ? { ...r, ...patch } : r)));
      setEditModal(false);
    } catch (e: any) {
      notifyError(e.message, '保存失败');
    } finally {
      setEditLoading(false);
    }
  }

  async function handleAddDefaults() {
    if (!user) return;
    confirmAction({
      title: '添加默认礼物',
      message: `将添加 ${DEFAULT_REWARDS.length} 个适合8岁以下小朋友的礼物，确定吗？`,
      confirmText: '添加',
      onConfirm: async () => {
        setAddingDefaults(true);
        try {
          const existingNames = new Set(rewards.map((r) => r.name));
          const toAdd = DEFAULT_REWARDS.filter((r) => !existingNames.has(r.name));
          if (toAdd.length === 0) {
            notify('提示', '默认礼物已经全部添加过了');
            return;
          }
          for (const r of toAdd) {
            await addReward(user.id, r.name, r.pointsCost, -1, r.icon);
          }
          await loadAll();
          notify('添加成功', `已添加 ${toAdd.length} 个默认礼物`);
        } catch (e: any) {
          notifyError(e.message, '添加失败');
        } finally {
          setAddingDefaults(false);
        }
      },
    });
  }

  async function handleDeleteReward(id: string) {
    confirmAction({
      title: '删除礼物',
      message: '确定删除这个礼物吗？',
      confirmText: '删除',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteReward(id);
          setRewards((prev) => prev.filter((r) => r.id !== id));
        } catch (e: any) {
          notifyError(e.message, '删除失败');
        }
      },
    });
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
        <Text style={styles.pageTitle}>礼物商店</Text>

        {/* 礼物列表 */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>礼物列表</Text>
            <View style={styles.headerBtns}>
              <TouchableOpacity style={styles.defaultsBtn} onPress={handleAddDefaults} disabled={addingDefaults}>
                <Text style={styles.defaultsBtnText}>
                  {addingDefaults ? '添加中...' : '一键添加'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.addBtnWrap} onPress={() => setShowAddModal(true)}>
                <Ionicons name={APP_ICONS.add} size={15} color={COLORS.white} />
                <Text style={styles.addBtn}>自定义</Text>
              </TouchableOpacity>
            </View>
          </View>

          {rewards.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name={APP_ICONS.tabShop} size={30} color={COLORS.primary} />
              </View>
              <Text style={styles.emptyTitle}>还没有礼物</Text>
              <Text style={styles.emptyDesc}>点击下方按钮快速添加适合小朋友的礼物</Text>
              <TouchableOpacity style={styles.emptyAddBtn} onPress={handleAddDefaults} disabled={addingDefaults}>
                <Text style={styles.emptyAddBtnText}>
                  {addingDefaults ? '添加中...' : '一键添加推荐礼物'}
                </Text>
              </TouchableOpacity>
              {/* 默认礼物预览 */}
              <View style={styles.defaultsPreview}>
                <Text style={styles.defaultsPreviewTitle}>推荐礼物：</Text>
                {DEFAULT_REWARDS.map((r, i) => (
                  <View key={i} style={styles.defaultRewardChip}>
                    <VisualIcon spec={resolveRewardVisual(r.name, r.icon)} size={18} />
                    <Text style={styles.defaultRewardName}>{r.name}</Text>
                    <Text style={styles.defaultRewardPts}>
                      {POINTS_MARK}{r.pointsCost}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            rewards.map((reward) => (
              <View key={reward.id} style={[styles.rewardCard, !reward.is_active && styles.rewardCardInactive]}>
                <View style={styles.rewardLeft}>
                  <View style={[styles.rewardIconWrap, !reward.is_active && styles.rewardIconInactive]}>
                    <VisualIcon
                      spec={resolveRewardVisual(reward.name, reward.icon)}
                      size={24}
                      color={COLORS.primary}
                    />
                  </View>
                  <View style={styles.rewardInfo}>
                    <Text style={[styles.rewardName, !reward.is_active && styles.rewardNameInactive]}>
                      {reward.name}
                    </Text>
                    <Text style={styles.rewardCost}>
                      {POINTS_MARK} {reward.points_cost}
                    </Text>
                    <View style={styles.rewardMetaRow}>
                      <Text style={styles.rewardStock}>
                        {reward.is_active ? (reward.stock === -1 ? '无限库存' : `库存 ${reward.stock}`) : '已暂停'}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.rewardActions}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => openEditReward(reward)}
                    accessibilityRole="button"
                    accessibilityLabel={`编辑礼物 ${reward.name}`}
                  >
                    <Ionicons name={APP_ICONS.edit} size={18} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.actionBtn, reward.is_active ? styles.actionBtnOn : styles.actionBtnOff]}
                    onPress={async () => {
                      try {
                        await updateReward(reward.id, { is_active: !reward.is_active });
                        await loadAll();
                      } catch (e: any) {
                        notifyError(e.message, '操作失败');
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={reward.is_active ? `暂停礼物 ${reward.name}` : `启用礼物 ${reward.name}`}
                  >
                    <Ionicons
                      name={reward.is_active ? APP_ICONS.enable : APP_ICONS.disable}
                      size={20}
                      color={reward.is_active ? COLORS.success : COLORS.textMuted}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => handleDeleteReward(reward.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`删除礼物 ${reward.name}`}
                  >
                    <Ionicons name={APP_ICONS.remove} size={18} color={COLORS.danger} />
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
            <IconPicker
              choices={REWARD_ICON_CHOICES}
              value={newIcon}
              onChange={setNewIcon}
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
            <Text style={styles.modalTitle}>编辑礼物</Text>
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
            <IconPicker
              choices={REWARD_ICON_CHOICES}
              value={editIcon}
              onChange={setEditIcon}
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
  },
  addBtn: { color: COLORS.white, fontSize: FONTS.small, fontWeight: '700' },

  // 空状态
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl, backgroundColor: COLORS.white, borderRadius: RADIUS.xl },
  emptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.primary + '14',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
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
  rewardInfo: { flex: 1 },
  rewardName: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  rewardNameInactive: { color: COLORS.textMuted },
  rewardCost: { fontSize: FONTS.small, color: COLORS.accent, fontWeight: '700', marginTop: 1 },
  rewardMetaRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.xs, marginTop: 2 },
  rewardStock: { fontSize: FONTS.tiny, color: COLORS.textMuted },
  rewardActions: { alignItems: 'center', gap: SPACING.xs },
  // 图标按钮统一 36x36 触控区，避免只包住 emoji 字形导致的误触
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnOn: { backgroundColor: '#E8F5E9' },
  actionBtnOff: { backgroundColor: COLORS.disabled },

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
