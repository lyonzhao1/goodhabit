import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Alert,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../src/store/authStore';
import { useModeStore } from '../../src/store/modeStore';
import { getProfile, setPin, hasPinCode } from '../../src/services/authService';
import { Button } from '../../src/components/common/Button';
import { COLORS, FONTS, SPACING, RADIUS } from '../../src/constants/theme';

export default function SettingsScreen() {
  const { user, signOut } = useAuthStore();
  const { switchToParentMode } = useModeStore();
  const [hasPin, setHasPin] = useState(false);
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      hasPinCode(user.id).then(setHasPin);
    }
  }, [user]);

  async function handleSetPin() {
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      Alert.alert('提示', '请输入4位数字 PIN 码');
      return;
    }
    if (newPin !== confirmPin) {
      Alert.alert('提示', '两次输入的 PIN 码不一致');
      return;
    }
    if (!user) return;
    setLoading(true);
    try {
      await setPin(user.id, newPin);
      setHasPin(true);
      setNewPin('');
      setConfirmPin('');
      Alert.alert('设置成功 🔐', 'PIN 码已更新');
    } catch (e: any) {
      Alert.alert('设置失败', e.message);
    } finally {
      setLoading(false);
    }
  }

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
          <Text style={styles.pageSubtitle}>管理账号和安全设置</Text>
        </View>

        {/* 账号信息 */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>👤</Text>
            <View>
              <Text style={styles.cardTitle}>账号信息</Text>
              <Text style={styles.email}>{user?.email}</Text>
            </View>
          </View>
        </View>

        {/* PIN 码设置 */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>🔐</Text>
            <View style={styles.cardHeaderInfo}>
              <Text style={styles.cardTitle}>儿童模式 PIN 码</Text>
              <View style={[styles.statusChip, hasPin ? styles.statusChipOk : styles.statusChipWarn]}>
                <Text style={[styles.statusText, hasPin ? styles.statusTextOk : styles.statusTextWarn]}>
                  {hasPin ? '已设置' : '未设置'}
                </Text>
              </View>
            </View>
          </View>

          <Text style={styles.cardDesc}>
            切换到儿童模式时需要输入 PIN 码，防止孩子自行退出儿童模式
          </Text>

          <View style={styles.field}>
            <Text style={styles.label}>{hasPin ? '新 PIN 码' : '设置 PIN 码'}</Text>
            <View style={styles.pinRow}>
              <TextInput
                style={styles.pinInput}
                value={newPin}
                onChangeText={(t) => setNewPin(t.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={4}
              />
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>确认 PIN 码</Text>
            <View style={styles.pinRow}>
              <TextInput
                style={styles.pinInput}
                value={confirmPin}
                onChangeText={(t) => setConfirmPin(t.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={4}
              />
            </View>
          </View>

          <Button
            title={hasPin ? '修改 PIN 码' : '设置 PIN 码'}
            onPress={handleSetPin}
            loading={loading}
            style={styles.pinBtn}
          />
        </View>

        {/* 关于 */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardIcon}>🌊</Text>
            <View>
              <Text style={styles.cardTitle}>好习惯 v1.0</Text>
              <Text style={styles.aboutDesc}>坚持好习惯，探索海洋世界</Text>
            </View>
          </View>
        </View>

        {/* 退出登录 */}
        <TouchableOpacity
          style={styles.logoutBtn}
          onPress={confirmLogout}
        >
          <Text style={styles.logoutBtnText}>退出登录</Text>
        </TouchableOpacity>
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
  cardDesc: {
    fontSize: FONTS.small,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: SPACING.md,
    backgroundColor: COLORS.background,
    padding: SPACING.sm,
    borderRadius: RADIUS.md,
  },

  // 状态标签
  statusChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
    marginTop: 4,
  },
  statusChipOk: { backgroundColor: COLORS.success + '25' },
  statusChipWarn: { backgroundColor: COLORS.warning + '25' },
  statusText: { fontSize: 11, fontWeight: '700' },
  statusTextOk: { color: COLORS.success },
  statusTextWarn: { color: COLORS.warning },

  // 表单
  field: { marginBottom: SPACING.md },
  label: { fontSize: FONTS.small, fontWeight: '600', color: COLORS.textSecondary, marginBottom: SPACING.xs },
  pinRow: { flexDirection: 'row' },
  pinInput: {
    flex: 1,
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    fontSize: 28,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.background,
    letterSpacing: 12,
    textAlign: 'center',
    fontWeight: '800',
  },
  pinBtn: { marginTop: SPACING.xs },

  // 关于
  aboutDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 2 },

  // 退出
  logoutBtn: {
    backgroundColor: COLORS.danger + '12',
    borderRadius: RADIUS.xl,
    padding: SPACING.md,
    alignItems: 'center',
    marginTop: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.danger + '30',
  },
  logoutBtnText: { fontSize: FONTS.regular, fontWeight: '700', color: COLORS.danger },
});
