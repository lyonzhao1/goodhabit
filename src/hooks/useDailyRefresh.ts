import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { getLocalToday } from '../services/taskService';

// 兜底巡检周期：只做一次本地日期字符串比较，不产生网络请求，
// 用于覆盖系统时间/时区被手动修改、以及定时器漂移等异常情况。
const DAY_CHECK_INTERVAL_MS = 30_000;

/**
 * 跨天自动刷新。
 *
 * 背景：儿童端的「今日已完成」状态是在页面挂载时从服务端取一次的。
 * 平板常年停留在儿童模式时组件不会重新挂载，跨过 00:00 后 UI 仍显示
 * 昨天的完成状态（任务卡片被禁用、计数停在满格），但服务端按日期去重，
 * 积分本身是正常累加的。这里补上时间维度的刷新触发。
 *
 * 触发条件（三条互补）：
 *  1. 本地时区零点：精确安排到下一个 00:00:01 触发一次，保证跨天即时重置；
 *  2. 回到前台：后台/锁屏期间 JS 定时器会被系统挂起，AppState 变为 active
 *     时立即校验日期并补一次拉取；
 *  3. 30s 兜底轮询：仅比较日期字符串，应对手动改时间/时区或定时器漂移。
 *
 * 刷新动作只重新拉取服务端数据（任务 / 今日完成 / 积分），
 * 不改动任何积分计算逻辑，因此不会造成重复加分。
 *
 * @param onRefresh 需要执行的重新加载逻辑（应为幂等的拉取操作）
 * @param enabled   是否启用（例如尚未选中孩子时传 false）
 * @returns 当前本地日期 YYYY-MM-DD，跨天时会更新，可用于驱动日期文案渲染
 */
export function useDailyRefresh(onRefresh: () => void, enabled = true): string {
  const [today, setToday] = useState(getLocalToday);
  const todayRef = useRef(today);
  const onRefreshRef = useRef(onRefresh);

  // 始终保持最新的回调，避免因依赖变化频繁重建定时器
  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (!enabled) return;

    // 重新启用（例如切换了孩子）时以当前日期为准，避免残留旧值
    todayRef.current = getLocalToday();
    setToday(todayRef.current);

    const check = (fromForeground: boolean) => {
      const current = getLocalToday();
      const dayChanged = current !== todayRef.current;

      if (dayChanged) {
        todayRef.current = current;
        setToday(current);
      }

      // 跨天必须重拉；回到前台也补一次，避免后台期间其他设备操作导致状态陈旧
      if (dayChanged || fromForeground) {
        onRefreshRef.current();
      }
    };

    // 1) 精确对齐下一个本地零点（+1s 容错，避开设备时钟抖动）
    let midnightTimer: ReturnType<typeof setTimeout>;
    const scheduleMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
        0
      );
      midnightTimer = setTimeout(() => {
        check(false);
        scheduleMidnight();
      }, Math.max(1000, nextMidnight.getTime() - now.getTime()));
    };
    scheduleMidnight();

    // 2) 前台恢复检查
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') check(true);
    });

    // 3) 兜底巡检
    const interval = setInterval(() => check(false), DAY_CHECK_INTERVAL_MS);

    return () => {
      clearTimeout(midnightTimer);
      clearInterval(interval);
      subscription.remove();
    };
  }, [enabled]);

  return today;
}
