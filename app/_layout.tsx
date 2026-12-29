import React, { useEffect, useRef, useState } from 'react';
import { LogBox } from 'react-native';
import { Slot, router, useSegments } from 'expo-router';

// 旧登录状态过期时 auth-js 会打这条 console.error，但 App 已正确处理
// （清会话 → 引导重新登录），开发预览里不必弹红框吓人。仅忽略这一条已知无害信息。
LogBox.ignoreLogs(['Invalid Refresh Token']);
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { supabase, onSessionInvalidated } from '../src/services/supabase';
import { useAuthStore } from '../src/store/authStore';
import { useModeStore } from '../src/store/modeStore';
import ErrorBoundary from '../src/components/common/ErrorBoundary';
import { View, ActivityIndicator, Text, StyleSheet, Alert } from 'react-native';
import { COLORS, FONTS } from '../src/constants/theme';

// 超时时间：5秒内如果 getSession 未返回，则跳过等待直接进入登录页
const SESSION_TIMEOUT_MS = 5000;

function AuthGuard() {
  const { session, loading, setSession } = useAuthStore();
  const { mode } = useModeStore();
  const segments = useSegments();
  const sessionFetched = useRef(false);
  // 会话失效提示只弹一次，避免多个并发请求同时 401 时刷屏
  const sessionInvalidNotified = useRef(false);
  // mode 是持久化的，必须先等水合完成再决定路由，
  // 否则冷启动会先按默认的 parent 模式跳一次，出现页面闪跳
  const [modeHydrated, setModeHydrated] = useState(useModeStore.persist.hasHydrated());

  useEffect(() => {
    setModeHydrated(useModeStore.persist.hasHydrated());
    return useModeStore.persist.onFinishHydration(() => setModeHydrated(true));
  }, []);

  // 会话失效兜底：平台侧偶发 JWT 被拒时，清掉本地会话并引导重新登录，
  // 避免 App 一直 401 卡在空数据界面
  useEffect(() => {
    onSessionInvalidated(() => {
      if (sessionInvalidNotified.current) return;
      sessionInvalidNotified.current = true;
      supabase.auth.signOut().catch(() => {});
      useAuthStore.getState().setSession(null);
      Alert.alert('登录已过期', '账号状态有变化，请重新登录');
    });
  }, []);

  // 监听 Supabase 登录状态变化 + 获取当前 session（带超时）
  useEffect(() => {
    // 先监听状态变化，确保不遗漏
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      sessionFetched.current = true;
      // 重新登录成功后复位「已提示」标志，否则第二次会话过期会静默卡死
      if (session) sessionInvalidNotified.current = false;
      setSession(session);
    });

    // 获取当前 session，设置超时保护
    const sessionPromise = supabase.auth.getSession().then(({ data: { session } }) => {
      sessionFetched.current = true;
      setSession(session);
    }).catch(() => {
      // 网络不可达时，直接标记为未登录
      sessionFetched.current = true;
      setSession(null);
    });

    // 超时保护：如果 N 秒内 getSession 未返回，强制结束 loading 状态
    const timeout = setTimeout(() => {
      if (!sessionFetched.current) {
        console.warn('[AuthGuard] Session 获取超时，跳转到登录页');
        setSession(null);
      }
    }, SESSION_TIMEOUT_MS);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  // 根据登录状态和模式做路由跳转
  useEffect(() => {
    if (loading || !modeHydrated) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inChildGroup = segments[0] === '(child)';
    const inParentGroup = segments[0] === '(parent)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session) {
      if (mode === 'child' && !inChildGroup) {
        router.replace('/(child)');
      } else if (mode === 'parent' && !inParentGroup && !inAuthGroup) {
        router.replace('/(parent)');
      }
    }
  }, [session, loading, mode, modeHydrated, segments]);

  if (loading || !modeHydrated) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>加载中...</Text>
      </View>
    );
  }

  return <Slot />;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <ErrorBoundary>
          <AuthGuard />
        </ErrorBoundary>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  loadingText: {
    marginTop: 12,
    fontSize: FONTS.small,
    color: COLORS.textSecondary,
  },
});
