import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, Link, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { verifyRecoveryToken, updatePassword } from '../../src/services/authService';
import { humanizeAuthError } from '../../src/utils/authErrors';
import { useAuthStore } from '../../src/store/authStore';
import { useModeStore } from '../../src/store/modeStore';
import { Button } from '../../src/components/common/Button';
import { notify } from '../../src/utils/dialog';
import { APP_ICONS } from '../../src/constants/icons';
import { COLORS, FONTS, RADIUS, SPACING, AUTH_GRADIENT } from '../../src/constants/theme';

/**
 * 重置邮件链接的回跳页：goodhabit://reset-password?token_hash=xxx&type=recovery
 * expo-router 把 query 作为参数传入；这里用 token_hash 换恢复会话，再设新密码。
 * 设成功后会话已登录，直接进家长模式（数据完好）。
 */
export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ token_hash?: string; type?: string }>();
  const [verifying, setVerifying] = useState(true);
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const { setSession } = useAuthStore();
  const { setMode } = useModeStore();

  useEffect(() => {
    let alive = true;
    const token = typeof params.token_hash === 'string' ? params.token_hash : '';
    if (!token) {
      setVerifying(false);
      return;
    }
    verifyRecoveryToken(token)
      .then((data) => {
        if (!alive) return;
        if (data.session) setSession(data.session);
        setVerified(true);
      })
      .catch((e) => {
        if (!alive) return;
        console.warn('[reset] 恢复令牌无效：', e);
      })
      .finally(() => {
        if (alive) setVerifying(false);
      });
    return () => {
      alive = false;
    };
  }, [params.token_hash]);

  async function handleSave() {
    if (password.length < 6) {
      notify('提示', '密码至少 6 位');
      return;
    }
    if (password !== confirm) {
      notify('提示', '两次输入的密码不一致');
      return;
    }
    setLoading(true);
    try {
      await updatePassword(password);
      setMode('parent');
      notify('密码已更新', '新密码生效啦，孩子的星星都好好的', () =>
        router.replace('/(parent)')
      );
    } catch (e: any) {
      notify('设置失败', humanizeAuthError(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <LinearGradient
      colors={AUTH_GRADIENT.colors as [string, string, string, string]}
      start={AUTH_GRADIENT.start}
      end={AUTH_GRADIENT.end}
      style={{ flex: 1 }}
    >
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.form}>
            <Ionicons name={APP_ICONS.unlock} size={40} color={COLORS.primary} />
            <Text style={styles.title}>设置新密码</Text>
            {verifying ? (
              <Text style={styles.desc}>正在验证邮件链接…</Text>
            ) : verified ? (
              <>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="新密码（至少 6 位）"
                  placeholderTextColor="rgba(100,80,160,0.5)"
                  secureTextEntry
                />
                <TextInput
                  style={styles.input}
                  value={confirm}
                  onChangeText={setConfirm}
                  placeholder="再输入一次"
                  placeholderTextColor="rgba(100,80,160,0.5)"
                  secureTextEntry
                />
                <Button title="保存新密码" onPress={handleSave} loading={loading} size="lg" />
              </>
            ) : (
              <>
                <Text style={styles.desc}>
                  这个链接无效或已过期。{'\n'}重新发一封重置邮件吧。
                </Text>
                <Link href="/(auth)/forgot" asChild>
                  <TouchableOpacity style={styles.retryBtn}>
                    <Text style={styles.retryText}>重新发送邮件</Text>
                  </TouchableOpacity>
                </Link>
              </>
            )}
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: 'center', padding: SPACING.lg },
  form: {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.md,
  },
  title: { fontSize: FONTS.title, fontWeight: '800', color: COLORS.nightSky },
  desc: { fontSize: FONTS.small, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22 },
  input: {
    alignSelf: 'stretch',
    borderWidth: 2,
    borderColor: 'rgba(124,92,252,0.2)',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    fontSize: FONTS.regular,
    color: COLORS.nightSky,
    backgroundColor: 'rgba(124,92,252,0.05)',
  },
  retryBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
  },
  retryText: { color: '#FFFFFF', fontSize: FONTS.body, fontWeight: '800' },
});