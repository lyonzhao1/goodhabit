import { create } from 'zustand';
import { getPendingRedemptions } from '../services/rewardService';

/**
 * 待确认兑换申请的数量。
 *
 * 抽成 store 是为了让「礼物列表」Tab 的角标能在家长一进入家长模式时
 * 就显示出来（孩子在儿童模式提交申请后，家长不需要主动切到该 Tab
 * 才发现有东西等着处理）。不做轮询，只在关键节点刷新。
 */
interface PendingState {
  count: number;
  setCount: (count: number) => void;
  refresh: (parentId: string | undefined) => Promise<void>;
}

export const usePendingStore = create<PendingState>((set) => ({
  count: 0,
  setCount: (count) => set({ count }),
  refresh: async (parentId) => {
    if (!parentId) {
      set({ count: 0 });
      return;
    }
    try {
      const list = await getPendingRedemptions(parentId);
      set({ count: list.length });
    } catch (e) {
      // 角标不是关键路径：查询失败时静默，避免弹出无意义的报错
      console.warn('[PendingStore] refresh failed:', e);
    }
  },
}));
