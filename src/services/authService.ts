import { supabase } from './supabase';
import * as Crypto from 'expo-crypto';

// 对PIN码进行SHA-256哈希（不明文存储）
async function hashPin(pin: string): Promise<string> {
  return await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    pin + 'goodhabit_salt_2024'
  );
}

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

// 获取当前用户信息
export async function getProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return data;
}

// 设置 PIN 码
export async function setPin(userId: string, pin: string) {
  const hashedPin = await hashPin(pin);
  const { error } = await supabase
    .from('profiles')
    .update({ pin_code: hashedPin, updated_at: new Date().toISOString() })
    .eq('id', userId);
  if (error) throw error;
}

// 验证 PIN 码
export async function verifyPin(userId: string, pin: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('profiles')
    .select('pin_code')
    .eq('id', userId)
    .single();

  if (error || !data?.pin_code) return false;

  const hashedPin = await hashPin(pin);
  return data.pin_code === hashedPin;
}

// 检查是否已设置 PIN 码
export async function hasPinCode(userId: string): Promise<boolean> {
  const { data } = await supabase
    .from('profiles')
    .select('pin_code')
    .eq('id', userId)
    .single();
  return !!data?.pin_code;
}
