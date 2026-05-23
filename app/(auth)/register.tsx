import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { router, Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signUp } from '../../src/services/authService';
import { Button } from '../../src/components/common/Button';
import { COLORS, FONTS, RADIUS, SPACING } from '../../src/constants/theme';

// 漂浮的海洋动物
const SWIM_ANIMALS = ['🐠', '🐙', '🐬', '🦀', '🐢', '🐋'];

function SwimEmoji({ emoji, index }: { emoji: string; index: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const duration = 2500 + index * 400;
    const delay = index * 300;
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration, delay, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const opacity = anim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.6, 1, 0.6],
  });

  return (
    <Animated.Text style={[styles.swimAnimal, { transform: [{ translateY }], opacity }]}>
      {emoji}
    </Animated.Text>
  );
}

export default function RegisterScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!email.trim() || !password.trim()) {
      Alert.alert('提示', '请填写邮箱和密码');
      return;
    }
    if (password.length < 6) {
      Alert.alert('提示', '密码长度至少6位');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('提示', '两次输入的密码不一致');
      return;
    }

    setLoading(true);
    try {
      await signUp(email.trim(), password);
      Alert.alert(
        '注册成功 🎉',
        '欢迎加入好习惯！快去登录开始海洋探险吧！',
        [{ text: '去登录', onPress: () => router.replace('/(auth)/login') }]
      );
    } catch (e: any) {
      Alert.alert('注册失败', e.message || '请稍后再试');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {/* 漂浮动物 */}
          <View style={styles.swimZone}>
            {SWIM_ANIMALS.map((emoji, i) => (
              <SwimEmoji key={i} emoji={emoji} index={i} />
            ))}
          </View>

          {/* 顶部 */}
          <View style={styles.header}>
            <View style={styles.logoCircle}>
              <Text style={styles.logo}>🐠</Text>
            </View>
            <Text style={styles.appName}>好习惯</Text>
            <Text style={styles.tagline}>创建账号，开启海洋探险之旅</Text>
          </View>

          {/* 表单 */}
          <View style={styles.form}>
            <Text style={styles.title}>加入海洋世界 🌊</Text>

            <View style={styles.field}>
              <Text style={styles.label}>📧 邮箱</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="请输入邮箱"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>🔒 密码（至少6位）</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="请输入密码"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>🔒 确认密码</Text>
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="再输入一次密码"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry
              />
            </View>

            <Button
              title="开始探险 🚀"
              onPress={handleRegister}
              loading={loading}
              size="lg"
              style={styles.registerBtn}
            />

            <View style={styles.loginRow}>
              <Text style={styles.loginText}>已有账号？</Text>
              <Link href="/(auth)/login" asChild>
                <TouchableOpacity>
                  <Text style={styles.loginLink}>← 返回登录</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>

          {/* 底部装饰 */}
          <View style={styles.footer}>
            <Text style={styles.footerText}>🐚 🦑 🐡 🦐 🐟</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#E8F4FD',
  },
  container: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },

  // 漂浮区
  swimZone: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  swimAnimal: { fontSize: 26 },

  // 顶部
  header: {
    alignItems: 'center',
    paddingBottom: SPACING.lg,
  },
  logoCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 6,
  },
  logo: { fontSize: 44 },
  appName: {
    fontSize: FONTS.heading + 4,
    fontWeight: '900',
    color: COLORS.primary,
    marginBottom: SPACING.xs,
    letterSpacing: 2,
  },
  tagline: {
    fontSize: FONTS.small,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },

  // 表单
  form: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  title: {
    fontSize: FONTS.title,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: SPACING.lg,
    textAlign: 'center',
  },
  field: { marginBottom: SPACING.md },
  label: {
    fontSize: FONTS.small,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  input: {
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    fontSize: FONTS.regular,
    color: COLORS.textPrimary,
    backgroundColor: '#FAFEFF',
  },
  registerBtn: {
    marginTop: SPACING.sm,
    borderRadius: RADIUS.lg,
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
    gap: 6,
  },
  loginText: { color: COLORS.textSecondary, fontSize: FONTS.small },
  loginLink: { color: COLORS.primary, fontSize: FONTS.small, fontWeight: '700' },

  // 底部
  footer: {
    alignItems: 'center',
    paddingTop: SPACING.lg,
  },
  footerText: { fontSize: 22, letterSpacing: 8 },
});
