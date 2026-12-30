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
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signIn } from '../../src/services/authService';
import { useAuthStore } from '../../src/store/authStore';
import { useModeStore } from '../../src/store/modeStore';
import { Button } from '../../src/components/common/Button';
import { notify } from '../../src/utils/dialog';
import { humanizeAuthError } from '../../src/utils/authErrors';
import { APP_ICONS } from '../../src/constants/icons';
import { COLORS, FONTS, RADIUS, SPACING, AUTH_GRADIENT } from '../../src/constants/theme';

// 漂浮的星星月亮
const FLOATING_STARS = ['✦', '·', '✧', '·', '✦', '✧', '·', '✦'];

function FloatingStar({ emoji, index }: { emoji: string; index: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const duration = 3000 + index * 500;
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration, delay: index * 400, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -14] });
  const opacity = anim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.5, 1, 0.5] });

  return (
    <Animated.Text style={[styles.floatingStar, { transform: [{ translateY }], opacity }]}>
      {emoji}
    </Animated.Text>
  );
}

// 记住上次登录邮箱（非敏感），万一真要重登也是一 tap；密码绝不落地
const LAST_EMAIL_KEY = 'goodhabit-last-email';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { setSession } = useAuthStore();
  const { setMode } = useModeStore();

  // 自动填上次邮箱
  useEffect(() => {
    AsyncStorage.getItem(LAST_EMAIL_KEY)
      .then((v) => {
        if (v) setEmail(v);
      })
      .catch(() => {});
  }, []);

  // 星星闪烁装饰动画
  const twinkle = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(twinkle, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(twinkle, { toValue: 0, duration: 1500, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  const twinkleOpacity = twinkle.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });

  async function handleLogin() {
    if (!email.trim() || !password.trim()) {
      notify('提示', '请填写邮箱和密码');
      return;
    }
    setLoading(true);
    try {
      const data = await signIn(email.trim(), password);
      if (!data.session) {
        notify('还差一步', '去收件箱点一下验证链接，再回来登录就好');
        return;
      }
      setSession(data.session);
      // 记住邮箱供下次自动填（密码不存）
      AsyncStorage.setItem(LAST_EMAIL_KEY, email.trim()).catch(() => {});
      // 登录成功一律回到家长模式（儿童模式可能是上次持久化残留的）
      setMode('parent');
      router.replace('/(parent)');
    } catch (e: any) {
      notify('登录失败', humanizeAuthError(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      {/* 星空渐变背景 */}
      <LinearGradient
        colors={AUTH_GRADIENT.colors as [string, string, string, string]}
        start={AUTH_GRADIENT.start}
        end={AUTH_GRADIENT.end}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">

            {/* 漂浮星星区 */}
            <View style={styles.starsZone}>
              {FLOATING_STARS.map((emoji, i) => (
                <FloatingStar key={i} emoji={emoji} index={i} />
              ))}
            </View>

            {/* Logo 区 */}
            <View style={styles.header}>
              <View style={styles.logoCircle}>
                <Sticker id={15} size={84} />
              </View>
              <Text style={styles.appName}>好习惯</Text>
              <Animated.Text style={[styles.tagline, { opacity: twinkleOpacity }]}>
                每天摘一颗星，养成好习惯
              </Animated.Text>
            </View>

            {/* 星星装饰条 */}
            <View style={styles.starDecor}>
              <Text style={styles.starDecorText}>· ★ · ★ · ★ · ★ · ★ ·</Text>
            </View>

            {/* 登录表单 */}
            <View style={styles.form}>
              <Text style={styles.title}>欢迎回来</Text>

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
                  <Text style={styles.label}>密码</Text>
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

              <Button
                title="登录"
                onPress={handleLogin}
                loading={loading}
                size="lg"
                style={styles.loginBtn}
              />

              <View style={styles.registerRow}>
                <Text style={styles.registerText}>还没有账号？</Text>
                <Link href="/(auth)/register" asChild>
                  <TouchableOpacity>
                    <Text style={styles.registerLink}>立即加入 →</Text>
                  </TouchableOpacity>
                </Link>
              </View>

              <Link href="/(auth)/forgot" asChild>
                <TouchableOpacity style={styles.forgotRow} accessibilityRole="button">
                  <Text style={styles.forgotText}>忘记密码？用邮箱找回</Text>
                </TouchableOpacity>
              </Link>
            </View>

            {/* 底部标语 */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>{Platform.OS === "web" ? "在 Safari 点「共享」→「添加到主屏幕」" : "自律的最高境界，是自我驱动。"}</Text>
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

  // 漂浮星星区
  starsZone: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: SPACING.md,
    paddingBottom: SPACING.xs,
    flexWrap: 'wrap',
  },
  floatingStar: { fontSize: 26, marginHorizontal: 4, marginBottom: 4 },

  // Logo
  header: { alignItems: 'center', paddingBottom: SPACING.lg },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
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
  logo: { fontSize: 52 },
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
    color: 'rgba(255,255,255,0.85)',
    textAlign: 'center',
    paddingHorizontal: SPACING.xl,
  },

  // 星星装饰
  starDecor: { alignItems: 'center', marginBottom: SPACING.sm, height: 20 },
  starDecorText: {
    fontSize: 14,
    color: 'rgba(255,215,0,0.7)',
    letterSpacing: 2,
  },

  // 表单（轻微透明玻璃态）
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
  loginBtn: { marginTop: SPACING.sm, borderRadius: RADIUS.lg },
  registerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SPACING.lg,
    gap: 6,
  },
  registerText: { color: COLORS.textSecondary, fontSize: FONTS.small },
  registerLink: { color: COLORS.primary, fontSize: FONTS.small, fontWeight: '700' },
  forgotRow: { alignItems: 'center', marginTop: SPACING.sm },
  forgotText: { color: COLORS.textSecondary, fontSize: FONTS.tiny, textDecorationLine: 'underline' },

  // 底部标语
  footer: { alignItems: 'center', paddingTop: SPACING.lg },
  footerText: { fontSize: FONTS.small, color: 'rgba(255,255,255,0.6)', fontStyle: 'italic' },
});
