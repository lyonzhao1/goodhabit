import Sticker from '../../src/components/common/Sticker';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Animated,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { router, Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signUp } from '../../src/services/authService';
import { Button } from '../../src/components/common/Button';
import { notify } from '../../src/utils/dialog';
import { humanizeAuthError } from '../../src/utils/authErrors';
import { APP_ICONS } from '../../src/constants/icons';
import { COLORS, FONTS, RADIUS, SPACING, AUTH_GRADIENT } from '../../src/constants/theme';

const FLOATING_STARS = ['✦', '·', '✧', '·', '✦', '✧', '·', '✦'];

function FloatingStar({ emoji, index }: { emoji: string; index: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const duration = 2500 + index * 400;
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration, delay: index * 300, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const opacity = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1, 0.5] });

  return (
    <Animated.Text style={[styles.floatingStar, { transform: [{ translateY }], opacity }]}>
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
      notify('提示', '请填写邮箱和密码');
      return;
    }
    if (password.length < 6) {
      notify('提示', '密码长度至少6位');
      return;
    }
    if (password !== confirmPassword) {
      notify('提示', '两次输入的密码不一致');
      return;
    }

    setLoading(true);
    try {
      await signUp(email.trim(), password);
      notify('注册成功', '欢迎加入好习惯！快去登录开始摘星之旅吧！', () =>
        router.replace('/(auth)/login')
      );
    } catch (e: any) {
      notify('注册失败', humanizeAuthError(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient
        colors={AUTH_GRADIENT.colors as [string, string, string, string]}
        start={AUTH_GRADIENT.start}
        end={AUTH_GRADIENT.end}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">

            {/* 漂浮星星 */}
            <View style={styles.starsZone}>
              {FLOATING_STARS.map((emoji, i) => (
                <FloatingStar key={i} emoji={emoji} index={i} />
              ))}
            </View>

            {/* Logo */}
            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Sticker id={15} size={84} />
              </View>
              <Text style={styles.appName}>好习惯</Text>
              <Text style={styles.tagline}>创建账号，开启摘星之旅</Text>
            </View>

            {/* 表单 */}
            <View style={styles.form}>
              <Text style={styles.title}>加入好习惯</Text>

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Ionicons name="mail-outline" size={14} color={COLORS.nightSkyMid} />
                  <Text style={styles.label}>邮箱</Text>
                </View>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="请输入邮箱"
                  placeholderTextColor="rgba(100,80,160,0.5)"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Ionicons name="lock-closed-outline" size={14} color={COLORS.nightSkyMid} />
                  <Text style={styles.label}>密码（至少6位）</Text>
                </View>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="请输入密码"
                  placeholderTextColor="rgba(100,80,160,0.5)"
                  secureTextEntry
                />
              </View>

              <View style={styles.field}>
                <View style={styles.labelRow}>
                  <Ionicons name="lock-closed-outline" size={14} color={COLORS.nightSkyMid} />
                  <Text style={styles.label}>确认密码</Text>
                </View>
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="再输入一次密码"
                  placeholderTextColor="rgba(100,80,160,0.5)"
                  secureTextEntry
                />
              </View>

              <Button
                title="注册"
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

            {/* 底部标语 */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>自律的最高境界，是自我驱动。</Text>
            </View>

          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },

  starsZone: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
  },
  floatingStar: { fontSize: 26 },

  header: { alignItems: 'center', paddingBottom: SPACING.lg },
  logoCircle: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
    shadowColor: '#13796F',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.6,
    shadowRadius: 20,
    elevation: 8,
  },
  logo: { fontSize: 44 },
  appName: {
    fontSize: FONTS.heading + 4,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: SPACING.xs,
    letterSpacing: 4,
    textShadowColor: 'rgba(19,121,111,0.8)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 10,
  },
  tagline: {
    fontSize: FONTS.small,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },

  form: {
    backgroundColor: 'rgba(255,255,255,0.93)',
    borderRadius: RADIUS.xxl,
    padding: SPACING.lg,
    shadowColor: '#115163',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 8,
  },
  title: {
    fontSize: FONTS.title,
    fontWeight: '800',
    color: COLORS.nightSky,
    marginBottom: SPACING.lg,
    textAlign: 'center',
  },
  field: { marginBottom: SPACING.md },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: SPACING.xs,
  },
  label: {
    fontSize: FONTS.small,
    fontWeight: '700',
    color: COLORS.nightSkyMid,
  },
  input: {
    borderWidth: 2,
    borderColor: 'rgba(19,121,111,0.2)',
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 4,
    fontSize: FONTS.regular,
    color: COLORS.nightSky,
    backgroundColor: 'rgba(19,121,111,0.05)',
  },
  registerBtn: { marginTop: SPACING.sm, borderRadius: RADIUS.lg },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
    gap: 6,
  },
  loginText: { color: COLORS.textSecondary, fontSize: FONTS.small },
  loginLink: { color: COLORS.primary, fontSize: FONTS.small, fontWeight: '700' },

  footer: { alignItems: 'center', paddingTop: SPACING.lg },
  footerText: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.6)', fontStyle: 'italic' },
});
