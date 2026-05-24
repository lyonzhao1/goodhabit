import React from 'react';
import { Tabs } from 'expo-router';
import { COLORS } from '../../src/constants/theme';
import { Text, TouchableOpacity, Alert } from 'react-native';
import { router } from 'expo-router';
import { useModeStore } from '../../src/store/modeStore';
import { StatusBar } from 'expo-status-bar';

function TabIcon({ emoji, focused }: { emoji: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.5 }}>{emoji}</Text>
  );
}

export default function ChildLayout() {
  const { switchToParentMode, selectedChild } = useModeStore();

  return (
    <>
      <StatusBar style="light" />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: '#A78BFA',
          tabBarInactiveTintColor: 'rgba(167,139,250,0.5)',
          tabBarStyle: {
            backgroundColor: 'rgba(30,27,75,0.95)',
            borderTopColor: 'rgba(167,139,250,0.2)',
            borderTopWidth: 1,
            height: 64,
            paddingBottom: 8,
          },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
          headerShown: true,
          headerStyle: { backgroundColor: COLORS.nightSky },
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
            title: selectedChild ? `⭐ ${selectedChild.name}的任务` : '今日任务',
            tabBarLabel: '摘星星',
            tabBarIcon: ({ focused }) => <TabIcon emoji="⭐" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="ocean"
          options={{
            title: '🌊 星海探险',
            tabBarLabel: '探险',
            tabBarIcon: ({ focused }) => <TabIcon emoji="🌊" focused={focused} />,
          }}
        />
        <Tabs.Screen
          name="shop"
          options={{
            title: '💫 星愿池',
            tabBarLabel: '星愿池',
            tabBarIcon: ({ focused }) => <TabIcon emoji="💫" focused={focused} />,
          }}
        />
      </Tabs>
    </>
  );
}
