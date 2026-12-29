import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { requestPasswordReset } from '../../src/services/authService';
import { humanizeAuthError } from '../../src/utils/authErrors';
import { Button } from '../../src/components/common/Button';
import { notify } from '../../src/utils/dialog';
import { APP_ICONS } from '../../src/constants/icons';
import { COLORS, FONTS, RADIUS, SPACING, AUTH_GRADIENT } from '../../src/constants/theme';

/**
 * 忘记密码：发重置邮件。
 * 邮件里的链接回跳 App 的 reset-password 页设置新密码，
 * 孩子的星星/图鉴/记录全部保留（数据绑账号不绑密码）。
 */
export default function ForgotScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSend() {
    if (!email.trim()) {
      notify('提示', '请填写注册时用的邮箱');
      return;
    }
    setLoading(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (e: any) {
      notify('发送失败', humanizeAuthError(e));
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
            <Ionicons name={APP_ICONS.lock} size={40} color={COLORS.primary} />
            <Text style={styles.title}>忘记密码</Text>
            {sent ? (
              <>
                <Text style={styles.desc}>
                  重置邮件已发到{'\n'}
                  <Text style={styles.email}>{email}</Text>
                  {'\n\n'}去收件箱点链接，就能设置新密码。
                  {'\n'}孩子的星星和图鉴都不会丢。
                </Text>
                <Button title="回到登录" onPress={() => router.replace('/(auth)/login')} size="lg" />
              </>
            ) : (
              <>
                <Text style={styles.desc}>
                  输入注册时用的邮箱，我们发一封重置邮件给你。
                  {'\n'}点邮件里的链接就能设新密码，数据不会丢。
                </Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="注册邮箱"
                  placeholderTextColor="rgba(100,80,160,0.5)"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Button title="发送重置邮件" onPress={handleSend} loading={loading} size="lg" />
                <Link href="/(auth)/login" asChild>
                  <TouchableOpacity style={styles.backRow}>
                    <Text style={styles.backText}>想起来了？回到登录</Text>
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
  desc: {
    fontSize: FONTS.small,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  email: { color: COLORS.primary, fontWeight: '700' },
  input: {
    alignSelf: 'stretch',
    borderWidth: 2,
    borderColor: 'rgba(19,121,111,0.2)',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    fontSize: FONTS.regular,
    color: COLORS.nightSky,
    backgroundColor: 'rgba(19,121,111,0.05)',
  },
  backRow: { paddingVertical: SPACING.xs },
  backText: { color: COLORS.textSecondary, fontSize: FONTS.tiny, textDecorationLine: 'underline' },
});