import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  RefreshControl,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from '../../../src/store/authStore';
import { useChildStore } from '../../../src/store/childStore';
import { getChild, deleteChild, updateChild as saveChild } from '../../../src/services/childService';
import {
  getRedemptionHistory,
  markFulfilled,
  undoRedemption,
} from '../../../src/services/rewardService';
import { fetchChildDashboard } from '../../../src/services/dashboardService';
import {
  getTasks,
  getTodayCompletions,
  addTask,
  updateTask,
  deleteTask,
  getCompletionHistory,
} from '../../../src/services/taskService';
import { adjustPoints, getPointAdjustments } from '../../../src/services/pointService';
import { Avatar, clearLocalAvatar, saveAvatar, useAvatar } from '../../../src/components/common/Avatar';
import { AvatarPicker } from '../../../src/components/common/AvatarPicker';
import type { AvatarChoice } from '../../../src/store/avatarStore';
import { Card } from '../../../src/components/common/Card';
import { Button } from '../../../src/components/common/Button';
import VisualIcon from '../../../src/components/common/VisualIcon';
import IconPicker from '../../../src/components/common/IconPicker';
import {
  APP_ICONS,
  POINTS_MARK,
  TASK_ICON_CHOICES,
  resolveTaskVisual,
} from '../../../src/constants/icons';
import { notify, notifyError, confirmAction } from '../../../src/utils/dialog';
import { COLORS, FONTS, SPACING, RADIUS } from '../../../src/constants/theme';
import { DEFAULT_TASKS } from '../../../src/constants/defaults';
import { Database } from '../../../src/services/supabase';

type Task = Database['tasks'];
type Child = Database['children'];

type TabType = 'tasks' | 'history' | 'adjust' | 'redeem';

export default function ChildDetailScreen() {
  const { id, editAvatar } = useLocalSearchParams<{ id: string; editAvatar?: string }>();
  const { user } = useAuthStore();
  const { updateChild, removeChild } = useChildStore();

  const [child, setChild] = useState<Child | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [todayCompletedIds, setTodayCompletedIds] = useState<string[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [adjustments, setAdjustments] = useState<any[]>([]);
  const [redemptions, setRedemptions] = useState<Database['reward_redemptions'][]>([]);
  const [week, setWeek] = useState<{ days: number; stars: number; redemptions: number } | null>(null);
  const [streak, setStreak] = useState(0);
  const [activeTab, setActiveTab] = useState<TabType>('tasks');
  const [refreshing, setRefreshing] = useState(false);

  // 添加任务弹窗
  const [addTaskModal, setAddTaskModal] = useState(false);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskPoints, setNewTaskPoints] = useState('10');
  const [newTaskIcon, setNewTaskIcon] = useState('');
  const [taskLoading, setTaskLoading] = useState(false);

  // 积分调整弹窗
  const [adjustModal, setAdjustModal] = useState(false);
  const [adjustPoints_, setAdjustPoints_] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);
  const [addingDefaults, setAddingDefaults] = useState(false);

  // 头像草稿仅在保存后同步到其他页面，取消时保留原图。
  const savedAvatar = useAvatar(child?.id, child?.parent_id);
  const [draft, setDraft] = useState<AvatarChoice>();
  const [picking, setPicking] = useState(false);
  const [editModal, setEditModal] = useState(false);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  // 删除孩子二次闸：必须手输孩子名字才放行，防误触/防孩子乱点
  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);

  async function loadData() {
    if (!id) return;
    try {
      const [childData, tasksData, completedIds] = await Promise.all([
        getChild(id),
        getTasks(id),
        getTodayCompletions(id),
      ]);
      setChild(childData);
      setTasks(tasksData);
      setTodayCompletedIds(completedIds);
      updateChild(id, childData);
    } catch (e: any) {
      notifyError(e.message, '加载失败');
    }
  }

  async function loadHistory() {
    if (!id) return;
    const [hist, adjs] = await Promise.all([
      getCompletionHistory(id),
      getPointAdjustments(id),
    ]);
    setHistory(hist);
    setAdjustments(adjs);
    // 每周小结 + 连续火焰（单请求 dashboard 附带）
    try {
      const d = await fetchChildDashboard(id);
      if (d.week) setWeek(d.week);
      if (typeof d.streak === 'number') setStreak(d.streak);
    } catch {
      // 小结加载失败不影响历史列表
    }
  }

  async function loadRedemptions() {
    if (!id) return;
    try {
      setRedemptions(await getRedemptionHistory(id));
    } catch (e: any) {
      notifyError(e.message, '加载失败');
    }
  }

  // 家长勾选「已兑现」：让每个承诺有始有终
  async function handleFulfill(redemptionId: string) {
    try {
      await markFulfilled(redemptionId);
      await loadRedemptions();
      notify('已记录', '礼物兑现啦，承诺有始有终');
    } catch (e: any) {
      notifyError(e.message, '操作失败');
    }
  }

  // 误兑换撤销（10 分钟窗口内、未兑现）
  function handleUndo(redemptionId: string, name: string) {
    confirmAction({
      title: `撤销「${name}」？`,
      message: '星星会退回给孩子，库存恢复。仅限兑换后 10 分钟内。',
      confirmText: '撤销并退星',
      onConfirm: async () => {
        try {
          const r = await undoRedemption(redemptionId);
          await loadRedemptions();
          const refreshed = await getChild(id!);
          setChild(refreshed);
          updateChild(id!, refreshed);
          notify('已撤销', `退回 ${r.pointsRefunded} 颗星星`);
        } catch (e: any) {
          notifyError(e.message, '撤销失败');
        }
      },
    });
  }

  useEffect(() => {
    loadData();
  }, [id]);

  useEffect(() => {
    if (activeTab === 'history' || activeTab === 'adjust') {
      loadHistory();
    }
    if (activeTab === 'redeem') {
      loadRedemptions();
    }
  }, [activeTab]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    if (activeTab !== 'tasks') await loadHistory();
    setRefreshing(false);
  }

  async function handleAddTask() {
    if (!id) return;
    const pts = parseInt(newTaskPoints, 10);
    if (!newTaskName.trim()) { notify('提示', '请输入任务名称'); return; }
    if (isNaN(pts) || pts < 1) { notify('提示', '积分必须大于0'); return; }
    setTaskLoading(true);
    try {
      const task = await addTask(id, newTaskName.trim(), pts, newTaskIcon || null);
      setTasks((prev) => [...prev, task]);
      setAddTaskModal(false);
      setNewTaskName('');
      setNewTaskPoints('10');
      setNewTaskIcon('');
    } catch (e: any) {
      notifyError(e.message, '添加失败');
    } finally {
      setTaskLoading(false);
    }
  }

  async function handleToggleTask(task: Task) {
    try {
      await updateTask(task.id, { is_active: !task.is_active });
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, is_active: !t.is_active } : t));
    } catch (e: any) {
      notifyError(e.message, '操作失败');
    }
  }

  async function handleDeleteTask(taskId: string) {
    confirmAction({
      title: '删除任务',
      message: '确定删除这个任务吗？历史记录不会丢失。',
      confirmText: '删除',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteTask(taskId);
          setTasks((prev) => prev.filter((t) => t.id !== taskId));
        } catch (e: any) {
          notifyError(e.message, '删除失败');
        }
      },
    });
  }

  async function handleAdjust() {
    if (!id || !user) return;
    const pts = parseInt(adjustPoints_, 10);
    if (isNaN(pts) || pts === 0) { notify('提示', '请输入有效的积分数（正数加分，负数减分）'); return; }
    // 单次上限 200：防手滑输 9999 破坏积分经济，也防孩子拿到设备后乱加
    if (Math.abs(pts) > 200) { notify('提示', '一次最多调整 200 颗星星'); return; }
    if (!adjustReason.trim()) { notify('提示', '请填写调整原因'); return; }
    setAdjustLoading(true);
    try {
      await adjustPoints(id, user.id, pts, adjustReason.trim());
      const refreshed = await getChild(id);
      setChild(refreshed);
      updateChild(id, refreshed);
      setAdjustModal(false);
      setAdjustPoints_('');
      setAdjustReason('');
      notify('调整成功', `已${pts > 0 ? '添加' : '扣除'} ${Math.abs(pts)} 颗星星`);
    } catch (e: any) {
      notifyError(e.message, '调整失败');
    } finally {
      setAdjustLoading(false);
    }
  }

  function openEdit() {
    if (!child) return;
    setDraft(undefined);
    setEditName(child.name);
    setEditColor(child.avatar_color);
    setEditModal(true);
  }

  useEffect(() => {
    if (editAvatar === '1' && child?.id === id) {
      router.setParams({ editAvatar: undefined });
      openEdit();
    }
  }, [editAvatar, child?.id, id]);

  async function handleSaveEdit() {
    if (!id || !child) return;
    if (!editName.trim()) { notify('提示', '名字不能为空'); return; }
    setEditLoading(true);
    try {
      if (editName.trim() !== child.name || editColor !== child.avatar_color) {
        const changes = { name: editName.trim(), avatar_color: editColor };
        await saveChild(id, changes);
        setChild({ ...child, ...changes });
        updateChild(id, changes);
      }
      if (draft !== undefined) {
        try {
          await saveAvatar(id, draft);
        } catch {
          notify('头像未保存', '请检查网络后再试。名字和颜色已保留。');
          return;
        }
      }
      setEditModal(false);
      notify('改好啦', '名字和头像已更新，星星一个不少');
    } catch (e: any) {
      notifyError(e.message, '保存失败');
    } finally {
      setEditLoading(false);
    }
  }

  async function handleDeleteChild() {
    if (!child || deleteText.trim() !== child.name) return;
    setDeleteLoading(true);
    try {
      await deleteChild(child.id);
      removeChild(child.id);
      await clearLocalAvatar(child.id).catch(() => notify('孩子已删除', '本机头像清理失败，请检查设备存储。'));
      setDeleteModal(false);
      router.back();
    } catch (e: any) {
      notifyError(e.message, '删除失败');
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleAddDefaultTasks() {
    if (!id) return;
    const existingNames = new Set(tasks.map((t) => t.name));
    const toAdd = DEFAULT_TASKS.filter((t) => !existingNames.has(t.name));
    if (toAdd.length === 0) {
      notify('提示', '默认任务已经全部添加过了');
      return;
    }
    confirmAction({
      title: '添加推荐任务',
      message: `将添加 ${toAdd.length} 个适合小朋友的日常任务，确定吗？`,
      confirmText: '添加',
      onConfirm: async () => {
        setAddingDefaults(true);
        try {
          for (const t of toAdd) {
            await addTask(id, t.name, t.points, t.icon);
          }
          await loadData();
          notify('添加成功', `已添加 ${toAdd.length} 个默认任务`);
        } catch (e: any) {
          notifyError(e.message, '添加失败');
        } finally {
          setAddingDefaults(false);
        }
      },
    });
  }

  if (!child || child.id !== id) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={{ padding: SPACING.md, color: COLORS.textSecondary }}>加载中...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* 顶部信息 */}
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="返回"
        >
          <View style={styles.backBtnRow}>
            <Ionicons name={APP_ICONS.back} size={20} color={COLORS.primary} />
            <Text style={styles.backBtn}>返回</Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.childInfo} onPress={openEdit} accessibilityRole="button" accessibilityLabel="编辑名字和头像">
          <Avatar childId={child.id} parentId={child.parent_id} name={child.name} color={child.avatar_color} size={40} />
          <View style={{ flexShrink: 1 }}>
            <Text numberOfLines={1} style={styles.childName}>{child.name}</Text>
            <Text numberOfLines={1} style={styles.childPoints}>
              {POINTS_MARK} {child.current_points} 可用 · 累计 {child.total_points}
            </Text>
          </View>
          <Ionicons name={APP_ICONS.edit} size={15} color={COLORS.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => { setDeleteText(''); setDeleteModal(true); }}
          accessibilityRole="button"
          accessibilityLabel="删除孩子"
        >
          <Text style={styles.deleteBtn}>删除</Text>
        </TouchableOpacity>
      </View>

      {/* 编辑名字和头像 */}
      <Modal visible={editModal} transparent animationType="fade"
        onRequestClose={() => { if (!editLoading && !picking) setEditModal(false); }}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, styles.editCard]}>
            <Text style={styles.modalTitle}>名字和头像</Text>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
              <TextInput
                style={styles.modalInput}
                value={editName}
                onChangeText={setEditName}
                placeholder="名字"
                accessibilityLabel="名字"
                editable={!editLoading}
                maxLength={10}
                placeholderTextColor={COLORS.textMuted}
              />
              <AvatarPicker name={editName} color={editColor} onColor={setEditColor}
                value={draft === undefined ? savedAvatar : draft} onChange={setDraft}
                onPicking={setPicking} busy={picking || editLoading} />
            </ScrollView>
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} disabled={editLoading || picking} onPress={() => setEditModal(false)}>
                <Text style={styles.modalCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={handleSaveEdit} disabled={editLoading || picking}>
                <Text style={styles.modalConfirmText}>{editLoading ? '保存中…' : '保存'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* 删除二次闸：手输名字才放行 */}
      <Modal visible={deleteModal} transparent animationType="fade" onRequestClose={() => setDeleteModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>删除「{child.name}」？</Text>
            <Text style={styles.modalDesc}>
              会永久删除这个孩子的所有任务、星星和记录，无法恢复。
              {'\n'}请输入孩子的名字确认：
            </Text>
            <TextInput
              style={styles.modalInput}
              value={deleteText}
              onChangeText={setDeleteText}
              placeholder={child.name}
              placeholderTextColor={COLORS.textMuted}
            />
            <View style={styles.modalBtns}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setDeleteModal(false)}>
                <Text style={styles.modalCancelText}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalDanger, deleteText.trim() !== child.name && styles.modalDisabled]}
                onPress={handleDeleteChild}
                disabled={deleteText.trim() !== child.name || deleteLoading}
              >
                <Text style={styles.modalConfirmText}>{deleteLoading ? '删除中…' : '永久删除'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Tab 切换 */}
      <View style={styles.tabs}>
        {(['tasks', 'history', 'adjust', 'redeem'] as TabType[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'tasks'
                ? '任务管理'
                : tab === 'history'
                  ? '完成历史'
                  : tab === 'adjust'
                    ? '调整积分'
                    : '兑换记录'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        {/* 任务管理 Tab */}
        {activeTab === 'tasks' && (
          <View>
            {/* 一键添加推荐任务 */}
            <TouchableOpacity style={styles.defaultsBtn} onPress={handleAddDefaultTasks} disabled={addingDefaults}>
              <View style={styles.defaultsBtnIconWrap}>
                <Ionicons name={APP_ICONS.bulkAdd} size={24} color={COLORS.warning} />
              </View>
              <View style={styles.defaultsBtnContent}>
                <Text style={styles.defaultsBtnTitle}>
                  {addingDefaults ? '添加中...' : '一键添加推荐任务'}
                </Text>
                <Text style={styles.defaultsBtnDesc}>
                  {DEFAULT_TASKS.length} 个适合小朋友的日常任务
                </Text>
              </View>
            </TouchableOpacity>

            {/* 推荐任务预览 */}
            <View style={styles.defaultsPreview}>
              <Text style={styles.defaultsPreviewTitle}>推荐任务列表：</Text>
              <View style={styles.defaultsGrid}>
                {DEFAULT_TASKS.map((t, i) => (
                  <View key={i} style={styles.defaultTaskChip}>
                    <VisualIcon spec={resolveTaskVisual(t.name, t.icon)} size={16} />
                    <Text style={styles.defaultTaskName}>{t.name}</Text>
                    <Text style={styles.defaultTaskPts}>+{t.points}</Text>
                  </View>
                ))}
              </View>
            </View>

            {tasks.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name={APP_ICONS.tabTasks} size={32} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>还没有任务，点击下方按钮添加</Text>
              </Card>
            ) : (
              tasks.map((task) => (
                <Card key={task.id} style={styles.taskCard}>
                  <View style={styles.taskLeft}>
                    <TouchableOpacity
                      onPress={() => handleToggleTask(task)}
                      accessibilityRole="button"
                      accessibilityLabel={task.is_active ? '停用任务' : '启用任务'}
                    >
                      <View style={[styles.toggleBtn, task.is_active ? styles.toggleOn : styles.toggleOff]}>
                        <Text style={styles.toggleText}>{task.is_active ? '启用' : '关闭'}</Text>
                      </View>
                    </TouchableOpacity>
                    <View style={styles.taskIconWrap}>
                      <VisualIcon
                        spec={resolveTaskVisual(task.name, task.icon)}
                        size={20}
                        color={COLORS.primary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.taskName, !task.is_active && styles.taskNameDisabled]}>
                        {task.name}
                      </Text>
                      <Text style={styles.taskPoints}>
                        +{task.points} {POINTS_MARK}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => handleDeleteTask(task.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`删除任务 ${task.name}`}
                  >
                    <Ionicons name={APP_ICONS.remove} size={16} color={COLORS.danger} />
                  </TouchableOpacity>
                </Card>
              ))
            )}
            <Button
              title="添加任务"
              onPress={() => setAddTaskModal(true)}
              variant="ghost"
              style={styles.addTaskBtn}
            />
          </View>
        )}

        {/* 完成历史 Tab */}
        {activeTab === 'history' && (
          <View>
            {/* 每周小结：让家长晚饭时能具体地表扬 */}
            {week && (
              <Card style={styles.weekCard}>
                <View style={styles.weekHeader}>
                  <Ionicons name={APP_ICONS.calendar} size={16} color={COLORS.primary} />
                  <Text style={styles.weekTitle}>本周小结</Text>
                  {streak > 0 && (
                    <View style={styles.weekStreak}>
                      <MaterialCommunityIcons name="fire" size={14} color={COLORS.warning} />
                      <Text style={styles.weekStreakText}>连续 {streak} 天</Text>
                    </View>
                  )}
                </View>
                <View style={styles.weekStats}>
                  <View style={styles.weekStat}>
                    <Text style={styles.weekNum}>{week.days}/7</Text>
                    <Text style={styles.weekLabel}>打卡天数</Text>
                  </View>
                  <View style={styles.weekStat}>
                    <Text style={styles.weekNum}>{week.stars}</Text>
                    <Text style={styles.weekLabel}>获得星星</Text>
                  </View>
                  <View style={styles.weekStat}>
                    <Text style={styles.weekNum}>{week.redemptions}</Text>
                    <Text style={styles.weekLabel}>兑换次数</Text>
                  </View>
                </View>
              </Card>
            )}
            {history.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name={APP_ICONS.calendar} size={32} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>还没有完成记录</Text>
              </Card>
            ) : (
              history.map((item) => (
                <Card key={item.id} style={styles.historyCard}>
                  <Text style={styles.historyName}>{item.task_name}</Text>
                  <View style={styles.historyRight}>
                    <Text style={styles.historyPoints}>+{item.points}</Text>
                    <Text style={styles.historyDate}>{item.completed_at}</Text>
                  </View>
                </Card>
              ))
            )}
          </View>
        )}

        {/* 兑换记录 Tab：家长端的「接收端」，承诺有始有终 */}
        {activeTab === 'redeem' && (
          <View>
            {redemptions.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name={APP_ICONS.tabShop} size={32} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>还没有兑换记录</Text>
              </Card>
            ) : (
              redemptions.map((r) => {
                const canUndo =
                  r.status === 'confirmed' &&
                  !r.fulfilled_at &&
                  Date.now() - new Date(r.redeemed_at).getTime() < 10 * 60 * 1000;
                return (
                  <Card key={r.id} style={styles.historyCard}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyName}>{r.reward_name}</Text>
                      <Text style={styles.historyDate}>
                        {r.redeemed_at.slice(0, 16).replace('T', ' ')}
                        {r.status === 'cancelled'
                          ? ' · 已撤销'
                          : r.fulfilled_at
                            ? ' · 已兑现'
                            : ' · 待兑现'}
                      </Text>
                    </View>
                    <View style={styles.redeemRight}>
                      <Text style={styles.historyPoints}>-{r.points_spent}</Text>
                      {r.status === 'confirmed' && !r.fulfilled_at && (
                        <View style={styles.redeemBtns}>
                          {canUndo && (
                            <TouchableOpacity
                              style={styles.undoBtn}
                              onPress={() => handleUndo(r.id, r.reward_name)}
                            >
                              <Text style={styles.undoBtnText}>撤销</Text>
                            </TouchableOpacity>
                          )}
                          <TouchableOpacity
                            style={styles.fulfillBtn}
                            onPress={() => handleFulfill(r.id)}
                          >
                            <Text style={styles.fulfillBtnText}>已兑现</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  </Card>
                );
              })
            )}
          </View>
        )}

        {/* 调整积分 Tab */}
        {activeTab === 'adjust' && (
          <View>
            <Button
              title="手动调整星星"
              onPress={() => setAdjustModal(true)}
              style={styles.adjustBtn}
            />
            {adjustments.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name={APP_ICONS.edit} size={30} color={COLORS.textMuted} />
                <Text style={styles.emptyText}>还没有手动调整记录</Text>
              </Card>
            ) : (
              adjustments.map((item) => (
                <Card key={item.id} style={styles.historyCard}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyName}>{item.reason}</Text>
                    <Text style={styles.historyDate}>{item.created_at.slice(0, 10)}</Text>
                  </View>
                  <Text style={[styles.historyPoints, item.points < 0 && { color: COLORS.danger }]}>
                    {item.points > 0 ? '+' : ''}{item.points}
                  </Text>
                </Card>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* 添加任务弹窗 */}
      <Modal visible={addTaskModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>添加任务</Text>
            <TextInput
              style={styles.modalInput}
              value={newTaskName}
              onChangeText={setNewTaskName}
              placeholder="任务名称（如：刷牙）"
              placeholderTextColor={COLORS.textMuted}
            />
            <TextInput
              style={styles.modalInput}
              value={newTaskPoints}
              onChangeText={setNewTaskPoints}
              placeholder="积分"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
            />
            <IconPicker
              choices={TASK_ICON_CHOICES}
              value={newTaskIcon}
              onChange={setNewTaskIcon}
            />
            <View style={styles.modalBtns}>
              <Button title="取消" onPress={() => setAddTaskModal(false)} variant="ghost" style={{ flex: 1 }} />
              <Button title="添加" onPress={handleAddTask} loading={taskLoading} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>

      {/* 调整积分弹窗 */}
      <Modal visible={adjustModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>手动调整积分</Text>
            <Text style={styles.modalHint}>正数加分（如：10），负数减分（如：-5）</Text>
            <TextInput
              style={styles.modalInput}
              value={adjustPoints_}
              onChangeText={setAdjustPoints_}
              placeholder="积分数量（如：10 或 -5）"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numbers-and-punctuation"
            />
            <TextInput
              style={[styles.modalInput, { height: 80 }]}
              value={adjustReason}
              onChangeText={setAdjustReason}
              placeholder="调整原因（必填）"
              placeholderTextColor={COLORS.textMuted}
              multiline
            />
            <View style={styles.modalBtns}>
              <Button title="取消" onPress={() => setAdjustModal(false)} variant="ghost" style={{ flex: 1 }} />
              <Button title="确认" onPress={handleAdjust} loading={adjustLoading} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: SPACING.md, backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backBtnRow: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 4 },
  backBtn: { color: COLORS.primary, fontSize: FONTS.regular },
  childInfo: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  childName: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },
  childPoints: { fontSize: 12, color: COLORS.primaryDark },
  deleteBtn: { color: COLORS.danger, fontSize: FONTS.small },
  tabs: { flexDirection: 'row', backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  tab: { flex: 1, paddingVertical: SPACING.sm, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: COLORS.primary },
  tabText: { fontSize: FONTS.small, color: COLORS.textSecondary, fontWeight: '600' },
  tabTextActive: { color: COLORS.primary },
  content: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xl, gap: SPACING.sm },
  emptyText: { color: COLORS.textSecondary },
  taskCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.sm },
  taskLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 },
  taskIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.primary + '14',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtn: { borderRadius: RADIUS.full, paddingHorizontal: SPACING.sm, paddingVertical: 4 },
  toggleOn: { backgroundColor: COLORS.success + '33' },
  toggleOff: { backgroundColor: COLORS.disabled },
  toggleText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  taskName: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  taskNameDisabled: { color: COLORS.textMuted, textDecorationLine: 'line-through' },
  taskPoints: { fontSize: FONTS.small, color: COLORS.success },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTaskBtn: { marginTop: SPACING.sm },
  defaultsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.accentLight,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: COLORS.accent,
  },
  defaultsBtnIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  defaultsBtnContent: { flex: 1 },
  defaultsBtnTitle: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },
  defaultsBtnDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 2 },
  defaultsPreview: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  defaultsPreviewTitle: { fontSize: FONTS.small, fontWeight: '600', color: COLORS.textSecondary, marginBottom: SPACING.sm },
  defaultsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  defaultTaskChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 6,
    gap: 4,
  },
  defaultTaskName: { fontSize: FONTS.tiny, fontWeight: '600', color: COLORS.textPrimary },
  defaultTaskPts: { fontSize: 11, color: COLORS.accent, fontWeight: '700' },
  historyCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.sm },
  historyName: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  historyRight: { alignItems: 'flex-end' },
  historyPoints: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.success },
  historyDate: { fontSize: 12, color: COLORS.textMuted },
  adjustBtn: { marginBottom: SPACING.md },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: COLORS.white, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, padding: SPACING.lg, paddingBottom: SPACING.xxl },
  modalTitle: { fontSize: FONTS.title, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.md },
  modalHint: { fontSize: FONTS.small, color: COLORS.textSecondary, marginBottom: SPACING.sm },
  modalInput: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm + 2, fontSize: FONTS.regular, color: COLORS.textPrimary, marginBottom: SPACING.sm },
  modalBtns: { flexDirection: 'row', gap: SPACING.sm, marginTop: SPACING.sm },
  // 编辑/删除二次闸弹窗
  modalCard: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  modalDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, lineHeight: 22, marginBottom: SPACING.sm },
  editCard: { maxHeight: '94%', width: '100%', maxWidth: 520, alignSelf: 'center', padding: SPACING.md, paddingBottom: SPACING.lg },
  modalCancel: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  modalCancelText: { color: COLORS.textSecondary, fontSize: FONTS.body, fontWeight: '700' },
  modalConfirm: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primary,
  },
  modalConfirmText: { color: '#FFFFFF', fontSize: FONTS.body, fontWeight: '800' },
  modalDanger: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.danger,
  },
  modalDisabled: { opacity: 0.4 },
  // 兑换记录
  redeemRight: { alignItems: 'flex-end', gap: 6 },
  redeemBtns: { flexDirection: 'row', gap: 6 },
  undoBtn: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.danger,
  },
  undoBtnText: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
  fulfillBtn: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.success,
  },
  fulfillBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  // 每周小结
  weekCard: { marginBottom: SPACING.md, backgroundColor: COLORS.primary + '0D' },
  weekHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: SPACING.sm },
  weekTitle: { fontSize: FONTS.body, fontWeight: '800', color: COLORS.textPrimary, flex: 1 },
  weekStreak: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  weekStreakText: { fontSize: FONTS.tiny, color: COLORS.warning, fontWeight: '800' },
  weekStats: { flexDirection: 'row', justifyContent: 'space-around' },
  weekStat: { alignItems: 'center' },
  weekNum: { fontSize: FONTS.h3, fontWeight: '900', color: COLORS.primary },
  weekLabel: { fontSize: FONTS.tiny, color: COLORS.textSecondary, marginTop: 2 },
});
