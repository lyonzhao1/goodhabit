import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  TextInput,
  Modal,
  RefreshControl,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../../src/store/authStore';
import { useChildStore } from '../../../src/store/childStore';
import { getChild, deleteChild } from '../../../src/services/childService';
import {
  getTasks,
  getTodayCompletions,
  addTask,
  updateTask,
  deleteTask,
  getCompletionHistory,
} from '../../../src/services/taskService';
import { adjustPoints, getPointAdjustments } from '../../../src/services/pointService';
import { Avatar } from '../../../src/components/common/Avatar';
import { Card } from '../../../src/components/common/Card';
import { Button } from '../../../src/components/common/Button';
import { COLORS, FONTS, SPACING, RADIUS } from '../../../src/constants/theme';
import { DEFAULT_TASKS } from '../../../src/constants/defaults';
import { Database } from '../../../src/services/supabase';

type Task = Database['tasks'];
type Child = Database['children'];

type TabType = 'tasks' | 'history' | 'adjust';

export default function ChildDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuthStore();
  const { updateChild } = useChildStore();

  const [child, setChild] = useState<Child | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [todayCompletedIds, setTodayCompletedIds] = useState<string[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [adjustments, setAdjustments] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('tasks');
  const [refreshing, setRefreshing] = useState(false);

  // 添加任务弹窗
  const [addTaskModal, setAddTaskModal] = useState(false);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskPoints, setNewTaskPoints] = useState('10');
  const [taskLoading, setTaskLoading] = useState(false);

  // 积分调整弹窗
  const [adjustModal, setAdjustModal] = useState(false);
  const [adjustPoints_, setAdjustPoints_] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);
  const [addingDefaults, setAddingDefaults] = useState(false);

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
      Alert.alert('加载失败', e.message);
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
  }

  useEffect(() => {
    loadData();
  }, [id]);

  useEffect(() => {
    if (activeTab === 'history' || activeTab === 'adjust') {
      loadHistory();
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
    if (!newTaskName.trim()) { Alert.alert('提示', '请输入任务名称'); return; }
    if (isNaN(pts) || pts < 1) { Alert.alert('提示', '积分必须大于0'); return; }
    setTaskLoading(true);
    try {
      const task = await addTask(id, newTaskName.trim(), pts);
      setTasks((prev) => [...prev, task]);
      setAddTaskModal(false);
      setNewTaskName('');
      setNewTaskPoints('10');
    } catch (e: any) {
      Alert.alert('添加失败', e.message);
    } finally {
      setTaskLoading(false);
    }
  }

  async function handleToggleTask(task: Task) {
    try {
      await updateTask(task.id, { is_active: !task.is_active });
      setTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, is_active: !t.is_active } : t));
    } catch (e: any) {
      Alert.alert('操作失败', e.message);
    }
  }

  async function handleDeleteTask(taskId: string) {
    Alert.alert('删除任务', '确定删除这个任务吗？历史记录不会丢失', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除', style: 'destructive', onPress: async () => {
          try {
            await deleteTask(taskId);
            setTasks((prev) => prev.filter((t) => t.id !== taskId));
          } catch (e: any) {
            Alert.alert('删除失败', e.message);
          }
        },
      },
    ]);
  }

  async function handleAdjust() {
    if (!id || !user) return;
    const pts = parseInt(adjustPoints_, 10);
    if (isNaN(pts) || pts === 0) { Alert.alert('提示', '请输入有效的积分数（正数加分，负数减分）'); return; }
    if (!adjustReason.trim()) { Alert.alert('提示', '请填写调整原因'); return; }
    setAdjustLoading(true);
    try {
      await adjustPoints(id, user.id, pts, adjustReason.trim());
      const refreshed = await getChild(id);
      setChild(refreshed);
      updateChild(id, refreshed);
      setAdjustModal(false);
      setAdjustPoints_('');
      setAdjustReason('');
      Alert.alert('调整成功', `已${pts > 0 ? '添加' : '扣除'} ${Math.abs(pts)} 积分`);
    } catch (e: any) {
      Alert.alert('调整失败', e.message);
    } finally {
      setAdjustLoading(false);
    }
  }

  async function handleAddDefaultTasks() {
    if (!id) return;
    const existingNames = new Set(tasks.map((t) => t.name));
    const toAdd = DEFAULT_TASKS.filter((t) => !existingNames.has(t.name));
    if (toAdd.length === 0) {
      Alert.alert('提示', '默认任务已经全部添加过了');
      return;
    }
    Alert.alert(
      '添加推荐任务',
      `将添加 ${toAdd.length} 个适合小朋友的日常任务，确定吗？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '添加',
          onPress: async () => {
            setAddingDefaults(true);
            try {
              for (const t of toAdd) {
                await addTask(id, t.name, t.points);
              }
              await loadData();
              Alert.alert('添加成功 🎉', `已添加 ${toAdd.length} 个默认任务`);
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

  if (!child) {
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
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backBtn}>‹ 返回</Text>
        </TouchableOpacity>
        <View style={styles.childInfo}>
          <Avatar name={child.name} color={child.avatar_color} size={40} />
          <View>
            <Text style={styles.childName}>{child.name}</Text>
            <Text style={styles.childPoints}>⭐ {child.current_points} 可用 · 累计 {child.total_points}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => Alert.alert('删除孩子', '将永久删除此孩子及所有数据', [
          { text: '取消', style: 'cancel' },
          { text: '删除', style: 'destructive', onPress: async () => {
            await deleteChild(child.id);
            router.back();
          }},
        ])}>
          <Text style={styles.deleteBtn}>删除</Text>
        </TouchableOpacity>
      </View>

      {/* Tab 切换 */}
      <View style={styles.tabs}>
        {(['tasks', 'history', 'adjust'] as TabType[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tab, activeTab === tab && styles.tabActive]}
            onPress={() => setActiveTab(tab)}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'tasks' ? '任务管理' : tab === 'history' ? '完成历史' : '调整积分'}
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
              <Text style={styles.defaultsBtnIcon}>🎯</Text>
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
                    <Text style={styles.defaultTaskEmoji}>{t.icon}</Text>
                    <Text style={styles.defaultTaskName}>{t.name}</Text>
                    <Text style={styles.defaultTaskPts}>+{t.points}</Text>
                  </View>
                ))}
              </View>
            </View>

            {tasks.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>📝</Text>
                <Text style={styles.emptyText}>还没有任务，点击下方按钮添加</Text>
              </Card>
            ) : (
              tasks.map((task) => (
                <Card key={task.id} style={styles.taskCard}>
                  <View style={styles.taskLeft}>
                    <TouchableOpacity onPress={() => handleToggleTask(task)}>
                      <View style={[styles.toggleBtn, task.is_active ? styles.toggleOn : styles.toggleOff]}>
                        <Text style={styles.toggleText}>{task.is_active ? '启用' : '关闭'}</Text>
                      </View>
                    </TouchableOpacity>
                    <View>
                      <Text style={[styles.taskName, !task.is_active && styles.taskNameDisabled]}>
                        {task.name}
                      </Text>
                      <Text style={styles.taskPoints}>+{task.points} 积分</Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteTask(task.id)}>
                    <Text style={styles.deleteTaskBtn}>🗑</Text>
                  </TouchableOpacity>
                </Card>
              ))
            )}
            <Button
              title="+ 添加任务"
              onPress={() => setAddTaskModal(true)}
              variant="ghost"
              style={styles.addTaskBtn}
            />
          </View>
        )}

        {/* 完成历史 Tab */}
        {activeTab === 'history' && (
          <View>
            {history.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>📅</Text>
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

        {/* 调整积分 Tab */}
        {activeTab === 'adjust' && (
          <View>
            <Button
              title="手动调整积分"
              onPress={() => setAdjustModal(true)}
              style={styles.adjustBtn}
            />
            {adjustments.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyEmoji}>✏️</Text>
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
  backBtn: { color: COLORS.primary, fontSize: FONTS.large, padding: 4 },
  childInfo: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  childName: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },
  childPoints: { fontSize: 12, color: COLORS.accent },
  deleteBtn: { color: COLORS.danger, fontSize: FONTS.small },
  tabs: { flexDirection: 'row', backgroundColor: COLORS.white, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  tab: { flex: 1, paddingVertical: SPACING.sm, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: COLORS.primary },
  tabText: { fontSize: FONTS.small, color: COLORS.textSecondary, fontWeight: '600' },
  tabTextActive: { color: COLORS.primary },
  content: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xl },
  emptyEmoji: { fontSize: 40, marginBottom: SPACING.sm },
  emptyText: { color: COLORS.textSecondary },
  taskCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.sm },
  taskLeft: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 },
  toggleBtn: { borderRadius: RADIUS.full, paddingHorizontal: SPACING.sm, paddingVertical: 4 },
  toggleOn: { backgroundColor: COLORS.success + '33' },
  toggleOff: { backgroundColor: COLORS.disabled },
  toggleText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  taskName: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  taskNameDisabled: { color: COLORS.textMuted, textDecorationLine: 'line-through' },
  taskPoints: { fontSize: FONTS.small, color: COLORS.success },
  deleteTaskBtn: { fontSize: 20, padding: 4 },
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
  defaultsBtnIcon: { fontSize: 28, marginRight: SPACING.sm },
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
  defaultTaskEmoji: { fontSize: 16 },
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
});
