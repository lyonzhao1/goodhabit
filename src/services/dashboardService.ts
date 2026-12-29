import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase, Database } from './supabase';
import { getLocalToday, getTasks, getTodayCompletions } from './taskService';
import { getChild } from './childService';
import { getActiveRewardsForChild, getRedemptionHistory } from './rewardService';

/**
 * 儿童端数据面板：一次 RPC 取齐「孩子 + 任务 + 今日完成（+ 礼物 + 兑换历史）」。
 *
 * 为什么合并请求：实测单次 REST 往返约 0.8~1.5 秒（服务器在海外），
 * 原来首页/星愿池各要 3 个请求。合并后一次往返拿全，网络等待直接砍到 1/3。
 *
 * 为什么配缓存：合并后仍要等一次网络。这里用「先展示缓存、后台校验」
 * （stale-while-revalidate）：进页面先渲染上次的本地数据（0 网络等待），
 * 同时后台拉最新数据覆盖。打卡/兑换成功后同步修补缓存，
 * 保证下次秒开看到的就是最新状态。
 *
 * 缓存安全边界：
 * - 只缓存「展示用」数据，积分写入永远走服务端 RPC，缓存不参与任何计算；
 * - 缓存带日期戳，跨天直接作废（「今日完成」状态不能隔日复用）；
 * - 读写全部 try/catch，缓存损坏/不可用时静默降级为纯网络加载。
 */

export interface WeekSummary {
  days: number;
  stars: number;
  redemptions: number;
}

export interface ChildDashboard {
  child: Database['children'];
  tasks: Database['tasks'][];
  completed_today: string[];
  /** 连续打卡天数（迁移 010） */
  streak?: number;
  /** 本周小结（迁移 010） */
  week?: WeekSummary;
  rewards?: Database['rewards'][];
  redemptions?: Database['reward_redemptions'][];
}

interface CachedDashboard extends ChildDashboard {
  cachedDate: string;
}

const cacheKey = (childId: string, includeShop: boolean) =>
  `goodhabit-dashboard:${childId}:${includeShop ? 'shop' : 'home'}`;

/** 读本地缓存（秒开用）。跨天或损坏返回 null */
export async function readDashboardCache(
  childId: string,
  includeShop = false
): Promise<ChildDashboard | null> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(childId, includeShop));
    if (!raw) return null;
    const cached = JSON.parse(raw) as CachedDashboard;
    if (cached.cachedDate !== getLocalToday()) return null;
    return cached;
  } catch {
    return null;
  }
}

async function writeCache(
  childId: string,
  includeShop: boolean,
  data: ChildDashboard
): Promise<void> {
  try {
    const payload: CachedDashboard = { ...data, cachedDate: getLocalToday() };
    await AsyncStorage.setItem(cacheKey(childId, includeShop), JSON.stringify(payload));
  } catch {
    // 缓存写失败不影响主流程
  }
}

/**
 * 过渡兜底：线上库还没执行迁移 007（没有 child_dashboard 函数）时，
 * 退回旧的多请求路径拼装同样的数据。本地预览连线上库、以及 OTA 与迁移
 * 的执行顺序出现意外时，儿童端都不会白屏。迁移装好后此分支不再触发。
 */
async function fetchLegacyDashboard(
  childId: string,
  includeShop: boolean
): Promise<ChildDashboard> {
  const [child, tasks, completed] = await Promise.all([
    getChild(childId),
    getTasks(childId),
    getTodayCompletions(childId),
  ]);
  const dashboard: ChildDashboard = {
    child,
    tasks,
    completed_today: completed,
  };
  if (includeShop) {
    const [rewards, redemptions] = await Promise.all([
      getActiveRewardsForChild(child.parent_id),
      getRedemptionHistory(childId),
    ]);
    dashboard.rewards = rewards;
    dashboard.redemptions = redemptions;
  }
  return dashboard;
}

/** 拉取最新面板数据（单请求），成功后写入缓存 */
export async function fetchChildDashboard(
  childId: string,
  includeShop = false
): Promise<ChildDashboard> {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const { data, error } = await supabase.rpc('child_dashboard', {
    p_child_id: childId,
    p_timezone: tz,
    p_include_shop: includeShop,
  });
  let dashboard: ChildDashboard;
  if (error) {
    // PGRST202 = PostgREST 找不到函数（迁移 007 未执行）
    const notDeployed =
      (error as { code?: string }).code === 'PGRST202' ||
      error.message?.includes('child_dashboard');
    if (!notDeployed) throw error;
    dashboard = await fetchLegacyDashboard(childId, includeShop);
  } else {
    dashboard = data as ChildDashboard;
  }
  // 写缓存不阻塞返回
  void writeCache(childId, includeShop, dashboard);
  return dashboard;
}

/**
 * 打卡成功后修补首页缓存：标记完成 + 加积分。
 * 让下一次「秒开」直接呈现最新状态，而不是等后台校验纠正。
 */
export async function patchHomeCacheAfterComplete(
  childId: string,
  taskId: string,
  points: number
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(childId, false));
    if (!raw) return;
    const cached = JSON.parse(raw) as CachedDashboard;
    if (cached.cachedDate !== getLocalToday()) return;
    // 快照可能已含本次打卡（后台校验先落缓存）：只在缺失时补，避免积分虚增
    if (cached.completed_today.includes(taskId)) return;
    cached.completed_today.push(taskId);
    cached.child.current_points += points;
    cached.child.total_points += points;
    await AsyncStorage.setItem(cacheKey(childId, false), JSON.stringify(cached));
  } catch {
    // 修补失败无所谓，后台校验会覆盖
  }
}

/** 兑换成功后修补星愿池缓存：扣积分 + 库存减一 + 插入兑换记录 */
export async function patchShopCacheAfterRedeem(
  childId: string,
  redemption: Database['reward_redemptions'],
  rewardId: string
): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(cacheKey(childId, true));
    if (!raw) return;
    const cached = JSON.parse(raw) as CachedDashboard;
    if (cached.cachedDate !== getLocalToday()) return;
    cached.child.current_points = Math.max(
      0,
      cached.child.current_points - redemption.points_spent
    );
    cached.redemptions = [redemption, ...(cached.redemptions ?? [])].slice(0, 30);
    const reward = cached.rewards?.find((r) => r.id === rewardId);
    if (reward && reward.stock > 0) reward.stock -= 1;
    await AsyncStorage.setItem(cacheKey(childId, true), JSON.stringify(cached));
    // 首页缓存的可用积分也要同步（两处展示同一个余额）
    const homeRaw = await AsyncStorage.getItem(cacheKey(childId, false));
    if (homeRaw) {
      const home = JSON.parse(homeRaw) as CachedDashboard;
      if (home.cachedDate === getLocalToday()) {
        home.child.current_points = cached.child.current_points;
        await AsyncStorage.setItem(cacheKey(childId, false), JSON.stringify(home));
      }
    }
  } catch {
    // 同上
  }
}