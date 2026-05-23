import { create } from 'zustand';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';

interface AuthState {
  session: Session | null;
  user: User | null;
  loading: boolean;
  setSession: (session: Session | null) => void;
  signOut: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  loading: true,
  setSession: (session) => set({ session, user: session?.user ?? null, loading: false }),
  signOut: async () => {
    try {
      await supabase.auth.signOut();
    } catch (e) {
      // Supabase 服务端调用失败也继续清除本地状态
      console.warn('[Auth] signOut server error:', e);
    }
    set({ session: null, user: null, loading: false });
  },
}));
