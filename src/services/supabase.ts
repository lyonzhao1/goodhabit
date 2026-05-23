import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  Constants.expoConfig?.extra?.supabaseUrl ??
  '';

const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  Constants.expoConfig?.extra?.supabaseAnonKey ??
  '';

if (!supabaseUrl || supabaseUrl === 'https://your-project-id.supabase.co') {
  console.warn('[Supabase] 请在 .env 文件中配置真实的 SUPABASE_URL 和 SUPABASE_ANON_KEY');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// 数据库表类型定义
export type Database = {
  profiles: {
    id: string;
    email: string | null;
    pin_code: string | null;
    created_at: string;
    updated_at: string;
  };
  children: {
    id: string;
    parent_id: string;
    name: string;
    avatar_color: string;
    total_points: number;
    current_points: number;
    created_at: string;
    updated_at: string;
  };
  tasks: {
    id: string;
    child_id: string;
    name: string;
    points: number;
    is_active: boolean;
    sort_order: number;
    created_at: string;
  };
  task_completions: {
    id: string;
    task_id: string;
    child_id: string;
    points: number;
    completed_at: string;
    created_at: string;
  };
  rewards: {
    id: string;
    parent_id: string;
    name: string;
    points_cost: number;
    stock: number;
    is_active: boolean;
    created_at: string;
  };
  reward_redemptions: {
    id: string;
    reward_id: string | null;
    child_id: string;
    reward_name: string;
    points_spent: number;
    status: 'pending' | 'confirmed' | 'cancelled';
    redeemed_at: string;
    confirmed_at: string | null;
  };
  point_adjustments: {
    id: string;
    child_id: string;
    parent_id: string;
    points: number;
    reason: string;
    created_at: string;
  };
};
