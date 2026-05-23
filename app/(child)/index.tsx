import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Animated,
  RefreshControl,
} from 'react-native';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { getTasks, getTodayCompletions, completeTask } from '../../src/services/taskService';
import { getChild } from '../../src/services/childService';
import { COLORS, FONTS, SPACING, RADIUS } from '../../src/constants/theme';
import { getUnlockedAnimals, checkNewUnlock } from '../../src/constants/oceanAnimals';
import { Database } from '../../src/services/supabase';
import UnlockModal from '../../src/components/child/UnlockModal';

type Task = Database['tasks'];

// 任务图标映射
const TASK_ICONS: Record<string, string> = {
  '刷牙': '🪥',
  '洗脸': '🧼',
  '洗澡': '🛁',
  '吃饭': '🍽️',
  '做作业': '📚',
  '阅读': '📖',
  '整理': '🧹',
  '收拾玩具': '🧸',
  '运动': '⚽',
  '练琴': '🎹',
  '画画': '🎨',
  '早睡': '🌙',
  '起床': '☀️',
  '喝水': '💧',
};

function getTaskIcon(name: string): string {
  for (const key of Object.keys(TASK_ICONS)) {
    if (name.includes(key)) return TASK_ICONS[key];
  }
  return '⭐';
}

export default function ChildTaskScreen() {
  const { selectedChild } = useModeStore();
  const { updateChild } = useChildStore();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [childPoints, setChildPoints] = useState({ total: 0, current: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [unlockAnimal, setUnlockAnimal] = useState<any>(null);

  // 每个任务独立的弹跳动画
  const bounceAnims = useRef<{ [key: string]: Animated.Value }>({}).current;

  async function loadData() {
    if (!selectedChild) return;
    try {
      const [tasksData, completedData, childData] = await Promise.all([
        getTasks(selectedChild.id),
        getTodayCompletions(selectedChild.id),
        getChild(selectedChild.id),
      ]);
      setTasks(tasksData.filter((t) => t.is_active));
      setCompletedIds(completedData);
      setChildPoints({ total: childData.total_points, current: childData.current_points });
      updateChild(selectedChild.id, childData);
    } catch (e: any) {
      console.error('[ChildTask] loadData error:', e);
    }
  }

  useEffect(() => { loadData(); }, [selectedChild]);

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  function getBounceAnim(taskId: string) {
    if (!bounceAnims[taskId]) {
      bounceAnims[taskId] = new Animated.Value(1);
    }
    return bounceAnims[taskId];
  }

  async function handleCompleteTask(task: Task) {
    if (!selectedChild) return;
    if (completedIds.includes(task.id)) return;

    const bounceAnim = getBounceAnim(task.id);
    Animated.sequence([
      Animated.timing(bounceAnim, { toValue: 1.15, duration: 100, useNativeDriver: true }),
      Animated.spring(bounceAnim, { toValue: 1, friction: 3, useNativeDriver: true }),
    ]).start();

    const prevTotal = childPoints.total;

    try {
      await completeTask(task.id, selectedChild.id, task.points);
      const newTotal = prevTotal + task.points;
      const newCurrent = childPoints.current + task.points;

      setCompletedIds((prev) => [...prev, task.id]);
      setChildPoints({ total: newTotal, current: newCurrent });
      updateChild(selectedChild.id, { total_points: newTotal, current_points: newCurrent });

      const newAnimal = checkNewUnlock(prevTotal, newTotal);
      if (newAnimal) {
        setTimeout(() => setUnlockAnimal(newAnimal), 400);
      }
    } catch (e: any) {
      if (e.message?.includes('unique')) {
        setCompletedIds((prev) => [...prev, task.id]);
      } else {
        Alert.alert('哎呀', e.message);
      }
    }
  }

  const completedCount = tasks.filter((t) => completedIds.includes(t.id)).length;
  const { nextAnimal, progressToNext } = getUnlockedAnimals(childPoints.total);
  const allDone = completedCount === tasks.length && tasks.length > 0;

  // 今天的日期
  const today = new Date();
  const dateStr = `${today.getMonth() + 1}月${today.getDate()}日`;
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
  const dateDisplay = `${dateStr} 周${weekDays[today.getDay()]}`;

  // 随机鼓励文案
  const encouragements = ['加油哦！💪', '你是最棒的！🌟', '每天进步一点点！', '继续坚持！🎯'];
  const encourage = encouragements[today.getDate() % encouragements.length];

  if (!selectedChild) {
    return (
      <View style={styles.center}>
        <Text style={styles.noChild}>🌊 请先在家长模式选择小朋友</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={COLORS.primary} />}
      >
        {/* 积分展示卡片 */}
        <View style={styles.pointsCard}>
          <View style={styles.dateRow}>
            <Text style={styles.dateText}>📅 {dateDisplay}</Text>
          </View>
          <View style={styles.starsRow}>
            <Text style={styles.starIcon}>⭐</Text>
            <Text style={styles.pointsValue}>{childPoints.current}</Text>
          </View>
          <Text style={styles.pointsLabel}>我的积分</Text>
          <View style={styles.pointsDetail}>
            <Text style={styles.detailText}>累计 {childPoints.total} 颗星 · {encourage}</Text>
          </View>
        </View>

        {/* 下一个动物进度 */}
        {nextAnimal && (
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <View style={styles.nextAnimalInfo}>
                <Text style={styles.nextAnimalEmoji}>{nextAnimal.emoji}</Text>
                <View>
                  <Text style={styles.nextAnimalName}>下一个朋友</Text>
                  <Text style={styles.nextAnimalLabel}>{nextAnimal.name}</Text>
                </View>
              </View>
              <Text style={styles.progressPct}>{progressToNext}%</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${progressToNext}%` }]} />
            </View>
            <Text style={styles.progressHint}>
              还需 {nextAnimal.unlockPoints - childPoints.total} 颗星就能见到 {nextAnimal.name} 啦！
            </Text>
          </View>
        )}

        {/* 今日任务标题 */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>📝 今日任务</Text>
          <View style={styles.taskCounter}>
            <Text style={styles.counterText}>{completedCount}/{tasks.length}</Text>
          </View>
        </View>

        {/* 全部完成庆祝 */}
        {allDone && (
          <View style={styles.allDoneCard}>
            <Text style={styles.allDoneEmoji}>🎉</Text>
            <Text style={styles.allDoneTitle}>太棒啦！全部完成！</Text>
            <Text style={styles.allDoneDesc}>你是今天的小超人！</Text>
          </View>
        )}

        {/* 任务列表 */}
        {tasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🌟</Text>
            <Text style={styles.emptyText}>爸爸妈妈还没设置任务哦</Text>
            <Text style={styles.emptyDesc}>让他们帮你添加一些有趣的事情吧！</Text>
          </View>
        ) : (
          tasks.map((task) => {
            const done = completedIds.includes(task.id);
            const bounceAnim = getBounceAnim(task.id);
            const icon = getTaskIcon(task.name);

            return (
              <Animated.View key={task.id} style={{ transform: [{ scale: bounceAnim }] }}>
                <TouchableOpacity
                  onPress={() => handleCompleteTask(task)}
                  disabled={done}
                  activeOpacity={0.7}
                >
                  <View style={[styles.taskCard, done ? styles.taskCardDone : null]}>
                    <View style={[styles.taskIconWrap, done ? styles.taskIconWrapDone : null]}>
                      <Text style={styles.taskIcon}>{done ? '✅' : icon}</Text>
                    </View>
                    <View style={styles.taskContent}>
                      <Text style={[styles.taskName, done ? styles.taskNameDone : null]}>
                        {task.name}
                      </Text>
                      <Text style={[styles.taskPoints, done ? styles.taskPointsDone : null]}>
                        +{task.points} ⭐
                      </Text>
                    </View>
                    {done && (
                      <View style={styles.doneBadge}>
                        <Text style={styles.doneBadgeText}>已完成</Text>
                      </View>
                    )}
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })
        )}
      </ScrollView>

      {/* 解锁动物弹窗 */}
      <UnlockModal
        visible={!!unlockAnimal}
        animal={unlockAnimal}
        onClose={() => setUnlockAnimal(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.childBg },
  scroll: { padding: SPACING.md, paddingBottom: SPACING.xxl },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.childBg },
  noChild: { color: COLORS.textSecondary, fontSize: FONTS.regular },

  // 积分卡片
  pointsCard: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  dateRow: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginBottom: SPACING.sm,
  },
  dateText: { fontSize: FONTS.tiny, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  starsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  starIcon: { fontSize: 36, marginRight: SPACING.sm },
  pointsValue: { fontSize: FONTS.display, fontWeight: '800', color: COLORS.white },
  pointsLabel: { fontSize: FONTS.regular, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  pointsDetail: { marginTop: SPACING.sm },
  detailText: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.7)' },

  // 下一个动物进度
  progressSection: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 3,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  nextAnimalInfo: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  nextAnimalEmoji: { fontSize: 36 },
  nextAnimalName: { fontSize: FONTS.small, color: COLORS.textMuted },
  nextAnimalLabel: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },
  progressPct: { fontSize: FONTS.large, fontWeight: '800', color: COLORS.primary },
  progressBarBg: {
    height: 14,
    backgroundColor: COLORS.disabled,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
    marginBottom: SPACING.xs,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: COLORS.primaryLight,
    borderRadius: RADIUS.full,
  },
  progressHint: { fontSize: FONTS.small, color: COLORS.textSecondary, textAlign: 'center' },

  // 任务标题
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONTS.large, fontWeight: '700', color: COLORS.textPrimary },
  taskCounter: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
  },
  counterText: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.white },

  // 全部完成
  allDoneCard: {
    backgroundColor: COLORS.accentLight,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: COLORS.accent,
  },
  allDoneEmoji: { fontSize: 48, marginBottom: SPACING.sm },
  allDoneTitle: { fontSize: FONTS.large, fontWeight: '800', color: COLORS.textPrimary },
  allDoneDesc: { fontSize: FONTS.regular, color: COLORS.textSecondary, marginTop: 4 },

  // 空状态
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyEmoji: { fontSize: 60, marginBottom: SPACING.sm },
  emptyText: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  emptyDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 4 },

  // 任务卡片
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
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
  taskCardDone: {
    backgroundColor: '#F0FFF4',
    borderWidth: 2,
    borderColor: COLORS.success,
    shadowOpacity: 0,
    elevation: 0,
  },
  taskIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.accentLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  taskIconWrapDone: {
    backgroundColor: '#D4EDDA',
  },
  taskIcon: { fontSize: 28 },
  taskContent: { flex: 1 },
  taskName: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  taskNameDone: { color: COLORS.textMuted },
  taskPoints: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.accent, marginTop: 2 },
  taskPointsDone: { color: COLORS.success },
  doneBadge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  doneBadgeText: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.white },
});
