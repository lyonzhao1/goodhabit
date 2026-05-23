import React from 'react';
import { Tabs } from 'expo-router';
import { COLORS } from '../../src/constants/theme';
import { Text, TouchableOpacity, Alert } from 'react-native';
import { router } from 'expo-router';
import { useModeStore } from '../../src/store/modeStore';

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>
  );
}

export default function ChildLayout() {
  const { switchToParentMode, selectedChild } = useModeStore();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: COLORS.primaryLight,
        tabBarInactiveTintColor: 'rgba(255,255,255,0.5)',
        tabBarStyle: {
          backgroundColor: COLORS.primary,
          borderTopColor: 'transparent',
          height: 64,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        headerShown: true,
        headerStyle: { backgroundColor: COLORS.primary },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
        headerRight: () => (
          <TouchableOpacity
            style={{ marginRight: 16 }}
            onPress={() =>
              Alert.alert('退出儿童模式', '确定要回到家长模式吗？', [
                { text: '取消', style: 'cancel' },
                {
                  text: '退出',
                  onPress: () => {
                    switchToParentMode();
                    router.replace('/(parent)/');
                  },
                },
              ])
            }
          >
            <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 14 }}>退出</Text>
          </TouchableOpacity>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: selectedChild ? `🌊 ${selectedChild.name}的任务` : '今日任务',
          tabBarLabel: '任务',
          tabBarIcon: ({ focused }) => <TabIcon emoji="✅" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="ocean"
        options={{
          title: '🌊 我的海洋世界',
          tabBarLabel: '海洋',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🐠" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="shop"
        options={{
          title: '🎁 积分商店',
          tabBarLabel: '商店',
          tabBarIcon: ({ focused }) => <TabIcon emoji="🎁" focused={focused} />,
        }}
      />
    </Tabs>
  );
}
