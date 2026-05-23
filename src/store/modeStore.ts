import { create } from 'zustand';
import { Database } from '../services/supabase';

type Child = Database['children'];

// 应用模式
type AppMode = 'parent' | 'child';

interface ModeState {
  mode: AppMode;
  selectedChild: Child | null;    // 当前儿童模式选中的孩子
  pinVerified: boolean;           // 当前会话中PIN是否已验证

  setMode: (mode: AppMode) => void;
  setSelectedChild: (child: Child | null) => void;
  setPinVerified: (verified: boolean) => void;
  switchToChildMode: (child: Child) => void;
  switchToParentMode: () => void;
}

export const useModeStore = create<ModeState>((set) => ({
  mode: 'parent',
  selectedChild: null,
  pinVerified: false,

  setMode: (mode) => set({ mode }),
  setSelectedChild: (child) => set({ selectedChild: child }),
  setPinVerified: (verified) => set({ pinVerified: verified }),

  switchToChildMode: (child) =>
    set({ mode: 'child', selectedChild: child, pinVerified: true }),

  switchToParentMode: () =>
    set({ mode: 'parent', selectedChild: null, pinVerified: false }),
}));
