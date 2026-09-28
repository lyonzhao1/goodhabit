import React from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/store/authStore';
import { useModeStore } from '../../src/store/modeStore';
import { Button } from '../../src/components/common/Button';
import { COLORS, FONTS, SPACING, RADIUS } from '../../src/constants/theme';

export default function SettingsScreen() {
  const { user, signOut } = useAuthStore();
  const { switchToParentMode } = useModeStore();

  async function handleLogout() {
    try {
      switchToParentMode();
      await signOut();
    } catch (e: any) {
      Alert.alert('退出失败', e.message ?? '请检查网络后重试');
    }
  }

  function confirmLogout() {
    if (Platform.OS === 'web') {
      // web 端 Alert.alert 不支持多按钮回调，用浏览器原生确认框
      if (typeof window !== 'undefined' && window.confirm('确定要退出登录吗？')) {
        handleLogout();
      }
    } else {
      Alert.alert('退出登录', '确定要退出吗？', [
        { text: '取消', style: 'cancel' },
        { text: '退出', style: 'destructive', onPress: handleLogout },
      ]);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.pageTitle}>⚙️ 其它设置</Text>
          <Text style={styles.pageSubtitle}>管理账号和应用信息</Text>
        </View>

        {/* 账号信息 */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>👤</Text>
            <View style={styles.cardHeaderInfo}>
              <Text style={styles.cardTitle}>账号信息</Text>
              <Text style={styles.email}>{user?.email ?? '未登录'}</Text>
            </View>
          </View>
        </View>

        {/* 关于 */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>ℹ️</Text>
            <View style={styles.cardHeaderInfo}>
              <Text style={styles.cardTitle}>关于好习惯</Text>
            </View>
          </View>
          <Text style={styles.aboutDesc}>
            帮助孩子养成好习惯：完成任务摘星星，积累星星解锁星海朋友，再到星愿池兑换约定的奖励。
          </Text>
        </View>

        {/* 退出登录 */}
        <Button
          title="退出登录"
          variant="danger"
          onPress={confirmLogout}
          style={styles.logoutBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, paddingBottom: SPACING.xxl },

  // Header
  header: { marginBottom: SPACING.md },
  pageTitle: { fontSize: FONTS.title, fontWeight: '800', color: COLORS.textPrimary },
  pageSubtitle: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 4 },

  // 卡片
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    shadowColor: COLORS.cardShadow,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, marginBottom: SPACING.sm },
  cardIcon: { fontSize: 32 },
  cardHeaderInfo: { flex: 1 },
  cardTitle: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.textPrimary },
  email: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 2 },

  // 关于
  aboutDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, lineHeight: 20, marginTop: 2 },

  // 退出
  logoutBtn: { marginTop: SPACING.md },
});
