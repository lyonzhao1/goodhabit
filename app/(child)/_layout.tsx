import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs } from 'expo-router';
import {
  View,
  StyleSheet,
  Text,
  Pressable,
  type ColorValue,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { router } from 'expo-router';
import { COLORS } from '../../src/constants/theme';
import { APP_ICONS, type AppIconKey } from '../../src/constants/icons';
import { useModeStore } from '../../src/store/modeStore';
import { StatusBar } from 'expo-status-bar';
import RestReminder from '../../src/components/child/RestReminder';

/** 长按多久才退出：1.5 秒，孩子随手一拍或短暂按住都不会触发 */
const EXIT_HOLD_MS = 1500;

/**
 * 退出儿童模式 = 长按 1.5 秒，按钮内部有进度填充反馈。
 * 取代原来的「点小按钮 → 弹确认框 → 再点确认」两步操作：
 * 一个手势完成，且天然防孩子误触（拍一下进度条就退回去了）。
 */
function LongPressExit() {
  const { switchToParentMode } = useModeStore();
  const progress = useSharedValue(0);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${progress.value * 100}%`,
  }));

  function exit() {
    switchToParentMode();
    router.replace('/(parent)');
  }

  return (
    <Pressable
      onPressIn={() => {
        progress.value = withTiming(1, { duration: EXIT_HOLD_MS }, (finished) => {
          if (finished) runOnJS(exit)();
        });
      }}
      onPressOut={() => {
        // 提前松手：进度退回，不退出
        progress.value = withTiming(0, { duration: 180 });
      }}
      style={styles.headerBtn}
      accessibilityRole="button"
      accessibilityLabel="长按 1.5 秒返回家长模式"
    >
      <Animated.View style={[styles.headerBtnFill, fillStyle]} pointerEvents="none" />
      <Ionicons name={APP_ICONS.lock} size={14} color="rgba(255,255,255,0.85)" />
      {/* 文案不自解释按法：家长知道长按，孩子看不懂也模仿不出 */}
      <Text style={styles.headerBtnText}>家长</Text>
    </Pressable>
  );
}

// 深色底上只靠颜色区分选中态不够明显，再加一层浅紫胶囊
function TabIcon({
  active,
  inactive,
  focused,
  color,
}: {
  active: AppIconKey;
  inactive: AppIconKey;
  focused: boolean;
  color: ColorValue;
}) {
  return (
    <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
      <Ionicons name={focused ? APP_ICONS[active] : APP_ICONS[inactive]} size={22} color={color} />
    </View>
  );
}

export default function ChildLayout() {
  const { bottom } = useSafeAreaInsets();

  return (
    <>
      <StatusBar style="light" />
      <RestReminder />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: '#FFE077',
          tabBarInactiveTintColor: '#ACD8D1',
          tabBarStyle: {
            backgroundColor: 'rgba(16,57,74,0.95)',
            borderTopColor: 'rgba(134,228,204,0.2)',
            borderTopWidth: 1,
            height: 56 + Math.max(8, bottom),
            paddingBottom: Math.max(8, bottom),
          },
          tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
          headerShown: true,
          headerStyle: { backgroundColor: COLORS.nightSky },
          headerTintColor: '#fff',
          headerTitleStyle: { fontWeight: '700' },
          headerRight: () => <LongPressExit />,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: '摘星星',
            tabBarLabel: '摘星星',
            tabBarIcon: ({ focused, color }) => (
              <TabIcon active="tabStar" inactive="tabStarOutline" focused={focused} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="ocean"
          options={{
            title: '探险图鉴',
            tabBarLabel: '探险',
            tabBarIcon: ({ focused, color }) => (
              <TabIcon
                active="tabExplore"
                inactive="tabExploreOutline"
                focused={focused}
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="shop"
          options={{
            title: '星愿池',
            tabBarLabel: '星愿池',
            tabBarIcon: ({ focused, color }) => (
              <TabIcon active="tabWish" inactive="tabWishOutline" focused={focused} color={color} />
            ),
          }}
        />
      </Tabs>
    </>
  );
}

const styles = StyleSheet.create({
  headerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: 16,
    paddingHorizontal: 12,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: 'rgba(134,228,204,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(134,228,204,0.35)',
    overflow: 'hidden',
  },
  headerBtnFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(134,228,204,0.5)',
  },
  headerBtnText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  tabIconWrap: {
    width: 44,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrapActive: { backgroundColor: 'rgba(134,228,204,0.22)' },
});
