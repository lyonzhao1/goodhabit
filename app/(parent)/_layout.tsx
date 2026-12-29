import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import type { ColorValue } from 'react-native';
import { COLORS } from '../../src/constants/theme';
import { APP_ICONS } from '../../src/constants/icons';
import type { AppIconKey } from '../../src/constants/icons';

// 矢量图标可以跟随 tabBarActiveTintColor 着色，
// 选中态用「实心图标 + 主题色」表达，不再依赖 emoji 的不透明度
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
    <Ionicons name={focused ? APP_ICONS[active] : APP_ICONS[inactive]} size={24} color={color} />
  );
}

export default function ParentLayout() {
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: '#657876',
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopColor: COLORS.border,
          height: 56 + Math.max(8, bottom),
          paddingBottom: Math.max(8, bottom),
        },
        tabBarLabelStyle: { fontSize: 13, fontWeight: '600' },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: '宝贝列表',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              active="tabChildren"
              inactive="tabChildrenOutline"
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: '任务列表',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon active="tabTasks" inactive="tabTasksOutline" focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="shop/index"
        options={{
          title: '礼物列表',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon active="tabShop" inactive="tabShopOutline" focused={focused} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: '其它设置',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              active="tabSettings"
              inactive="tabSettingsOutline"
              focused={focused}
              color={color}
            />
          ),
        }}
      />
      {/* 隐藏不需要显示在 Tab 栏的页面 */}
      <Tabs.Screen name="child/[id]" options={{ href: null }} />
      <Tabs.Screen name="child/add" options={{ href: null }} />
    </Tabs>
  );
}
