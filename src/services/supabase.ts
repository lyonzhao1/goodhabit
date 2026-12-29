import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { secureSessionStorage } from './secureStorage';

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

// ---------------------------------------------------------------------------
// 会话自愈
//
// Supabase 平台侧存在已知事故：部分刚刷新的 JWT 会被网关拒绝（HTTP 401）。
// 发生时不加处理的话，App 会一直 401，界面停在空数据/白屏，只能手动杀进程重登。
// 这里在数据请求被 401 时主动刷新一次会话并重试；仍然失败则视为会话失效，
// 通知上层（AuthGuard）清理会话并引导重新登录。
// ---------------------------------------------------------------------------
type InvalidSessionHandler = () => void;
let invalidSessionHandler: InvalidSessionHandler | null = null;

/** 注册「会话已失效」回调，由 AuthGuard 在启动时调用 */
export function onSessionInvalidated(handler: InvalidSessionHandler): void {
  invalidSessionHandler = handler;
}

const baseFetch = globalThis.fetch.bind(globalThis);

// 刷新合流（single-flight）：N 个并发 401 只触发一次 refreshSession，
// 避免无谓地连续轮换 refresh token（Supabase 有复用检测，轮换放大是风险源）
let refreshing: Promise<string | null> | null = null;
function refreshOnce(): Promise<string | null> {
  if (!refreshing) {
    refreshing = supabase.auth
      .refreshSession()
      .then(({ data, error }) => (error ? null : data.session?.access_token ?? null))
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

const guardedFetch: typeof globalThis.fetch = async (input, init) => {
  const url =
    typeof input === 'string' ? input : input instanceof URL ? input.href : String(input.url);
  const isDataRequest = url.includes('/rest/v1/');

  let response = await baseFetch(input as RequestInfo, init);

  if (isDataRequest && response.status === 401) {
    const token = await refreshOnce();
    if (token) {
      // 关键：supabase-js 在调用前已经把旧 token 注入 init.headers，
      // 原样重试会带着过期 JWT 再次 401，反而把刚刷新的有效会话判死。
      // 这里用新 token 重建 Authorization 头再重试。
      const headers = new Headers(init?.headers);
      headers.set('Authorization', `Bearer ${token}`);
      response = await baseFetch(input as RequestInfo, { ...init, headers });
    }

    if (response.status === 401) {
      console.warn('[Supabase] 会话失效（401），将引导重新登录');
      try {
        invalidSessionHandler?.();
      } catch (e) {
        console.warn('[Supabase] 会话失效回调出错：', e);
      }
    }
  }

  return response;
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // 会话存系统加密保险箱（分块），OTA/覆盖安装不丢，实现「装好一直直进」
    storage: secureSessionStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  global: {
    fetch: guardedFetch,
  },
});

// 数据库表类型定义
export type Database = {
  // 注意：pin_code 的客户端读取权限已被收回（见迁移 004），
  // 客户端只能通过 set_pin / verify_pin / pin_status RPC 访问
  profiles: {
    id: string;
    email: string | null;
    created_at: string;
    updated_at: string;
  };
  children: {
    id: string;
    parent_id: string;
    name: string;
    avatar_color: string;
    // 打卡日界线时区（服务端权威，见迁移 008）
    timezone: string;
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
    // 家长显式指定的图标（emoji 字形）；为空时客户端按名称推断
    icon: string | null;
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
    // 家长显式指定的图标（emoji 字形）；为空时客户端按名称推断
    icon: string | null;
    // 历史字段：兑换已改为即时生效，不再需要家长确认，此列仅保留兼容
    auto_confirm: boolean;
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
    // true 表示积分与库存在「申请时」已被 request_redemption 预占
    points_reserved: boolean;
    redeemed_at: string;
    confirmed_at: string | null;
    // 家长勾选「礼物已给孩子」的时间（迁移 009）
    fulfilled_at: string | null;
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
