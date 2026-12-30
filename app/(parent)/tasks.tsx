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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../src/store/authStore';
import { useChildStore } from '../../src/store/childStore';
import { getChildren } from '../../src/services/childService';
import { getTasks, addTask, updateTask, deleteTask } from '../../src/services/taskService';
import { adjustPoints } from '../../src/services/pointService';
import { Avatar } from '../../src/components/common/Avatar';
import { Button } from '../../src/components/common/Button';
import VisualIcon from '../../src/components/common/VisualIcon';
import IconPicker from '../../src/components/common/IconPicker';
import {
  TASK_TEMPLATE_GROUPS,
  DEFAULT_PENALTIES,
  type DefaultPenalty,
  type TaskTemplateGroup,
} from '../../src/constants/defaults';
import {
  APP_ICONS,
  POINTS_MARK,
  TASK_ICON_CHOICES,
  resolveTaskVisual,
} from '../../src/constants/icons';
import { notify, notifyError, confirmAction } from '../../src/utils/dialog';
import { COLORS, FONTS, SPACING, RADIUS } from '../../src/constants/theme';
import { Database } from '../../src/services/supabase';

type Task = Database['tasks'];
type Child = Database['children'];

export default function ParentTasksScreen() {
  const { user } = useAuthStore();
  const { children, setChildren } = useChildStore();
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [childTasks, setChildTasks] = useState<Task[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  // 正在添加的模板分组（null 表示空闲）
  const [addingGroup, setAddingGroup] = useState<string | null>(null);

  // 积分调整弹窗
  const [adjustModal, setAdjustModal] = useState(false);
  const [adjustPoints_, setAdjustPoints_] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjustLoading, setAdjustLoading] = useState(false);

  // 行为扣分弹窗
  const [penalty, setPenalty] = useState<DefaultPenalty | null>(null);
  const [penaltyReason, setPenaltyReason] = useState('');
  const [penaltyLoading, setPenaltyLoading] = useState(false);

  // 添加自定义任务弹窗
  const [addTaskModal, setAddTaskModal] = useState(false);
  const [newTaskName, setNewTaskName] = useState('');
  const [newTaskPoints, setNewTaskPoints] = useState('10');
  const [newTaskIcon, setNewTaskIcon] = useState('');
  const [taskLoading, setTaskLoading] = useState(false);

  // 编辑任务弹窗
  const [editModal, setEditModal] = useState(false);
  const [editTaskId, setEditTaskId] = useState('');
  const [editTaskName, setEditTaskName] = useState('');
  const [editTaskPoints, setEditTaskPoints] = useState('');
  const [editTaskIcon, setEditTaskIcon] = useState('');
  const [editLoading, setEditLoading] = useState(false);

  const selectedChild = children.find((c) => c.id === selectedChildId) ?? null;

  async function loadData() {
    if (!user) return;
    try {
      const kids = await getChildren(user.id);
      setChildren(kids);
      if (kids.length > 0 && !selectedChildId) {
        setSelectedChildId(kids[0].id);
      }
    } catch (e: any) {
      notifyError(e.message, '加载失败');
    }
  }

  async function loadTasks() {
    if (!selectedChildId) return;
    try {
      const tasks = await getTasks(selectedChildId);
      setChildTasks(tasks);
    } catch (e: any) {
      notifyError(e.message, '加载失败');
    }
  }

  useEffect(() => { loadData(); }, [user]);
  useEffect(() => { loadTasks(); }, [selectedChildId]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    await loadTasks();
    setRefreshing(false);
  }

  // 按分组一键添加任务模板
  async function handleAddGroup(group: TaskTemplateGroup) {
    if (!selectedChildId || !selectedChild) return;
    const existingNames = new Set(childTasks.map((t) => t.name));
    const toAdd = group.tasks.filter((t) => !existingNames.has(t.name));
    if (toAdd.length === 0) {
      notify('提示', `「${group.title}」里的任务已经全部添加过了`);
      return;
    }
    confirmAction({
      title: `添加「${group.title}」`,
      message: `将为「${selectedChild.name}」添加 ${toAdd.length} 个任务，确定吗？`,
      confirmText: '添加',
      onConfirm: async () => {
        setAddingGroup(group.key);
        try {
          for (const t of toAdd) {
            await addTask(selectedChildId, t.name, t.points, t.icon);
          }
          await loadTasks();
          notify('添加成功', `已添加 ${toAdd.length} 个任务`);
        } catch (e: any) {
          notifyError(e.message, '添加失败');
        } finally {
          setAddingGroup(null);
        }
      },
    });
  }

  // 打开行为扣分弹窗：默认带上「行为扣分 · XXX」作为原因，家长可修改
  function openPenalty(item: DefaultPenalty) {
    setPenaltyReason(`行为扣分 · ${item.name}`);
    setPenalty(item);
  }

  // 执行行为扣分
  async function handleApplyPenalty() {
    if (!penalty || !selectedChildId || !user || !selectedChild) return;
    const available = selectedChild.current_points;
    if (available <= 0) {
      notify(
        '暂时扣不了',
        `${selectedChild.name} 现在没有可用星星。可以先用「没收玩具 5 分钟」这类即时后果来引导。`
      );
      return;
    }
    // 不能把可用星星扣成负数：不够时扣到 0 为止
    const deduct = Math.min(penalty.points, available);
    setPenaltyLoading(true);
    try {
      const reason = penaltyReason.trim() || `行为扣分 · ${penalty.name}`;
      await adjustPoints(selectedChildId, user.id, -deduct, reason);
      setPenalty(null);
      setPenaltyReason('');
      await loadData();
      notify(
        '已记录扣分',
        `扣除 ${deduct} 颗可用星星${deduct < penalty.points ? '（已扣到 0）' : ''}，不影响图鉴收集进度`
      );
    } catch (e: any) {
      notifyError(e.message, '扣分失败');
    } finally {
      setPenaltyLoading(false);
    }
  }

  // 添加自定义任务
  async function handleAddTask() {
    if (!selectedChildId) return;
    const pts = parseInt(newTaskPoints, 10);
    if (!newTaskName.trim()) { notify('提示', '请输入任务名称'); return; }
    if (isNaN(pts) || pts < 1) { notify('提示', '积分必须大于0'); return; }
    setTaskLoading(true);
    try {
      await addTask(selectedChildId, newTaskName.trim(), pts, newTaskIcon || null);
      setAddTaskModal(false);
      setNewTaskName('');
      setNewTaskPoints('10');
      setNewTaskIcon('');
      await loadTasks();
    } catch (e: any) {
      notifyError(e.message, '添加失败');
    } finally {
      setTaskLoading(false);
    }
  }

  // 打开编辑弹窗
  function openEdit(task: Task) {
    setEditTaskId(task.id);
    setEditTaskName(task.name);
    setEditTaskPoints(String(task.points));
    setEditTaskIcon(task.icon ?? '');
    setEditModal(true);
  }

  // 保存编辑
  async function handleEditTask() {
    const pts = parseInt(editTaskPoints, 10);
    if (!editTaskName.trim()) { notify('提示', '请输入任务名称'); return; }
    if (isNaN(pts) || pts < 1) { notify('提示', '积分必须大于0'); return; }
    setEditLoading(true);
    try {
      const patch = {
        name: editTaskName.trim(),
        points: pts,
        icon: editTaskIcon || null,
      };
      await updateTask(editTaskId, patch);
      setChildTasks((prev) =>
        prev.map((t) => (t.id === editTaskId ? { ...t, ...patch } : t))
      );
      setEditModal(false);
    } catch (e: any) {
      notifyError(e.message, '保存失败');
    } finally {
      setEditLoading(false);
    }
  }

  // 启用/停用任务
  async function handleToggle(task: Task) {
    try {
      await updateTask(task.id, { is_active: !task.is_active });
      setChildTasks((prev) => prev.map((t) => t.id === task.id ? { ...t, is_active: !t.is_active } : t));
    } catch (e: any) {
      notifyError(e.message, '操作失败');
    }
  }

  // 删除任务
  async function handleDeleteTask(taskId: string) {
    confirmAction({
      title: '删除任务',
      message: '确定删除这个任务吗？',
      confirmText: '删除',
      destructive: true,
      onConfirm: async () => {
        try {
          await deleteTask(taskId);
          setChildTasks((prev) => prev.filter((t) => t.id !== taskId));
        } catch (e: any) {
          notifyError(e.message, '删除失败');
        }
      },
    });
  }

  // 手动调整积分
  async function handleAdjust() {
    if (!selectedChildId || !user || !selectedChild) return;
    const pts = parseInt(adjustPoints_, 10);
    if (isNaN(pts) || pts === 0) {
      notify('提示', '请输入有效的积分数（正数加分，负数减分）');
      return;
    }
    // 单次上限 200：防手滑输 9999 破坏积分经济
    if (Math.abs(pts) > 200) {
      notify('提示', '一次最多调整 200 颗星星');
      return;
    }
    // 减分前检查余额是否足够
    if (pts < 0 && selectedChild.current_points + pts < 0) {
      notify('积分不足', `${selectedChild.name} 当前只有 ${selectedChild.current_points} 颗星，无法扣除 ${Math.abs(pts)} 颗`);
      return;
    }
    if (!adjustReason.trim()) { notify('提示', '请填写调整原因'); return; }
    setAdjustLoading(true);
    try {
      await adjustPoints(selectedChildId, user.id, pts, adjustReason.trim());
      setAdjustModal(false);
      setAdjustPoints_('');
      setAdjustReason('');
      await loadData();
      notify('调整成功', `已${pts > 0 ? '奖励' : '扣除'} ${Math.abs(pts)} 颗星星`);
    } catch (e: any) {
      notifyError(e.message, '调整失败');
    } finally {
      setAdjustLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />}
      >
        <Text style={styles.pageTitle}>任务管理</Text>

        {/* 每日刷新说明 */}
        <View style={styles.infoBanner}>
          <Ionicons name={APP_ICONS.refresh} size={20} color={COLORS.info} />
          <Text style={styles.infoText}>
            任务每天自动刷新，小朋友每天可以重新完成获取积分
          </Text>
        </View>

        {/* 选择孩子 */}
        {children.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.childSelector}>
            {children.map((child) => (
              <TouchableOpacity
                key={child.id}
                style={[styles.childChip, selectedChildId === child.id && styles.childChipActive]}
                onPress={() => setSelectedChildId(child.id)}
              >
                <Avatar childId={child.id} parentId={child.parent_id} name={child.name} color={child.avatar_color} size={36} />
                <Text style={[styles.childChipName, selectedChildId === child.id && styles.childChipNameActive]}>
                  {child.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {children.length === 0 && (
          <View style={styles.emptySection}>
            <Ionicons name={APP_ICONS.tabChildren} size={40} color={COLORS.textMuted} />
            <Text style={styles.emptyText}>请先在「宝贝列表」添加小朋友</Text>
          </View>
        )}

        {selectedChild && (
          <>
            {/* 孩子积分概览 */}
            <View style={styles.pointsOverview}>
              <View style={styles.pointsItem}>
                <Text style={styles.pointsLabel}>可用星星</Text>
                <Text style={styles.pointsValue}>
                  {POINTS_MARK} {selectedChild.current_points}
                </Text>
              </View>
              <View style={styles.pointsDivider} />
              <View style={styles.pointsItem}>
                <Text style={styles.pointsLabel}>累计星星</Text>
                <Text style={[styles.pointsValue, { color: COLORS.primary }]}>
                  {selectedChild.total_points}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.adjustBtn}
                onPress={() => setAdjustModal(true)}
                accessibilityRole="button"
                accessibilityLabel="手动调整星星"
              >
                <Ionicons name={APP_ICONS.edit} size={15} color={COLORS.textPrimary} />
                <Text style={styles.adjustBtnText}>调整</Text>
              </TouchableOpacity>
            </View>

            {/* 中班任务模板（按能力分组，避免一次性塞给孩子太多） */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>中班任务模板</Text>
                <Text style={styles.sectionNote}>按需选择</Text>
              </View>
              <Text style={styles.sectionDesc}>
                按小组添加，已经有的任务会自动跳过；模板是起点，可以随时改成更适合自己家的说法。
              </Text>

              {TASK_TEMPLATE_GROUPS.map((group) => {
                const addedCount = group.tasks.filter((t) =>
                  childTasks.some((ct) => ct.name === t.name)
                ).length;
                const allAdded = addedCount === group.tasks.length;
                return (
                  <View key={group.key} style={styles.templateGroup}>
                    <View style={styles.templateGroupHeader}>
                      <Text style={styles.templateGroupIcon}>{group.icon}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.templateGroupTitle}>{group.title}</Text>
                        <Text style={styles.templateGroupSub}>{group.subtitle}</Text>
                      </View>
                      <TouchableOpacity
                        style={[styles.addDefaultsBtn, allAdded && styles.addDefaultsBtnDone]}
                        onPress={() => handleAddGroup(group)}
                        disabled={addingGroup !== null || allAdded}
                        accessibilityRole="button"
                        accessibilityLabel={`添加${group.title}`}
                      >
                        <Text
                          style={[
                            styles.addDefaultsBtnText,
                            allAdded && styles.addDefaultsBtnTextDone,
                          ]}
                        >
                          {addingGroup === group.key
                            ? '添加中...'
                            : allAdded
                            ? '已添加'
                            : `添加 ${group.tasks.length - addedCount}`}
                        </Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.templateGrid}>
                      {group.tasks.map((t) => {
                        const alreadyAdded = childTasks.some((ct) => ct.name === t.name);
                        return (
                          <View
                            key={t.name}
                            style={[styles.templateChip, alreadyAdded && styles.templateChipAdded]}
                          >
                            <VisualIcon spec={resolveTaskVisual(t.name, t.icon)} size={16} />
                            <Text style={styles.templateName}>{t.name}</Text>
                            <Text style={styles.templatePts}>+{t.points}</Text>
                            {alreadyAdded && (
                              <Ionicons name={APP_ICONS.check} size={13} color={COLORS.success} />
                            )}
                          </View>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </View>

            {/* 行为扣分：只扣可用星星，不动累计星星（保护图鉴进度） */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>行为扣分</Text>
                <View style={styles.penaltyTag}>
                  <Ionicons name={APP_ICONS.alertTriangle} size={12} color={COLORS.danger} />
                  <Text style={styles.penaltyTagText}>家长专用</Text>
                </View>
              </View>
              <Text style={styles.sectionDesc}>
                只扣「可用星星」，累计星星不变，所以已经解锁的动物不会被收回。
                建议先讲清规则，扣分时顺手说一句「下次可以怎么做」。
              </Text>
              <View style={styles.penaltyGrid}>
                {DEFAULT_PENALTIES.map((item) => (
                  <TouchableOpacity
                    key={item.name}
                    style={styles.penaltyChip}
                    onPress={() => openPenalty(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`扣分：${item.name}`}
                  >
                    <Text style={styles.penaltyIcon}>{item.icon}</Text>
                    <Text style={styles.penaltyName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.penaltyPts}>-{item.points}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* 当前孩子的任务列表 */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {selectedChild.name}的任务 ({childTasks.filter(t => t.is_active).length}/{childTasks.length})
                </Text>
                <TouchableOpacity style={styles.addCustomBtn} onPress={() => setAddTaskModal(true)}>
                  <Text style={styles.addCustomBtnText}>+ 自定义</Text>
                </TouchableOpacity>
              </View>

              {childTasks.length === 0 ? (
                <View style={styles.emptyTasks}>
                  <Ionicons name={APP_ICONS.tabTasks} size={34} color={COLORS.textMuted} />
                  <Text style={styles.emptyTasksText}>还没有任务</Text>
                  <Text style={styles.emptyTasksDesc}>点击上方「一键添加」或「自定义」</Text>
                </View>
              ) : (
                childTasks.map((task) => (
                  <View key={task.id} style={[styles.taskRow, !task.is_active && styles.taskRowInactive]}>
                    <View style={styles.taskIconWrap}>
                      <VisualIcon
                        spec={resolveTaskVisual(task.name, task.icon)}
                        size={22}
                        color={COLORS.primary}
                      />
                    </View>
                    <View style={styles.taskInfo}>
                      <Text style={[styles.taskName, !task.is_active && styles.taskNameOff]}>
                        {task.name}
                      </Text>
                      <Text style={styles.taskPts}>
                        +{task.points} {POINTS_MARK}
                      </Text>
                    </View>
                    <View style={styles.taskActions}>
                      <TouchableOpacity
                        style={styles.iconBtn}
                        onPress={() => openEdit(task)}
                        accessibilityRole="button"
                        accessibilityLabel={`编辑任务 ${task.name}`}
                      >
                        <Ionicons name={APP_ICONS.edit} size={16} color={COLORS.textSecondary} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.toggleBtn, task.is_active ? styles.toggleOn : styles.toggleOff]}
                        onPress={() => handleToggle(task)}
                        accessibilityRole="button"
                        accessibilityLabel={task.is_active ? '停用任务' : '启用任务'}
                      >
                        <Text style={styles.toggleText}>{task.is_active ? '启用' : '关闭'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.iconBtn}
                        onPress={() => handleDeleteTask(task.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`删除任务 ${task.name}`}
                      >
                        <Ionicons name={APP_ICONS.remove} size={16} color={COLORS.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* 积分调整弹窗 */}
      <Modal visible={adjustModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>手动调整星星</Text>
            <Text style={styles.modalHint}>
              正数加分（如 10），负数减分（如 -5）
            </Text>
            <Text style={styles.modalLabel}>星星数量</Text>
            <TextInput
              style={styles.modalInput}
              value={adjustPoints_}
              onChangeText={setAdjustPoints_}
              placeholder="如：10 或 -5"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="numbers-and-punctuation"
            />
            <Text style={styles.modalLabel}>调整原因</Text>
            <TextInput
              style={[styles.modalInput, { height: 70 }]}
              value={adjustReason}
              onChangeText={setAdjustReason}
              placeholder="如：额外帮忙做了家务"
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

      {/* 行为扣分确认弹窗 */}
      <Modal
        visible={penalty !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPenalty(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>行为扣分</Text>

            {penalty && selectedChild ? (
              <>
                <View style={styles.penaltySummary}>
                  <Text style={styles.penaltySummaryIcon}>{penalty.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.penaltySummaryName}>{penalty.name}</Text>
                    {penalty.hint ? (
                      <Text style={styles.penaltySummaryHint}>{penalty.hint}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.penaltySummaryPts}>-{penalty.points}</Text>
                </View>

                <Text style={styles.modalHint}>
                  {selectedChild.name} 当前可用 {POINTS_MARK} {selectedChild.current_points}
                  {selectedChild.current_points < penalty.points
                    ? `，这次最多扣到 0（${selectedChild.current_points} 颗）`
                    : '，累计星星与图鉴进度不受影响'}
                </Text>

                <Text style={styles.modalLabel}>扣分原因（会记在历史里）</Text>
                <TextInput
                  style={[styles.modalInput, { height: 70 }]}
                  value={penaltyReason}
                  onChangeText={setPenaltyReason}
                  placeholder="如：今天推了小朋友"
                  placeholderTextColor={COLORS.textMuted}
                  multiline
                />
              </>
            ) : null}

            <View style={styles.modalBtns}>
              <Button
                title="取消"
                onPress={() => setPenalty(null)}
                variant="ghost"
                style={{ flex: 1 }}
              />
              <Button
                title="确认扣分"
                onPress={handleApplyPenalty}
                loading={penaltyLoading}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* 添加自定义任务弹窗 */}
      <Modal visible={addTaskModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>添加自定义任务</Text>
            <Text style={styles.modalLabel}>任务名称</Text>
            <TextInput
              style={styles.modalInput}
              value={newTaskName}
              onChangeText={setNewTaskName}
              placeholder="如：练钢琴30分钟"
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.modalLabel}>完成奖励（星星数）</Text>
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
              taskName={newTaskName}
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

      {/* 编辑任务弹窗 */}
      <Modal visible={editModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>编辑任务</Text>
            <Text style={styles.modalLabel}>任务名称</Text>
            <TextInput
              style={styles.modalInput}
              value={editTaskName}
              onChangeText={setEditTaskName}
              placeholder="任务名称"
              placeholderTextColor={COLORS.textMuted}
            />
            <Text style={styles.modalLabel}>完成奖励（星星数）</Text>
            <TextInput
              style={styles.modalInput}
              value={editTaskPoints}
              onChangeText={setEditTaskPoints}
              placeholder="积分"
              placeholderTextColor={COLORS.textMuted}
              keyboardType="number-pad"
            />
            <IconPicker
              choices={TASK_ICON_CHOICES}
              taskName={editTaskName}
              value={editTaskIcon}
              onChange={setEditTaskIcon}
            />
            <View style={styles.modalBtns}>
              <Button title="取消" onPress={() => setEditModal(false)} variant="ghost" style={{ flex: 1 }} />
              <Button title="保存" onPress={handleEditTask} loading={editLoading} style={{ flex: 1 }} />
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

  // 每日刷新提示
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.info + '15',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  infoEmoji: { fontSize: 20 },
  infoText: { fontSize: FONTS.small, color: COLORS.textSecondary, flex: 1 },

  // 孩子选择器
  childSelector: { flexDirection: 'row', marginBottom: SPACING.md },
  childChip: {
    alignItems: 'center',
    marginRight: SPACING.md,
    padding: SPACING.xs,
    borderRadius: RADIUS.lg,
    minWidth: 70,
  },
  childChipActive: {
    backgroundColor: COLORS.primary + '12',
    borderWidth: 2,
    borderColor: COLORS.primary,
    paddingHorizontal: SPACING.sm,
  },
  childChipName: { fontSize: FONTS.tiny, fontWeight: '600', color: COLORS.textSecondary, marginTop: 4 },
  childChipNameActive: { color: COLORS.primary },

  // 空状态
  emptySection: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyEmoji: { fontSize: 48, marginBottom: SPACING.sm },
  emptyText: { fontSize: FONTS.regular, color: COLORS.textSecondary },

  // 积分概览
  pointsOverview: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  pointsItem: { flex: 1, alignItems: 'center' },
  pointsLabel: { fontSize: FONTS.tiny, color: COLORS.textMuted },
  pointsValue: { fontSize: FONTS.large, fontWeight: '800', color: COLORS.accent, marginTop: 2 },
  pointsDivider: { width: 1, height: 36, backgroundColor: COLORS.border },
  adjustBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
  },
  adjustBtnText: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.textPrimary },

  // 通用 section
  section: { marginBottom: SPACING.lg },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  sectionTitle: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },

  sectionNote: { fontSize: FONTS.tiny, color: COLORS.textMuted },
  sectionDesc: {
    fontSize: FONTS.tiny,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.sm,
  },

  // 任务模板分组
  templateGroup: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  templateGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  templateGroupIcon: { fontSize: 22 },
  templateGroupTitle: { fontSize: FONTS.small, fontWeight: '800', color: COLORS.textPrimary },
  templateGroupSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 1 },
  addDefaultsBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  addDefaultsBtnDone: { backgroundColor: COLORS.success + '25' },
  addDefaultsBtnText: { fontSize: FONTS.tiny, fontWeight: '700', color: COLORS.textPrimary },
  addDefaultsBtnTextDone: { color: COLORS.textSecondary },
  templateGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  templateChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  templateChipAdded: {
    backgroundColor: COLORS.success + '15',
    borderColor: COLORS.success + '40',
  },
  templateIcon: { fontSize: 16 },
  templateName: { fontSize: FONTS.tiny, fontWeight: '600', color: COLORS.textPrimary },
  templatePts: { fontSize: 11, color: COLORS.accent, fontWeight: '700' },
  templateCheck: { fontSize: 12 },

  // 行为扣分
  penaltyTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.danger + '18',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  penaltyTagText: { fontSize: 12, fontWeight: '700', color: COLORS.danger },
  penaltyGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.xs },
  penaltyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.danger + '35',
  },
  penaltyIcon: { fontSize: 16 },
  penaltyName: { fontSize: FONTS.tiny, fontWeight: '600', color: COLORS.textPrimary },
  penaltyPts: { fontSize: 12, fontWeight: '800', color: COLORS.danger },
  penaltySummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    backgroundColor: COLORS.danger + '10',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.danger + '25',
  },
  penaltySummaryIcon: { fontSize: 28 },
  penaltySummaryName: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },
  penaltySummaryHint: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  penaltySummaryPts: { fontSize: FONTS.large, fontWeight: '900', color: COLORS.danger },

  // 自定义添加按钮
  addCustomBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  addCustomBtnText: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.white },

  // 空任务
  emptyTasks: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
  },
  emptyTasksEmoji: { fontSize: 40, marginBottom: SPACING.sm },
  emptyTasksText: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  emptyTasksDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 4 },

  // 任务行
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.xs,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 2,
  },
  taskRowInactive: { opacity: 0.55 },
  taskIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  taskIcon: { fontSize: 20 },
  taskInfo: { flex: 1 },
  taskName: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  taskNameOff: { color: COLORS.textMuted, textDecorationLine: 'line-through' },
  taskPts: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.accent, marginTop: 1 },
  taskActions: { alignItems: 'center', gap: SPACING.xs },
  // 图标按钮统一 32x32 触控区，避免只包住 emoji 字形导致误触
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleBtn: { borderRadius: RADIUS.full, paddingHorizontal: SPACING.sm, paddingVertical: 4 },
  toggleOn: { backgroundColor: COLORS.success + '25' },
  toggleOff: { backgroundColor: COLORS.disabled },
  toggleText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },

  // 弹窗通用
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalBox: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: RADIUS.xxl,
    borderTopRightRadius: RADIUS.xxl,
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  modalTitle: { fontSize: FONTS.title, fontWeight: '800', color: COLORS.textPrimary, marginBottom: SPACING.md },
  modalHint: { fontSize: FONTS.small, color: COLORS.textSecondary, marginBottom: SPACING.md },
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
