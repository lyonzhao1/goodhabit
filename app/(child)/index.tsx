import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeInDown,
  ZoomIn,
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import { useModeStore } from '../../src/store/modeStore';
import { useChildStore } from '../../src/store/childStore';
import { getTasks, getTodayCompletions, completeTask } from '../../src/services/taskService';
import { getChild } from '../../src/services/childService';
import { useDailyRefresh } from '../../src/hooks/useDailyRefresh';
import { COLORS, FONTS, SPACING, RADIUS, CHILD_NIGHT_GRADIENT, SCORE_GRADIENT } from '../../src/constants/theme';
import { APP_ICONS, POINTS_MARK, resolveTaskVisual } from '../../src/constants/icons';
import { getAnimalVisual } from '../../src/constants/oceanAnimals';
import {
  getCollectionProgress,
  checkAnyNewUnlock,
  getCreatureChapter,
} from '../../src/constants/collectibles';
import { notifyError } from '../../src/utils/dialog';
import { Database } from '../../src/services/supabase';
import UnlockModal from '../../src/components/child/UnlockModal';
import { IntroMovie } from '../../src/components/child/IntroMovie';
import { buildOceanDossier } from '../../src/components/child/AnimalDossier';
import { buildDinoDossier } from '../../src/components/child/DinosaurDossier';
import StarField from '../../src/components/common/StarField';
import VisualIcon from '../../src/components/common/VisualIcon';
import { AnimatedNumber } from '../../src/components/child/animations/AnimatedNumber';
import { GlowProgress } from '../../src/components/child/animations/GlowProgress';
import { FlyingStars, type StarBurst } from '../../src/components/child/animations/FlyingStars';

type Task = Database['tasks'];

// 任务卡片彩色图标背景
const ICON_COLORS = [
  '#FF6B6B', '#FFB347', '#FFD93D', '#6EE7B7',
  '#A78BFA', '#F472B6', '#7C5CFC', '#55EFC4',
];

/** 测量视图相对窗口的位置，用于计算星星飞行的起点 / 终点 */
function measure(el: View | null): Promise<{ x: number; y: number; w: number; h: number } | null> {
  return new Promise((resolve) => {
    if (!el) {
      resolve(null);
      return;
    }
    el.measureInWindow((x, y, w, h) => resolve({ x, y, w, h }));
  });
}

interface TaskCardProps {
  task: Task;
  index: number;
  done: boolean;
  iconBg: string;
  onComplete: (task: Task) => void;
  measureRef: (el: View | null) => void;
}

/**
 * 单张任务卡片：
 * - 入场用 FadeInDown 逐张错峰滑入；
 * - 点击时先做一次弹性缩放（即时手感反馈），再触发上层的星星飞行动画；
 * - measureRef 把卡片宿主视图登记给父级，供 FlyingStars 计算飞行起点。
 */
function TaskCard({ task, index, done, iconBg, onComplete, measureRef }: TaskCardProps) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    if (done) return;
    scale.value = withSequence(
      withTiming(0.92, { duration: 90 }),
      withSpring(1, { damping: 8, stiffness: 300 })
    );
    onComplete(task);
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(Math.min(index * 70, 350)).springify().damping(15)}
      style={animatedStyle}
    >
      <TouchableOpacity
        onPress={handlePress}
        disabled={done}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={done ? `${task.name} 已完成` : `完成 ${task.name}，获得 ${task.points} 颗星星`}
      >
        <View
          ref={measureRef}
          collapsable={false}
          style={[styles.taskCard, done ? styles.taskCardDone : null]}
        >
          {/* 圆形彩色图标 */}
          <View style={[styles.taskIconWrap, { backgroundColor: done ? 'rgba(110,231,183,0.3)' : iconBg + '33' }]}>
            {done ? (
              <Ionicons name={APP_ICONS.check} size={26} color={COLORS.success} />
            ) : (
              <VisualIcon spec={resolveTaskVisual(task.name, task.icon)} size={26} color={iconBg} />
            )}
          </View>
          <View style={styles.taskContent}>
            <Text style={[styles.taskName, done ? styles.taskNameDone : null]}>{task.name}</Text>
            <Text style={[styles.taskPoints, done ? styles.taskPointsDone : null]}>
              +{task.points} {POINTS_MARK}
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
}

export default function ChildTaskScreen() {
  const { selectedChild } = useModeStore();
  const { updateChild } = useChildStore();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [childPoints, setChildPoints] = useState({ total: 0, current: 0 });
  const [refreshing, setRefreshing] = useState(false);
  const [unlockAnimal, setUnlockAnimal] = useState<any>(null);
  /** 解锁后选择「看介绍」时，单独弹 10 秒短片 */
  const [introAnimal, setIntroAnimal] = useState<any>(null);
  // 星星飞行特效：完成任务后从卡片飞向积分卡
  const [burst, setBurst] = useState<StarBurst | null>(null);

  const containerRef = useRef<View>(null);
  const pointsCardRef = useRef<View>(null);
  const taskCardRefs = useRef<Record<string, View | null>>({});
  // 星星落地后再提交的积分 / 解锁数据（让「数字滚动」发生在「星星到达」之后）
  const pendingRef = useRef<{ points: { total: number; current: number }; unlock: any } | null>(null);
  // 拉取序号：跨天刷新、回到前台刷新、下拉刷新可能重叠，只认最新一次结果
  const loadSeqRef = useRef(0);

  async function loadData() {
    if (!selectedChild) return;
    const seq = ++loadSeqRef.current;
    try {
      const [tasksData, completedData, childData] = await Promise.all([
        getTasks(selectedChild.id),
        getTodayCompletions(selectedChild.id),
        getChild(selectedChild.id),
      ]);
      // 已有更新的请求在途，丢弃本次过期响应，避免覆盖刚完成的乐观状态
      if (seq !== loadSeqRef.current) return;
      setTasks(tasksData.filter((t) => t.is_active));
      setCompletedIds(completedData);
      setChildPoints({ total: childData.total_points, current: childData.current_points });
      updateChild(selectedChild.id, childData);
    } catch (e: any) {
      console.error('[ChildTask] loadData error:', e);
    }
  }

  useEffect(() => { loadData(); }, [selectedChild]);

  // 跨天自动刷新：本地零点 / 回到前台时重新拉取「今日完成」与积分，
  // 避免平板长期停留在儿童模式时，UI 仍显示昨天的完成状态。
  const todayKey = useDailyRefresh(loadData, !!selectedChild);

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  // 用 useCallback 包裹：引用稳定，配合 memo 卡片避免每次渲染重建
  const handleCompleteTask = useCallback(async (task: Task) => {
    if (!selectedChild) return;
    if (completedIds.includes(task.id)) return;

    const prevTotal = childPoints.total;

    try {
      await completeTask(task.id, selectedChild.id);
      const newTotal = prevTotal + task.points;
      const newCurrent = childPoints.current + task.points;

      // 卡片立即标记完成（手感即时），全局 store 同步更新保证数据一致
      setCompletedIds((prev) => [...prev, task.id]);
      updateChild(selectedChild.id, { total_points: newTotal, current_points: newCurrent });

      // 跨篇章检查：既可能是海洋动物，也可能是恐龙
      const newAnimal = checkAnyNewUnlock(prevTotal, newTotal);

      // 测量任务卡与积分卡位置，点燃星星飞行动画；
      // 积分数字与解锁弹窗推迟到星星落地后再呈现，形成「打卡→星星飞→数字涨→解锁」的节奏。
      const [cardBox, pointsBox, containerBox] = await Promise.all([
        measure(taskCardRefs.current[task.id]),
        measure(pointsCardRef.current),
        measure(containerRef.current),
      ]);

      if (cardBox && pointsBox && containerBox) {
        pendingRef.current = { points: { total: newTotal, current: newCurrent }, unlock: newAnimal };
        setBurst({
          id: Date.now(),
          fromX: cardBox.x - containerBox.x + cardBox.w / 2,
          fromY: cardBox.y - containerBox.y + cardBox.h / 2,
          toX: pointsBox.x - containerBox.x + pointsBox.w / 2,
          toY: pointsBox.y - containerBox.y + pointsBox.h / 2,
          count: Math.min(9, 4 + Math.round(task.points / 4)),
        });
      } else {
        // 测量失败兜底：直接提交，不阻塞奖励
        setChildPoints({ total: newTotal, current: newCurrent });
        if (newAnimal) setTimeout(() => setUnlockAnimal(newAnimal), 400);
      }
    } catch (e: any) {
      // 重复打卡（服务端"今天已经打过卡啦"异常，或 23505 唯一约束兜底）：同步本地已完成状态
      if (
        e.message?.includes('已经打过卡') ||
        e.message?.includes('unique') ||
        e.message?.includes('duplicate key')
      ) {
        setCompletedIds((prev) => [...prev, task.id]);
      } else {
        notifyError(e.message ?? '请稍后重试', '哎呀');
      }
    }
  }, [selectedChild, completedIds, childPoints, updateChild]);

  // 星星落地：数字开始滚动，随后（若解锁）弹出新朋友庆祝
  const handleBurstFinished = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (pending) {
      setChildPoints(pending.points);
      if (pending.unlock) {
        const animal = pending.unlock;
        setTimeout(() => setUnlockAnimal(animal), 500);
      }
    }
    // 让带延迟的尾星也飞完再移除覆盖层，避免被截断
    setTimeout(() => setBurst(null), 400);
  }, []);

  const completedCount = tasks.filter((t) => completedIds.includes(t.id)).length;
  // 全局进度：海洋集齐后自动指向恐龙，进度条不会突然消失
  const { next: nextCreature, progressToNext } = getCollectionProgress(childPoints.total);
  const allDone = completedCount === tasks.length && tasks.length > 0;

  // 日期文案由跨天刷新返回的 key 驱动，零点后与新数据同步更新
  const today = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return new Date(y, m - 1, d);
  }, [todayKey]);
  const dateStr = `${today.getMonth() + 1}月${today.getDate()}日`;
  const weekDays = ['日', '一', '二', '三', '四', '五', '六'];
  const dateDisplay = `${dateStr} 周${weekDays[today.getDay()]}`;

  const encouragements = ['加油哦！💪', '你是最棒的！🌟', '每天进步一点点！', '继续坚持！🎯'];
  const encourage = encouragements[today.getDate() % encouragements.length];

  // 解锁后点「看介绍」时，把收集物数据转成短片所需的分镜数据
  const introDossier = useMemo(() => {
    if (!introAnimal) return null;
    return getCreatureChapter(introAnimal.id) === 'dino'
      ? buildDinoDossier(introAnimal.id, true)
      : buildOceanDossier(introAnimal.id, true);
  }, [introAnimal]);

  if (!selectedChild) {
    return (
      <LinearGradient colors={CHILD_NIGHT_GRADIENT.colors as [string, string, string]} style={styles.center}>
        <Ionicons name={APP_ICONS.info} size={28} color="rgba(255,255,255,0.8)" />
        <Text style={styles.noChild}>请先在家长模式选择小朋友</Text>
      </LinearGradient>
    );
  }

  return (
    <View style={styles.container} ref={containerRef} collapsable={false}>
      {/* 星空背景渐变 */}
      <LinearGradient
        colors={CHILD_NIGHT_GRADIENT.colors as [string, string, string]}
        style={StyleSheet.absoluteFill}
      />
      {/* 星星粒子 */}
      <StarField />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor="#A78BFA"
          />
        }
      >
        {/* 积分展示卡片 - 粉紫渐变 */}
        <LinearGradient
          colors={SCORE_GRADIENT.colors as [string, string, string]}
          start={SCORE_GRADIENT.start}
          end={SCORE_GRADIENT.end}
          style={styles.pointsCard}
        >
          <View style={styles.dateRow}>
            <Ionicons name={APP_ICONS.calendar} size={13} color="rgba(255,255,255,0.9)" />
            <Text style={styles.dateText}>{dateDisplay}</Text>
          </View>
          <View style={styles.starsRow} ref={pointsCardRef} collapsable={false}>
            <Text style={styles.starIcon}>{POINTS_MARK}</Text>
            <AnimatedNumber value={childPoints.current} style={styles.pointsValue} duration={700} />
          </View>
          <Text style={styles.pointsLabel}>我的星星</Text>
          <View style={styles.pointsDetail}>
            <Text style={styles.detailText}>累计 {childPoints.total} 颗 · {encourage}</Text>
          </View>
        </LinearGradient>

        {/* 下一个收集物进度（海洋集齐后自动指向恐龙） */}
        {nextCreature && (
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <View style={styles.nextAnimalInfo}>
                <VisualIcon spec={getAnimalVisual(nextCreature)} size={34} />
                <View>
                  <Text style={styles.nextAnimalName}>下一个朋友</Text>
                  <Text style={styles.nextAnimalLabel}>{nextCreature.name}</Text>
                </View>
              </View>
              <Text style={styles.progressPct}>{progressToNext}%</Text>
            </View>
            <GlowProgress
              progress={progressToNext / 100}
              height={12}
              color="#7C5CFC"
              trackColor="rgba(255,255,255,0.15)"
            />
            <Text style={styles.progressHint}>
              还需 {Math.max(0, nextCreature.unlockPoints - childPoints.total)} 颗星就能见到{' '}
              {nextCreature.name} 啦！
            </Text>
          </View>
        )}

        {/* 今日任务标题 */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>今日任务</Text>
          <View style={styles.taskCounter}>
            <Text style={styles.counterText}>{completedCount}/{tasks.length}</Text>
          </View>
        </View>

        {/* 全部完成庆祝 */}
        {allDone && (
          <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.allDoneCard}>
            <Ionicons name={APP_ICONS.checkDone} size={40} color={COLORS.accent} />
            <Text style={styles.allDoneTitle}>太棒啦！全部完成！</Text>
            <Text style={styles.allDoneDesc}>你是今天的小超人！</Text>
          </Animated.View>
        )}

        {/* 任务列表 */}
        {tasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Ionicons name={APP_ICONS.tabStar} size={44} color={COLORS.accent} />
            <Text style={styles.emptyText}>爸爸妈妈还没设置任务哦</Text>
            <Text style={styles.emptyDesc}>让他们帮你添加一些有趣的事情吧！</Text>
          </View>
        ) : (
          tasks.map((task, index) => (
            <TaskCard
              key={task.id}
              task={task}
              index={index}
              done={completedIds.includes(task.id)}
              iconBg={ICON_COLORS[index % ICON_COLORS.length]}
              onComplete={handleCompleteTask}
              measureRef={(el) => { taskCardRefs.current[task.id] = el; }}
            />
          ))
        )}
        <View style={{ height: SPACING.xxl }} />
      </ScrollView>

      {/* 星星飞行覆盖层：完成任务后星星从卡片飞向积分卡（不拦截触摸） */}
      <FlyingStars burst={burst} onFinished={handleBurstFinished} />

      <UnlockModal
        visible={!!unlockAnimal}
        animal={unlockAnimal}
        onClose={() => setUnlockAnimal(null)}
        onWatchIntro={() => {
          const animal = unlockAnimal;
          setUnlockAnimal(null);
          if (animal) {
            // 等解锁弹窗收起再打开短片，避免 Android 上两个 Modal 重叠
            setTimeout(() => setIntroAnimal(animal), 320);
          }
        }}
      />

      {/* 解锁后可选的 10 秒图鉴短片 */}
      <IntroMovie dossier={introDossier} onClose={() => setIntroAnimal(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: SPACING.md },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: SPACING.sm },
  noChild: { color: 'rgba(255,255,255,0.8)', fontSize: FONTS.regular },

  // 积分卡片
  pointsCard: {
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    shadowColor: '#7C5CFC',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    marginBottom: SPACING.sm,
  },
  dateText: { fontSize: FONTS.tiny, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  starsRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  // 货币符号用文字星形 ★（可着色、全平台一致），不再用彩色 emoji ⭐
  starIcon: { fontSize: 40, color: COLORS.accent, marginRight: SPACING.sm },
  pointsValue: { fontSize: FONTS.display, fontWeight: '800', color: '#FFFFFF' },
  pointsLabel: { fontSize: FONTS.regular, color: 'rgba(255,255,255,0.95)', fontWeight: '700' },
  pointsDetail: { marginTop: SPACING.sm },
  detailText: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.8)' },

  // 进度卡片（玻璃态）
  progressSection: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  nextAnimalInfo: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  nextAnimalEmoji: { fontSize: 36 },
  nextAnimalName: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.6)' },
  nextAnimalLabel: { fontSize: FONTS.regular, fontWeight: '700', color: '#FFFFFF' },
  progressPct: { fontSize: FONTS.large, fontWeight: '800', color: COLORS.accent },
  progressHint: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.7)', textAlign: 'center' },

  // 任务标题
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONTS.large, fontWeight: '700', color: '#FFFFFF' },
  taskCounter: {
    backgroundColor: 'rgba(167,139,250,0.3)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(167,139,250,0.5)',
  },
  counterText: { fontSize: FONTS.small, fontWeight: '700', color: '#A78BFA' },

  // 全部完成
  allDoneCard: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    alignItems: 'center',
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: 'rgba(255,215,0,0.4)',
  },
  allDoneEmoji: { fontSize: 48, marginBottom: SPACING.sm },
  allDoneTitle: { fontSize: FONTS.large, fontWeight: '800', color: '#FFD93D' },
  allDoneDesc: { fontSize: FONTS.regular, color: 'rgba(255,255,255,0.8)', marginTop: 4 },

  // 空状态
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl },
  emptyEmoji: { fontSize: 60, marginBottom: SPACING.sm },
  emptyText: { fontSize: FONTS.regular, fontWeight: '600', color: '#FFFFFF' },
  emptyDesc: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.6)', marginTop: 4 },

  // 任务卡片（玻璃态）
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  taskCardDone: {
    backgroundColor: 'rgba(110,231,183,0.12)',
    borderColor: 'rgba(110,231,183,0.3)',
  },
  taskIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  taskIcon: { fontSize: 28 },
  taskContent: { flex: 1 },
  taskName: { fontSize: FONTS.regular, fontWeight: '600', color: '#FFFFFF' },
  taskNameDone: { color: 'rgba(255,255,255,0.5)' },
  taskPoints: { fontSize: FONTS.small, fontWeight: '700', color: COLORS.accent, marginTop: 2 },
  taskPointsDone: { color: COLORS.success },
  doneBadge: {
    backgroundColor: 'rgba(110,231,183,0.25)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: 'rgba(110,231,183,0.4)',
  },
  doneBadgeText: { fontSize: FONTS.small, fontWeight: '700', color: '#6EE7B7' },
});
