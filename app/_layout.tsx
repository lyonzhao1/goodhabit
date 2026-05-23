import React, { useEffect } from 'react';
import { Slot, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { supabase } from '../src/services/supabase';
import { useAuthStore } from '../src/store/authStore';
import { useModeStore } from '../src/store/modeStore';
import { View, ActivityIndicator } from 'react-native';
import { COLORS } from '../src/constants/theme';

function AuthGuard() {
  const { session, loading, setSession } = useAuthStore();
  const { mode } = useModeStore();
  const segments = useSegments();

  // 监听 Supabase 登录状态变化
  useEffect(() => {
    // 先监听，再获取当前 session，确保不遗漏任何状态变化
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    // 获取当前 session（首次启动时）
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 根据登录状态和模式做路由跳转
  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inChildGroup = segments[0] === '(child)';
    const inParentGroup = segments[0] === '(parent)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session) {
      if (mode === 'child' && !inChildGroup) {
        router.replace('/(child)/');
      } else if (mode === 'parent' && !inParentGroup && !inAuthGroup) {
        router.replace('/(parent)/');
      }
    }
  }, [session, loading, mode, segments]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.background }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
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
        <AuthGuard />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
