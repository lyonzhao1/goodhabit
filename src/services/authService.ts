import * as Linking from 'expo-linking';
import { supabase } from './supabase';

// ============================================================
// 账号认证
// ============================================================

// 注册
export async function signUp(email: string, password: string) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  return data;
}

// 登录
export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

// 登出
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

// 忘记密码：发重置邮件。链接回跳 App 的 reset-password 页（带 token_hash）
export async function requestPasswordReset(email: string) {
  const redirectTo = Linking.createURL('reset-password');
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

// 邮件链接回跳后：用 token_hash 换取恢复会话
export async function verifyRecoveryToken(tokenHash: string) {
  const { data, error } = await supabase.auth.verifyOtp({
    type: 'recovery',
    token_hash: tokenHash,
  });
  if (error) throw error;
  return data;
}

// 恢复会话下设置新密码
export async function updatePassword(newPassword: string) {
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}
