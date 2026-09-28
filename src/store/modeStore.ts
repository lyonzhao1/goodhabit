import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Database } from '../services/supabase';

type Child = Database['children'];

// 应用模式
type AppMode = 'parent' | 'child';

interface ModeState {
  mode: AppMode;
  selectedChild: Child | null;    // 当前儿童模式选中的孩子

  setMode: (mode: AppMode) => void;
  setSelectedChild: (child: Child | null) => void;
  switchToChildMode: (child: Child) => void;
  switchToParentMode: () => void;
}

// 持久化的字段：当前模式与选中的孩子。
type PersistedModeState = Pick<ModeState, 'mode' | 'selectedChild'>;

export const useModeStore = create<ModeState>()(
  persist<ModeState, [], [], PersistedModeState>(
    (set) => ({
      mode: 'parent',
      selectedChild: null,

      setMode: (mode) => set({ mode }),
      setSelectedChild: (child) => set({ selectedChild: child }),

      // 进入儿童模式：家长本身已登录，直接切换
      switchToChildMode: (child) => set({ mode: 'child', selectedChild: child }),

      // 退出儿童模式：保留 selectedChild，便于家长再次进入时无需重选孩子
      switchToParentMode: () => set({ mode: 'parent' }),
    }),
    {
      name: 'goodhabit-mode',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state): PersistedModeState => ({
        mode: state.mode,
        selectedChild: state.selectedChild,
      }),
    }
  )
);
