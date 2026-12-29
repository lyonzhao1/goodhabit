import React, { useEffect, useRef, useState } from 'react';
import {
  Animated as RNAnimated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Speech from 'expo-speech';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { COLORS, FONTS, RADIUS, SPACING, hexToRgba } from '../../constants/theme';
import { APP_ICONS } from '../../constants/icons';
import { getIntroScript } from '../../constants/introScripts';
import type { CreatureDossierData } from './CreatureDossier';
import { LivingAnimal } from './animations/LivingAnimal';
import { OceanBackdrop } from './animations/OceanBackdrop';

/**
 * IntroMovie —— 10 秒图鉴短片（中文语音解说）
 *
 * 内容：优先使用 introScripts.ts 里手写的「人话」稿（对 4~5 岁小孩说话），
 * 没有手写稿时再退回图鉴字段自动拼句，保证新增动物也能播。
 *
 * 声音：expo-speech 调系统中文 TTS，逐幕朗读。
 * 为了不像机器播报，做了三件事：
 * 1. 稿子本身就按口语写（短句 + 提问 + 比喻），这是最关键的一步；
 * 2. 每一幕用不同的语速/音高（开场兴奋、秘密放慢、收尾上扬）；
 * 3. 优先挑设备上的中文女声（如系统里有多个中文语音），选不到就用默认中文。
 *
 * 节奏：以「这一句读完」为主要推进信号（onDone 后停 0.45 秒进入下一幕），
 * 同时按字数给每一幕设时长上限：
 * - 设备有中文 TTS → 语速自然、不会被截断；
 * - 设备没有 TTS / 静音 → 按上限时间继续播，不会卡住。
 *
 * 注意：expo-speech 是原生模块，加它必须重新构建安装包，OTA 更新无法新增原生能力。
 */

/** 五个分镜 */
const SCENE_COUNT = 5;
/** 一句话读完后的留白，让孩子消化一下 */
const GAP_AFTER_SPEECH = 450;

/** 每一幕的语速与音高：开场兴奋，中间平缓，秘密放慢，收尾上扬 */
const SPEECH_STYLE = [
  { rate: 1.0, pitch: 1.12 },
  { rate: 0.98, pitch: 1.05 },
  { rate: 0.98, pitch: 1.05 },
  { rate: 0.95, pitch: 1.08 },
  { rate: 0.95, pitch: 1.13 },
];

const THEME = {
  ocean: {
    gradient: ['#061726', '#0F3550', '#1B5E7E'] as [string, string, string],
    accent: '#7EC8E3',
  },
  land: {
    gradient: ['#1B1206', '#3A2413', '#6B4423'] as [string, string, string],
    accent: '#FFB347',
  },
} as const;

/**
 * 按字数估算这一幕的时长上限（毫秒）。
 * 中文 TTS 大约每秒 5~6 个字，再留 0.8 秒起播与收尾余量。
 */
function sceneCap(text: string): number {
  return Math.min(7000, Math.max(2200, Math.round(text.length * 205 + 800)));
}

/** 设备上的中文语音只查一次，优先挑女声（多数设备的默认中文音色偏播报） */
let voicePromise: Promise<string | undefined> | null = null;
function loadChineseVoice(): Promise<string | undefined> {
  if (!voicePromise) {
    voicePromise = (async () => {
      try {
        const voices = await Speech.getAvailableVoicesAsync();
        const zh = voices.filter((v) => (v.language || '').toLowerCase().startsWith('zh'));
        if (zh.length === 0) return undefined;
        const preferred = zh.find((v) =>
          /xiaoxiao|xiaoyi|tingting|huihui|meijia|female|女/i.test(
            `${v.name} ${v.identifier}`
          )
        );
        return (preferred ?? zh[0]).identifier;
      } catch {
        // Android 11+ 没声明 TTS 查询权限时会走到这里，用默认语音即可
        return undefined;
      }
    })();
  }
  return voicePromise;
}

/**
 * 朗读一句话。
 * 指定了 voice 但设备不认时，自动用默认语音重试一次，避免整段没声音。
 */
function speakLine(
  text: string,
  style: { rate: number; pitch: number },
  voice: string | undefined,
  onDone: () => void
) {
  const speak = (withVoice: boolean) => {
    try {
      Speech.speak(text, {
        language: 'zh-CN',
        rate: style.rate,
        pitch: style.pitch,
        ...(withVoice && voice ? { voice } : {}),
        onDone,
        onError: () => {
          if (withVoice && voice) speak(false);
        },
      });
    } catch {
      // TTS 完全不可用时由时长上限推进
    }
  };
  speak(true);
}

interface Props {
  /** null 表示关闭；传入即开始播放 */
  dossier: CreatureDossierData | null;
  onClose: () => void;
}

export function IntroMovie({ dossier, onClose }: Props) {
  const sceneProgress = useRef(new RNAnimated.Value(0)).current;
  const animRef = useRef<RNAnimated.CompositeAnimation | null>(null);
  const voiceRef = useRef<string | undefined>(undefined);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);

  // 换片重置播放状态：index/paused/done 是组件级 state，
  // 不重置的话第二部短片会「开播即剧终」（停在上一部的完成态）
  useEffect(() => {
    setIndex(0);
    setPaused(false);
    setDone(false);
  }, [dossier?.id]);

  // 换片时查一次设备语音，后续每一幕复用
  useEffect(() => {
    if (!dossier) return;
    let alive = true;
    loadChineseVoice().then((v) => {
      if (alive) voiceRef.current = v;
    });
    return () => {
      alive = false;
    };
  }, [dossier?.id]);

  useEffect(() => {
    if (!dossier || paused || done) return;

    let cancelled = false;
    let advanced = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const script = getIntroScript(dossier.id);
    const lines = script ?? buildNarration(dossier);
    const line = lines[index] ?? '';
    const cap = sceneCap(line);

    sceneProgress.setValue(0);
    animRef.current?.stop();
    animRef.current = RNAnimated.timing(sceneProgress, {
      toValue: 1,
      duration: cap,
      easing: Easing.linear,
      // 需要读 value 驱动分镜切换，因此不能用原生驱动
      useNativeDriver: false,
    });
    animRef.current.start();

    const advance = () => {
      if (cancelled || advanced) return;
      advanced = true;
      timers.forEach(clearTimeout);
      if (index < SCENE_COUNT - 1) {
        setIndex((i) => i + 1);
      } else {
        setDone(true);
        setPaused(true);
      }
    };

    if (line) {
      Speech.stop();
      speakLine(line, SPEECH_STYLE[index] ?? SPEECH_STYLE[1], voiceRef.current, () => {
        if (cancelled) return;
        timers.push(setTimeout(advance, GAP_AFTER_SPEECH));
      });
    }

    // 兜底：即使语音没回调（引擎缺失、被系统打断），这一句也不会卡住
    timers.push(setTimeout(advance, cap));

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      animRef.current?.stop();
      Speech.stop();
    };
    // dossier?.id 变化 = 换了一部「片子」，需要从头播
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dossier?.id, index, paused, done]);

  if (!dossier) return null;

  const theme = THEME[dossier.theme];
  const script = getIntroScript(dossier.id);
  const scenes = buildScenes(dossier, script);

  function handleClose() {
    Speech.stop();
    onClose();
  }

  function togglePlay() {
    if (done) {
      setIndex(0);
      setDone(false);
      setPaused(false);
      return;
    }
    setPaused((v) => !v);
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={handleClose}>
      <LinearGradient colors={theme.gradient} style={styles.fill}>
        {/* 氛围背景：海洋篇 = 气泡 + 水面光柱；恐龙篇 = 暖色浮尘（史前黄昏感） */}
        <OceanBackdrop
          bubbleCount={12}
          showShafts={dossier.theme === 'ocean'}
          bubbleColor={
            dossier.theme === 'ocean' ? 'rgba(255,255,255,0.4)' : 'rgba(255,190,120,0.3)'
          }
        />
        <SafeAreaView style={styles.fill} edges={['top', 'bottom']}>
          {/* ===== 顶部：关闭 + 分段进度 ===== */}
          <View style={styles.topBar}>
            <View style={styles.segments}>
              {Array.from({ length: SCENE_COUNT }, (_, i) => (
                <View key={i} style={styles.segmentTrack}>
                  {i < index || done ? (
                    <View
                      style={[
                        styles.segmentFill,
                        { backgroundColor: theme.accent, width: '100%' },
                      ]}
                    />
                  ) : i === index ? (
                    <RNAnimated.View
                      style={[
                        styles.segmentFill,
                        {
                          backgroundColor: theme.accent,
                          width: sceneProgress.interpolate({
                            inputRange: [0, 1],
                            outputRange: ['0%', '100%'],
                            extrapolate: 'clamp',
                          }),
                        },
                      ]}
                    />
                  ) : null}
                </View>
              ))}
            </View>
            <Pressable
              onPress={handleClose}
              hitSlop={12}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="关闭介绍"
            >
              <Ionicons name={APP_ICONS.close} size={26} color="rgba(255,255,255,0.85)" />
            </Pressable>
          </View>

          {/* ===== 舞台 ===== */}
          <Pressable style={styles.stage} onPress={togglePlay} accessibilityRole="button">
            <View style={styles.animateWrap}>
              {/* 聚光灯：动物主题色的柔光圆盘，把视线集中到主角身上 */}
              <View
                pointerEvents="none"
                style={[styles.spotlight, { backgroundColor: hexToRgba(dossier.color, 0.2) }]}
              />
              <View
                pointerEvents="none"
                style={[styles.spotlightCore, { backgroundColor: hexToRgba(dossier.color, 0.16) }]}
              />
              <LivingAnimal
                emoji={dossier.emoji}
                glyph={dossier.glyph}
                motion={dossier.motion}
                size={index === 0 ? 128 : 92}
                intensity={1.1}
                glowColor={dossier.color}
              />
            </View>

            <Animated.View key={index} entering={FadeInUp.duration(320)} style={styles.captionBox}>
              <View style={[styles.eyebrowChip, { backgroundColor: hexToRgba(dossier.color, 0.18) }]}>
                <View style={[styles.eyebrowDot, { backgroundColor: dossier.color }]} />
                <Text style={styles.eyebrow}>{scenes[index].eyebrow}</Text>
              </View>
              <Text
                style={[
                  scenes[index].kind === 'name' ? styles.name : styles.body,
                  scenes[index].kind === 'fact' && styles.factBody,
                  scenes[index].kind === 'name' && {
                    textShadowColor: hexToRgba(dossier.color, 0.65),
                    textShadowRadius: 18,
                    textShadowOffset: { width: 0, height: 0 },
                  },
                ]}
              >
                {scenes[index].main}
              </Text>
              {scenes[index].sub ? <Text style={styles.sub}>{scenes[index].sub}</Text> : null}
            </Animated.View>

            {paused && !done ? (
              <Animated.View entering={FadeIn.duration(160)} style={styles.pauseBadge}>
                <Ionicons name={APP_ICONS.enable} size={16} color="rgba(255,255,255,0.8)" />
                <Text style={styles.pauseText}>轻点继续</Text>
              </Animated.View>
            ) : null}
          </Pressable>

          {/* ===== 底部：控制 ===== */}
          <View style={styles.footer}>
            <View style={styles.hintRow}>
              <Ionicons
                name={done ? APP_ICONS.check : APP_ICONS.sparkles}
                size={12}
                color="rgba(255,255,255,0.45)"
              />
              <Text style={styles.hint}>
                {done ? '介绍看完啦' : paused ? '已暂停' : '有语音解说，轻点画面可以暂停'}
              </Text>
            </View>
            <View style={styles.footerBtns}>
              <Pressable
                onPress={togglePlay}
                style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
                accessibilityRole="button"
              >
                <Ionicons
                  name={done ? APP_ICONS.refresh : paused ? APP_ICONS.enable : APP_ICONS.disable}
                  size={16}
                  color="rgba(255,255,255,0.9)"
                />
                <Text style={styles.ghostBtnText}>
                  {done ? '再看一遍' : paused ? '继续' : '暂停'}
                </Text>
              </Pressable>
              <Pressable
                onPress={handleClose}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: theme.accent },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryBtnText}>我记住啦</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </LinearGradient>
    </Modal>
  );
}

interface Scene {
  kind: 'name' | 'stats' | 'fact' | 'outro' | 'line';
  eyebrow: string;
  main: string;
  sub?: string;
}

const SCRIPT_EYEBROWS = [
  '认识一下新朋友',
  '它长什么样',
  '它的小秘密',
  '你知道吗？',
  '记住它啦',
];

/** 有手写稿时按稿子出分镜（画面文字 = 正在朗读的那句，音画同步） */
function buildScenes(dossier: CreatureDossierData, script?: string[]): Scene[] {
  if (script && script.length >= SCENE_COUNT) {
    return [
      {
        kind: 'name',
        eyebrow: SCRIPT_EYEBROWS[0],
        main: dossier.name,
        sub: dossier.enName || dossier.category,
      },
      { kind: 'line', eyebrow: SCRIPT_EYEBROWS[1], main: script[1] },
      { kind: 'line', eyebrow: SCRIPT_EYEBROWS[2], main: script[2] },
      { kind: 'fact', eyebrow: SCRIPT_EYEBROWS[3], main: script[3] },
      {
        kind: 'outro',
        eyebrow: dossier.badge?.text ?? dossier.category,
        main: script[4],
      },
    ];
  }

  // 兜底：没有手写稿时用图鉴字段拼分镜
  const [first, second, third, fourth] = dossier.stats;
  return [
    {
      kind: 'name',
      eyebrow: '认识一下新朋友',
      main: dossier.name,
      sub: dossier.enName || dossier.category,
    },
    {
      kind: 'stats',
      eyebrow: '它的名片',
      main: `${first.label} · ${first.value}`,
      sub: second ? `${second.label} · ${second.value}` : undefined,
    },
    {
      kind: 'stats',
      eyebrow: '还有这些秘密',
      main: third ? `${third.label} · ${third.value}` : dossier.category,
      sub: fourth ? `${fourth.label} · ${fourth.value}` : dossier.badge?.text,
    },
    {
      kind: 'fact',
      eyebrow: '你知道吗？',
      main: dossier.facts[0] ?? dossier.category,
    },
    {
      kind: 'outro',
      eyebrow: dossier.badge?.text ?? dossier.category,
      main: dossier.description,
      sub: '记住这位朋友啦！',
    },
  ];
}

/** 没有手写稿时的朗读文本：把字段拼成人话，符号先转成读得顺口的说法 */
function buildNarration(dossier: CreatureDossierData): string[] {
  const first = dossier.stats[0];
  const third = dossier.stats[2] ?? dossier.stats[1];

  return [
    `这是${dossier.name}。`,
    first ? `${first.label}，${speakable(first.value)}。` : '',
    third ? `${third.label}，${speakable(third.value)}。` : '',
    `你知道吗？${firstClause(dossier.facts[0] ?? dossier.category)}。`,
    `记住${dossier.name}啦！`,
  ];
}

function speakable(text: string): string {
  return text
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/~/g, '到')
    .replace(/[·•]/g, '，')
    .replace(/——/g, '，')
    .replace(/[—–]/g, '到')
    .replace(/\s+/g, ' ')
    .replace(/，\s*。/g, '。')
    .trim();
}

function firstClause(text: string, max = 26): string {
  const cleaned = text.replace(/[“”"]/g, '');
  const parts = cleaned.split(/[，。；、！!？?]/).filter(Boolean);
  let out = '';
  for (const part of parts) {
    if (out && (out + part).length > max) break;
    out += part;
  }
  return out || cleaned.slice(0, max);
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
  },
  segments: { flex: 1, flexDirection: 'row', gap: 4 },
  segmentTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
  },
  segmentFill: { height: '100%', borderRadius: 2 },
  closeBtn: { padding: 4 },

  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  animateWrap: { height: 220, alignItems: 'center', justifyContent: 'center' },
  spotlight: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
  },
  spotlightCore: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
  },
  captionBox: { alignItems: 'center', marginTop: SPACING.sm, minHeight: 190 },
  eyebrowChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    marginBottom: SPACING.sm,
  },
  eyebrowDot: { width: 7, height: 7, borderRadius: 4 },
  eyebrow: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.8)',
  },
  name: {
    fontSize: 40,
    fontWeight: '900',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  body: {
    fontSize: FONTS.h3,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 30,
  },
  factBody: {
    fontSize: FONTS.large,
    lineHeight: 33,
    fontWeight: '700',
  },
  sub: {
    fontSize: FONTS.small,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    marginTop: SPACING.sm,
    lineHeight: 24,
  },
  pauseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: SPACING.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  pauseText: { fontSize: 12, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },

  footer: { paddingHorizontal: SPACING.lg, paddingBottom: SPACING.sm },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginBottom: SPACING.sm,
  },
  hint: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.45)',
  },
  footerBtns: { flexDirection: 'row', gap: SPACING.sm },
  ghostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  ghostBtnText: { color: 'rgba(255,255,255,0.9)', fontSize: FONTS.body, fontWeight: '700' },
  primaryBtn: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { color: COLORS.textPrimary, fontSize: FONTS.body, fontWeight: '900' },
  pressed: { opacity: 0.85 },
});

export default IntroMovie;
