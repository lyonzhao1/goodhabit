import Sticker from '../../src/components/common/Sticker';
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
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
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
import { useAuthStore } from '../../src/store/authStore';
import { completeTask } from '../../src/services/taskService';
import {
  fetchChildDashboard,
  readDashboardCache,
  patchHomeCacheAfterComplete,
  type ChildDashboard,
} from '../../src/services/dashboardService';
import { useDailyRefresh } from '../../src/hooks/useDailyRefresh';
import { COLORS, FONTS, SPACING, RADIUS, CHILD_NIGHT_GRADIENT, SCORE_GRADIENT, hexToRgba } from '../../src/constants/theme';
import { APP_ICONS, POINTS_MARK, resolveTaskVisual } from '../../src/constants/icons';
import { getAnimalVisual } from '../../src/constants/oceanAnimals';
import {
  getCollectionProgress,
  checkAnyNewUnlock,
  getCreatureChapter,
} from '../../src/constants/collectibles';
import { notifyError } from '../../src/utils/dialog';
import { speakPraise } from '../../src/utils/praise';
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
  '#83E6CB', '#F472B6', '#13796F', '#55EFC4',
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
  // 图标类别色优先（同类任务同色），无类别色时才用轮换色
  const visual = resolveTaskVisual(task.name, task.icon);
  const tint = visual.tint ?? iconBg;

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
          {/* 圆形彩色图标（类别色芯片） */}
          <View style={[styles.taskIconWrap, { backgroundColor: done ? 'rgba(110,231,183,0.3)' : hexToRgba(tint, 0.22) }]}>
            {done ? (
              <Ionicons name={APP_ICONS.check} size={26} color={COLORS.success} />
            ) : (
              <VisualIcon spec={visual} size={40} color={tint} />
            )}
          </View>
          <View style={styles.taskContent}>
            <Text style={[styles.taskName, done ? styles.taskNameDone : null]}>{task.name}</Text>
            <Text style={[styles.taskPoints, done ? styles.taskPointsDone : null]}>
              +{task.points} {POINTS_MARK}
            </Text>
          </View>
          {!done && <View style={styles.checkRing} />}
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
  const [streak, setStreak] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [unlockAnimal, setUnlockAnimal] = useState<any>(null);
  /** 解锁后选择「看介绍」时，单独弹 10 秒短片 */
  const [introAnimal, setIntroAnimal] = useState<any>(null);
  // 星星飞行特效：完成任务后从卡片飞向积分卡
  const [burst, setBurst] = useState<StarBurst | null>(null);

  const containerRef = useRef<View>(null);
  const pointsCardRef = useRef<View>(null);
  const taskCardRefs = useRef<Record<string, View | null>>({});
  // 权威积分镜像：多次打卡的服务端确认可能乱序返回，累加一律以它为基准
  const pointsRef = useRef({ total: 0, current: 0 });
  // 在途的乐观打卡（taskId → 分值）：后台校验返回时不能把它们的完成状态冲掉
  const optimisticRef = useRef<Map<string, number>>(new Map());
  // 已被后台校验「补偿进镜像」的打卡：commit 时不能再加一次，防双倍累加
  const compensatedRef = useRef<Set<string>>(new Set());
  // 加载失败且无数据：显示「网络不好+重试」，而不是误导性的「没有任务」
  const [loadFailed, setLoadFailed] = useState(false);
  // 等「星星落地」再执行的提交函数（让数字滚动发生在星星到达之后）
  const pendingCommitsRef = useRef<(() => void)[]>([]);
  // 拉取序号：跨天刷新、回到前台刷新、下拉刷新可能重叠，只认最新一次结果
  const loadSeqRef = useRef(0);

  /** 渲染一份面板数据；在途乐观打卡的状态与积分合并进来，避免被旧快照冲掉 */
  function applyDashboard(d: ChildDashboard) {
    if (!selectedChild) return;
    const completed = new Set(d.completed_today);
    let total = d.child.total_points;
    let current = d.child.current_points;
    optimisticRef.current.forEach((pts, id) => {
      if (completed.has(id)) {
        optimisticRef.current.delete(id); // 服务端已包含，不再需要本地补偿
      } else {
        completed.add(id);
        total += pts;
        current += pts;
        compensatedRef.current.add(id);
      }
    });
    setLoadFailed(false);
    setTasks(d.tasks.filter((t) => t.is_active));
    setCompletedIds([...completed]);
    pointsRef.current = { total, current };
    setChildPoints(pointsRef.current);
    if (typeof d.streak === 'number') setStreak(d.streak);
    updateChild(selectedChild.id, d.child);
  }

  async function loadData() {
    // 未登录不拉数据：启动时旧会话可能正在清理，抢跑只会产生无意义的报错
    if (!selectedChild || !useAuthStore.getState().session) return;
    const seq = ++loadSeqRef.current;
    // 1) 缓存秒开：先渲染上次本地数据，零网络等待
    const cached = await readDashboardCache(selectedChild.id);
    if (cached && seq === loadSeqRef.current) applyDashboard(cached);
    // 2) 后台校验：单请求取齐全部数据（原来要 3 个请求）
    try {
      const fresh = await fetchChildDashboard(selectedChild.id);
      // 已有更新的请求在途，丢弃本次过期响应
      if (seq !== loadSeqRef.current) return;
      applyDashboard(fresh);
    } catch (e: any) {
      console.error('[ChildTask] loadData error:', e);
      setLoadFailed(true);
    }
  }

  /** 立即执行所有等待中的提交（新一轮星星飞行点燃前 / 飞行结束时调用） */
  function flushPendingCommits() {
    const pending = pendingCommitsRef.current;
    pendingCommitsRef.current = [];
    pending.forEach((c) => void c());
  }

  // 登录状态就绪后再加载（会话恢复/重新登录都会触发）
  const sessionUserId = useAuthStore((s) => s.session?.user?.id);
  useEffect(() => { loadData(); }, [selectedChild, sessionUserId]);

  // 跨天自动刷新：本地零点 / 回到前台时重新拉取「今日完成」与积分，
  // 避免平板长期停留在儿童模式时，UI 仍显示昨天的完成状态。
  const todayKey = useDailyRefresh(loadData, !!selectedChild);

  async function handleRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  // 用 useCallback 包裹：引用稳定，配合 memo 卡片避免每次渲染重建。
  // 乐观更新：点击瞬间卡片就标记完成、星星立即起飞；服务端确认与动画并行，
  // 网络往返（实测 0.8~1.5 秒）被星星飞行完全遮住。失败自动回滚，积分永远以服务端为准。
  const handleCompleteTask = useCallback((task: Task) => {
    if (!selectedChild) return;
    if (completedIds.includes(task.id)) return;
    const childId = selectedChild.id;

    setCompletedIds((prev) => [...prev, task.id]);
    optimisticRef.current.set(task.id, task.points);

    // 服务端确认立即发出，不等动画
    const confirmation = completeTask(task.id, childId).then(
      (r) => ({ ok: true as const, points: r.points, streak: r.streak, bonus: r.bonus }),
      (e) => ({ ok: false as const, error: e })
    );

    // 星星落地后执行：提交积分 / 触发解锁，或失败回滚
    const commit = async () => {
      const res = await confirmation;
      optimisticRef.current.delete(task.id);
      const compensated = compensatedRef.current.delete(task.id);
      if (res.ok) {
        const bonus = res.bonus ?? 0;
        const gain = res.points + bonus;
        // 后台校验若已把这次任务分补进镜像，这里就不再累加任务分（防双倍）；
        // 满 7 天加成 bonus 只有提交时才知道，始终累加
        const newTotal = (compensated
          ? pointsRef.current.total
          : pointsRef.current.total + res.points) + bonus;
        const prevTotal = newTotal - gain;
        pointsRef.current = {
          total: newTotal,
          current: (compensated
            ? pointsRef.current.current
            : pointsRef.current.current + res.points) + bonus,
        };
        setChildPoints(pointsRef.current);
        if (typeof res.streak === 'number') setStreak(res.streak);
        updateChild(childId, {
          total_points: pointsRef.current.total,
          current_points: pointsRef.current.current,
        });
        void patchHomeCacheAfterComplete(childId, task.id, gain);
        // 语音奖励：不识字的孩子靠听获得成就感（无声设备静默降级）
        speakPraise(
          bonus > 0
            ? `太厉害啦！连续打卡${res.streak}天，额外奖励${bonus}颗星！`
            : `真棒！${task.name}完成，加${res.points}颗星！`
        );
        // 跨篇章检查：既可能是海洋动物，也可能是恐龙
        const newAnimal = checkAnyNewUnlock(prevTotal, pointsRef.current.total);
        if (newAnimal) setTimeout(() => setUnlockAnimal(newAnimal), 400);
      } else {
        const msg = res.error?.message ?? '';
        if (
          msg.includes('已经打过卡') ||
          msg.includes('unique') ||
          msg.includes('duplicate key')
        ) {
          // 重复打卡：服务端已有记录，保留完成状态并拉一次最新数据对齐积分
          setCompletedIds((prev) => (prev.includes(task.id) ? prev : [...prev, task.id]));
          void loadData();
        } else {
          // 失败回滚：卡片恢复可点，提示原因
          setCompletedIds((prev) => prev.filter((id) => id !== task.id));
          notifyError(msg || '请稍后重试', '哎呀');
        }
      }
    };

    // 测量任务卡与积分卡位置，点燃星星飞行动画；
    // 积分数字与解锁弹窗推迟到星星落地后再呈现，形成「打卡→星星飞→数字涨→解锁」的节奏。
    void (async () => {
      const [cardBox, pointsBox, containerBox] = await Promise.all([
        measure(taskCardRefs.current[task.id]),
        measure(pointsCardRef.current),
        measure(containerRef.current),
      ]);
      if (cardBox && pointsBox && containerBox) {
        // 上一轮飞行还没落地就点了新任务：先提交旧数据，避免被覆盖丢失
        flushPendingCommits();
        pendingCommitsRef.current.push(commit);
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
        void commit();
      }
    })();
  }, [selectedChild, completedIds, updateChild]);

  // 星星落地：提交积分（数字开始滚动），随后（若解锁）弹出新朋友庆祝
  const handleBurstFinished = useCallback(() => {
    flushPendingCommits();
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
            tintColor="#83E6CB"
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
          <View style={styles.dateRowWrap}>
            <View style={styles.dateRow}>
              <Ionicons name={APP_ICONS.calendar} size={13} color="rgba(255,255,255,0.9)" />
              <Text style={styles.dateText}>{dateDisplay}</Text>
            </View>
            {streak > 0 && (
              <View style={styles.streakChip}>
                <MaterialCommunityIcons name="fire" size={14} color="#FFB347" />
                <Text style={styles.streakText}>连续 {streak} 天</Text>
              </View>
            )}
          </View>
          <View style={styles.starsRow} ref={pointsCardRef} collapsable={false}>
            <Sticker id="star" size={48} />
            <AnimatedNumber value={childPoints.current} style={styles.pointsValue} duration={700} />
          </View>
          <Text style={styles.pointsLabel}>我的星星</Text>
          <View style={styles.pointsDetail}>
            <Text style={styles.detailText}>累计 {childPoints.total} 颗</Text>
          </View>
        </LinearGradient>

        {/* 下一个收集物进度（海洋集齐后自动指向恐龙） */}
        {nextCreature && (
          <View style={styles.progressSection}>
            <View style={styles.progressHeader}>
              <View style={styles.nextAnimalInfo}>
                <VisualIcon spec={getAnimalVisual(nextCreature)} size={52} />
                <View>
                  <Text style={styles.nextAnimalName}>下一位朋友</Text>
                  <Text style={styles.nextAnimalLabel}>{nextCreature.name}</Text>
                </View>
              </View>
              <Text style={styles.progressPct}>{progressToNext}%</Text>
            </View>
            <GlowProgress
              progress={progressToNext / 100}
              height={12}
              color="#FFCC65"
              trackColor="rgba(255,255,255,0.15)"
            />
            <Text style={styles.progressHint}>
              还需 {Math.max(0, nextCreature.unlockPoints - childPoints.total)} 颗星就能见到{' '}
              {nextCreature.name} 啦！
            </Text>
          </View>
        )}

        {/* 终局：38 位朋友集齐后不再「无事可做」，给出新目标 */}
        {!nextCreature && (
          <View style={styles.endgameCard}>
            <MaterialCommunityIcons name="trophy" size={34} color="#FFD93D" />
            <Text style={styles.endgameTitle}>38 位朋友全部集齐！</Text>
            <Text style={styles.endgameDesc}>
              你是超级探险家！接下来挑战：连续打卡 7 天拿加成、
              {'\n'}把星星攒到下一个千星里程碑。
            </Text>
            <View style={styles.milestoneRow}>
              {[1000, 2000, 3000, 4000, 5000, 6000].map((m) => (
                <View
                  key={m}
                  style={[styles.milestone, childPoints.total >= m && styles.milestoneReached]}
                >
                  <MaterialCommunityIcons
                    name="medal"
                    size={16}
                    color={childPoints.total >= m ? '#FFD93D' : 'rgba(255,255,255,0.35)'}
                  />
                  <Text
                    style={[styles.milestoneText, childPoints.total >= m && styles.milestoneTextReached]}
                  >
                    {m / 1000}千
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* 今天的小事标题 */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>今天的小事</Text>
          <View style={styles.taskCounter}>
            <Text style={styles.counterText}>{completedCount}/{tasks.length}</Text>
          </View>
        </View>

        {/* 全部完成庆祝 */}
        {allDone && (
          <Animated.View entering={ZoomIn.springify().damping(12)} style={styles.allDoneCard}>
            <Ionicons name={APP_ICONS.checkDone} size={40} color={COLORS.accent} />
            <Text style={styles.allDoneTitle}>今天的小事都做完啦！</Text>
            <Text style={styles.allDoneDesc}>挑一件最喜欢的，讲给家人听吧。</Text>
          </Animated.View>
        )}

        {/* 加载失败且无数据：说人话 + 重试入口，不误导成「没有任务」 */}
        {loadFailed && tasks.length === 0 && (
          <View style={styles.emptyCard}>
            <Ionicons name={APP_ICONS.alert} size={40} color={COLORS.warning} />
            <Text style={styles.emptyText}>网络有点慢，任务没取到</Text>
            <Text style={styles.emptyDesc}>检查一下网络，点下面再试一次</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadData} accessibilityRole="button">
              <Ionicons name={APP_ICONS.refresh} size={16} color="#FFFFFF" />
              <Text style={styles.retryBtnText}>重试</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 任务列表 */}
        {tasks.length === 0 && !loadFailed ? (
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

      {/* 解锁后可选的 图鉴短片 */}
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
    padding: SPACING.md,
    alignItems: 'center',
    marginBottom: SPACING.md,
    shadowColor: '#13796F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 8,
  },
  dateRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginBottom: SPACING.sm,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  streakChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,179,71,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,179,71,0.5)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  streakText: { fontSize: FONTS.tiny, color: '#FFD93D', fontWeight: '800' },
  // 终局卡片
  endgameCard: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,215,0,0.12)',
    borderRadius: RADIUS.xl,
    borderWidth: 2,
    borderColor: 'rgba(255,215,0,0.4)',
    padding: SPACING.md,
    marginBottom: SPACING.md,
    gap: 6,
  },
  endgameTitle: { fontSize: FONTS.large, fontWeight: '900', color: '#FFD93D' },
  endgameDesc: {
    fontSize: FONTS.small,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    lineHeight: 22,
  },
  milestoneRow: { flexDirection: 'row', gap: SPACING.xs, marginTop: SPACING.xs, flexWrap: 'wrap', justifyContent: 'center' },
  milestone: {
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  milestoneReached: { backgroundColor: 'rgba(255,215,0,0.2)' },
  milestoneText: { fontSize: 11, color: 'rgba(255,255,255,0.4)', fontWeight: '700' },
  milestoneTextReached: { color: '#FFD93D' },
  dateText: { fontSize: FONTS.tiny, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
  starsRow: { gap: 8, flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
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
  progressHint: { marginTop: 6, fontSize: FONTS.small, color: 'rgba(255,255,255,0.7)', textAlign: 'center' },

  // 任务标题
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  sectionTitle: { fontSize: FONTS.large, fontWeight: '700', color: '#FFFFFF' },
  taskCounter: {
    backgroundColor: 'rgba(134,228,204,0.3)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(134,228,204,0.5)',
  },
  counterText: { fontSize: FONTS.small, fontWeight: '700', color: '#83E6CB' },

  // 全部完成
  allDoneCard: {
    backgroundColor: 'rgba(255,215,0,0.15)',
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    alignItems: 'center',
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: 'rgba(255,215,0,0.4)',
  },
  allDoneEmoji: { fontSize: 48, marginBottom: SPACING.sm },
  allDoneTitle: { fontSize: FONTS.large, fontWeight: '800', color: '#FFD93D' },
  allDoneDesc: { fontSize: FONTS.regular, color: 'rgba(255,255,255,0.8)', marginTop: 4 },

  // 空状态
  emptyCard: { alignItems: 'center', paddingVertical: SPACING.xxl, gap: 4 },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: SPACING.sm,
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.sm + 2,
    borderRadius: RADIUS.full,
  },
  retryBtnText: { color: '#FFFFFF', fontSize: FONTS.small, fontWeight: '800' },
  emptyEmoji: { fontSize: 60, marginBottom: SPACING.sm },
  emptyText: { fontSize: FONTS.regular, fontWeight: '600', color: '#FFFFFF' },
  emptyDesc: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.6)', marginTop: 4 },

  // 任务卡片（玻璃态）
  checkRing: { width: 30, height: 30, borderRadius: 15, borderWidth: 3, borderColor: '#8DBEB1' },
  taskCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFAEE',
    borderRadius: RADIUS.xl,
    padding: 12,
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
  taskName: { fontSize: FONTS.regular, fontWeight: '800', color: '#163F46' },
  taskNameDone: { color: 'rgba(255,255,255,0.5)' },
  taskPoints: { fontSize: FONTS.small, fontWeight: '700', color: '#A75414', marginTop: 2 },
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
