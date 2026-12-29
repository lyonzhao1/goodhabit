import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

/**
 * 会话加密存储适配器（供 supabase-js 的 storage 选项使用）。
 *
 * 目标：小范围 trusted 使用「装好以后一直直进主界面」。会话（长期通行证）
 * 存进系统级加密保险箱（iOS Keychain / Android Keystore），设备丢失或被
 * 恶意读取也拿不到；OTA 热更新与覆盖安装都不清除它。
 *
 * 两个工程约束：
 * 1. SecureStore 单条上限约 2KB，而 supabase 会话 JSON 可能超 → 分块存储；
 * 2. Web 预览没有 SecureStore → 降级 AsyncStorage（仅开发预览用）。
 *
 * 无缝迁移：首次读时若保险箱为空但旧 AsyncStorage 有会话，搬进保险箱并清旧，
 * 老用户升级后不掉登录。
 */

const CHUNK = 1800; // 留余量，避开 2048 上限
const metaKey = (key: string) => `${key}__chunks`;
const chunkKey = (key: string, i: number) => `${key}__c${i}`;

const isWeb = Platform.OS === 'web';

async function readSecure(key: string): Promise<string | null> {
  const countRaw = await SecureStore.getItemAsync(metaKey(key));
  if (countRaw == null) return null;
  const count = parseInt(countRaw, 10);
  if (!Number.isFinite(count) || count <= 0) return null;
  let out = '';
  for (let i = 0; i < count; i++) {
    const part = await SecureStore.getItemAsync(chunkKey(key, i));
    if (part == null) return null; // 块缺失视为损坏
    out += part;
  }
  return out;
}

async function writeSecure(key: string, value: string): Promise<void> {
  // 先清旧块，避免残留
  await removeSecure(key);
  const count = Math.ceil(value.length / CHUNK);
  for (let i = 0; i < count; i++) {
    await SecureStore.setItemAsync(chunkKey(key, i), value.slice(i * CHUNK, (i + 1) * CHUNK));
  }
  await SecureStore.setItemAsync(metaKey(key), String(count));
}

async function removeSecure(key: string): Promise<void> {
  const countRaw = await SecureStore.getItemAsync(metaKey(key));
  if (countRaw != null) {
    const count = parseInt(countRaw, 10) || 0;
    for (let i = 0; i < count; i++) {
      await SecureStore.deleteItemAsync(chunkKey(key, i));
    }
    await SecureStore.deleteItemAsync(metaKey(key));
  }
}

export const secureSessionStorage = {
  async getItem(key: string): Promise<string | null> {
    if (isWeb) return AsyncStorage.getItem(key);
    try {
      const secured = await readSecure(key);
      if (secured != null) return secured;
      // 迁移：旧版明文 AsyncStorage 会话搬进保险箱
      const legacy = await AsyncStorage.getItem(key);
      if (legacy != null) {
        await writeSecure(key, legacy);
        await AsyncStorage.removeItem(key);
        return legacy;
      }
      return null;
    } catch {
      // 保险箱不可用（极少数设备）降级，保证不掉登录
      return AsyncStorage.getItem(key);
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    if (isWeb) return AsyncStorage.setItem(key, value);
    try {
      await writeSecure(key, value);
      await AsyncStorage.removeItem(key); // 清掉可能的明文残留
    } catch {
      await AsyncStorage.setItem(key, value);
    }
  },

  async removeItem(key: string): Promise<void> {
    if (isWeb) return AsyncStorage.removeItem(key);
    try {
      await removeSecure(key);
    } catch {
      // ignore
    }
    await AsyncStorage.removeItem(key);
  },
};