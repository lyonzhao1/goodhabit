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
import { signIn } from '../../src/services/authService';
import { useAuthStore } from '../../src/store/authStore';
import { Button } from '../../src/components/common/Button';
import { COLORS, FONTS, RADIUS, SPACING } from '../../src/constants/theme';

// 漂浮的海洋动物
const FLOATING_ANIMALS = ['🐠', '🐙', '🐬', '🦀', '🐢', '🐋', '🦈', '🐚'];

function FloatingEmoji({ emoji, index }: { emoji: string; index: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const duration = 3000 + index * 500;
    const delay = index * 400;
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration, delay, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -12],
  });
  const rotate = anim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['-5deg', '5deg', '-5deg'],
  });

  return (
    <Animated.Text style={[styles.floatingAnimal, { transform: [{ translateY }, { rotate }] }]}>
      {emoji}
    </Animated.Text>
  );
}

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { setSession } = useAuthStore();

  // 波浪动画
  const waveAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.timing(waveAnim, { toValue: 1, duration: 4000, useNativeDriver: true })
    ).start();
  }, []);

  const waveX = waveAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -30],
  });

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      Alert.alert('提示', '请填写邮箱和密码');
      return;
    }
    setLoading(true);
    try {
      const data = await signIn(email.trim(), password);
      if (!data.session) {
        Alert.alert('需要验证邮箱', '请先去邮箱点击验证链接，或在 Supabase 控制台关闭邮箱验证');
        return;
      }
      setSession(data.session);
      router.replace('/(parent)/');
    } catch (e: any) {
      let msg = e.message || '请检查邮箱和密码';
      if (msg.includes('Invalid login credentials')) msg = '邮箱或密码错误';
      if (msg.includes('Email not confirmed')) msg = '邮箱未验证，请在 Supabase 控制台关闭邮箱验证后重试';
      if (msg.includes('Too many requests')) msg = '操作太频繁，请稍后再试';
      Alert.alert('登录失败', msg);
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
          {/* 海洋动物漂浮区域 */}
          <View style={styles.oceanZone}>
            {FLOATING_ANIMALS.map((emoji, i) => (
              <FloatingEmoji key={i} emoji={emoji} index={i} />
            ))}
          </View>

          {/* 顶部 Logo 区 */}
          <View style={styles.header}>
            <View style={styles.logoCircle}>
              <Text style={styles.logo}>🌊</Text>
            </View>
            <Text style={styles.appName}>好习惯</Text>
            <Text style={styles.tagline}>每天进步一点点，探索大大的海洋世界</Text>
          </View>

          {/* 波浪装饰 */}
          <Animated.View style={[styles.waveDecor, { transform: [{ translateX: waveX }] }]}>
            <Text style={styles.waveText}>~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~</Text>
          </Animated.View>

          {/* 登录表单 */}
          <View style={styles.form}>
            <Text style={styles.title}>欢迎回来 👋</Text>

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
              <Text style={styles.label}>🔒 密码</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="请输入密码"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry
              />
            </View>

            <Button
              title="开始探险 🚀"
              onPress={handleLogin}
              loading={loading}
              size="lg"
              style={styles.loginBtn}
            />

            <View style={styles.registerRow}>
              <Text style={styles.registerText}>还没有账号？</Text>
              <Link href="/(auth)/register" asChild>
                <TouchableOpacity>
                  <Text style={styles.registerLink}>加入海洋探险 →</Text>
                </TouchableOpacity>
              </Link>
            </View>
          </View>

          {/* 底部装饰 */}
          <View style={styles.footer}>
            <Text style={styles.footerAnimals}>🐠 🐙 🐬 🦀 🐢</Text>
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

  // 海洋动物漂浮区
  oceanZone: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
    flexWrap: 'wrap',
  },
  floatingAnimal: {
    fontSize: 28,
    marginHorizontal: 4,
    marginBottom: 4,
  },

  // Logo
  header: {
    alignItems: 'center',
    paddingBottom: SPACING.lg,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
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
  logo: { fontSize: 52 },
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
    paddingHorizontal: SPACING.xl,
  },

  // 波浪
  waveDecor: {
    alignItems: 'center',
    marginBottom: SPACING.sm,
    overflow: 'hidden',
    height: 20,
  },
  waveText: {
    fontSize: 20,
    color: COLORS.primaryLight,
    letterSpacing: 4,
    fontWeight: '300',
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
  field: {
    marginBottom: SPACING.md,
  },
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
  loginBtn: {
    marginTop: SPACING.sm,
    borderRadius: RADIUS.lg,
  },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
    gap: 6,
  },
  registerText: {
    color: COLORS.textSecondary,
    fontSize: FONTS.small,
  },
  registerLink: {
    color: COLORS.primary,
    fontSize: FONTS.small,
    fontWeight: '700',
  },

  // 底部
  footer: {
    alignItems: 'center',
    paddingTop: SPACING.lg,
  },
  footerAnimals: {
    fontSize: 22,
    letterSpacing: 8,
  },
});
