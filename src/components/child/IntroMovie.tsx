import React, { useEffect, useRef, useState } from 'react';
import {
  Animated as RNAnimated,
  Easing,
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { chooseMandarin, delivery } from '../../utils/narration';
import { createAudioPlayer } from 'expo-audio';
import { recordings, RECORDING_EDITION } from '../../constants/recordings';
import * as Speech from 'expo-speech';
import Animated, { FadeIn, FadeInUp } from 'react-native-reanimated';
import { COLORS, FONTS, RADIUS, SPACING, hexToRgba } from '../../constants/theme';
import { APP_ICONS } from '../../constants/icons';
import { ANSWERS, getIntroScript, INTRO_EDITION } from '../../constants/introScripts';
import type { CreatureDossierData } from './CreatureDossier';
import { LivingAnimal } from './animations/LivingAnimal';
import { OceanBackdrop } from './animations/OceanBackdrop';

// 先选好普通话音色，再播第一句。每幕读完后按语气留白。
const SCENE_COUNT = 5;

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

// 浏览器刚启动时可能返回空列表，下一次打开故事再查。
async function loadChineseVoice() {
  try {
    return chooseMandarin(await Speech.getAvailableVoicesAsync());
  } catch {
    return undefined;
  }
}

interface Props {
  /** null 表示关闭；传入即开始播放 */
  dossier: CreatureDossierData | null;
  onClose: () => void;
}

export function IntroMovie({ dossier, onClose }: Props) {
  const sceneProgress = useRef(new RNAnimated.Value(0)).current;
  const animRef = useRef<RNAnimated.CompositeAnimation | null>(null);
  const voiceRef = useRef<Promise<string | undefined>>(Promise.resolve(undefined));
  const [failedId, setFailedId] = useState<number>();
  const [replay, setReplay] = useState(0);
  const playerRef = useRef<ReturnType<typeof createAudioPlayer> | null>(null);
  const [revealed, setRevealed] = useState(false);
  const recording = dossier && failedId !== dossier.id && RECORDING_EDITION === INTRO_EDITION
    ? recordings[dossier.id] : undefined;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [done, setDone] = useState(false);

  // 换片重置播放状态：index/paused/done 是组件级 state，
  // 不重置的话第二部短片会「开播即剧终」（停在上一部的完成态）
  useEffect(() => {
    setRevealed(false);
    setFailedId(undefined);
    setIndex(0);
    setPaused(false);
    setDone(false);
  }, [dossier?.id]);

  // 让同一条录音连续播完，字幕跟随播放器时间。暂停时保留播放位置。
  useEffect(() => {
    if (!dossier || !recording) return;
    const id = dossier.id;
    sceneProgress.setValue(0);
    void Speech.stop().catch(() => undefined);
    const fail = () => setFailedId(id);
    try {
      const player = createAudioPlayer(recording.source, { updateInterval: 100 });
      playerRef.current = player;
      const listener = player.addListener('playbackStatusUpdate', status => {
        if (playerRef.current !== player) return;
        if (status.didJustFinish) {
          setIndex(SCENE_COUNT - 1);
          sceneProgress.setValue(1);
          setDone(true);
          setPaused(true);
          return;
        }
        if (!status.playing || !status.duration) return;
        const time = status.currentTime;
        const cues = recording.cues;
        const i = cues.filter(t => t <= time).length;
        setIndex(i);
        const start = cues[i - 1] ?? 0;
        const end = cues[i] ?? status.duration;
        sceneProgress.setValue(Math.min(1, (time - start) / Math.max(0.01, end - start)));
      });
      return () => {
        playerRef.current = null;
        listener.remove();
        player.remove();
      };
    } catch {
      fail();
    }
  }, [dossier?.id, recording, replay, sceneProgress]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !dossier) return;
    if (paused || done) {
      player.pause();
      return;
    }
    try {
      player.play();
    } catch {
      setFailedId(dossier.id);
      return;
    }
    // 资源无法解码或浏览器禁止自动播放时，退回设备朗读。
    // 网页首次下载录音可能超过 3.5 秒，加载期间继续等待，避免截断慢速请求。
    let timer = setTimeout(() => {
      if (player.currentTime > 0) return;
      if (Platform.OS === 'web' && !player.isLoaded) {
        timer = setTimeout(() => {
          if (player.currentTime === 0) setFailedId(dossier.id);
        }, 16500);
      } else {
        setFailedId(dossier.id);
      }
    }, 3500);
    return () => clearTimeout(timer);
  }, [dossier?.id, recording, replay, paused, done]);

  useEffect(() => {
    if (dossier && !recording) voiceRef.current = loadChineseVoice();
  }, [dossier?.id, recording]);

  useEffect(() => {
    if (!dossier || recording || paused || done) return;

    let cancelled = false;
    let advanced = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const script = getIntroScript(dossier.id);
    const lines = script ?? buildNarration(dossier);
    const line = lines[index] ?? '';
    const { rate, pitch, gap, cap } = delivery(line, index);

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

    const speak = (voice?: string) => {
      if (cancelled || advanced || !line) return;
      try {
        // 避免设备跳过不常用的鱼名用字。
        Speech.speak(line.replace('鮟鱇', '安康'), {
          language: 'zh-CN', rate, pitch, voice,
          onDone: () => {
            if (cancelled || advanced) return;
            timers.forEach(clearTimeout);
            timers.push(setTimeout(advance, gap));
          },
          onError: () => {
            if (voice) speak();
          },
        });
      } catch {
        // 无语音支持时保留字幕和自动翻页。
      }
    };
    // 等上句停稳，避免异步停止误伤新句。设备查询过慢时让系统自行选普通话。
    const timeout = new Promise<undefined>(resolve => {
      timers.push(setTimeout(() => resolve(undefined), 600));
    });
    void Promise.all([
      Speech.stop().catch(() => undefined),
      Promise.race([voiceRef.current, timeout]),
    ]).then(([, voice]) => speak(voice));

    // 兜底：即使语音没回调（引擎缺失、被系统打断），这一句也不会卡住
    timers.push(setTimeout(advance, cap));

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      animRef.current?.stop();
      void Speech.stop().catch(() => undefined);
    };
    // dossier?.id 变化 = 换了一部「片子」，需要从头播
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dossier?.id, recording, index, paused, done]);

  // 只在孩子主动翻答案后读出，给不识字的孩子留足猜的时间。
  useEffect(() => {
    if (!dossier || !done || !revealed) return;
    const answer = ANSWERS[dossier.id];
    if (!answer) return;
    Speech.speak(answer, { language: 'zh-CN', rate: 0.9, pitch: 1 });
    return () => { void Speech.stop().catch(() => undefined); };
  }, [dossier?.id, done, revealed]);

  if (!dossier) return null;

  const theme = THEME[dossier.theme];
  const script = getIntroScript(dossier.id);
  // 两段即兴独白的提问在片尾出现，没播完时跟着原声显示对白。
  const scenes = buildScenes(dossier, done ? script : recording?.captions ?? script);
  const showScale = dossier.id === 110 && (done ? revealed : index === (recording ? 3 : 2));
  const answer = ANSWERS[dossier.id];
  const canReveal = done && answer && !revealed;

  function handleClose() {
    onClose();
  }

  function togglePlay() {
    if (done) {
      setRevealed(false);
      setReplay(n => n + 1);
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
              {showScale ? (
                <Image source={require('../../../assets/tooth-scale.png')} style={{ width: 256, height: 90 }}
                  resizeMode="contain" accessibilityLabel="带牙根的牙和一根大香蕉一样长" />
              ) : <LivingAnimal
                friendId={dossier.id}
                motion={dossier.motion}
                size={index === 0 ? 128 : 92}
                intensity={1.1}
                glowColor={dossier.color}
              />}
            </View>

            <Animated.View key={index} entering={FadeInUp.duration(320)} style={styles.captionBox}>
              <View style={[styles.eyebrowChip, { backgroundColor: hexToRgba(dossier.color, 0.18) }]}>
                <View style={[styles.eyebrowDot, { backgroundColor: dossier.color }]} />
                <Text style={styles.eyebrow}>{(done && revealed) || (!done && recording?.captions) ? dossier.name : scenes[index].eyebrow}</Text>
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
                {done && revealed ? answer : scenes[index].main}
              </Text>
              {showScale && !done && recording && <Text style={styles.sub}>有的和一根大香蕉差不多长！</Text>}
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
                {done ? (canReveal ? '先猜一猜，再看答案' : '点一下小伙伴，再听一遍') : paused ? '已暂停' : '点一下画面，停一停'}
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
                  {done ? '再听一遍' : paused ? '继续' : '暂停'}
                </Text>
              </Pressable>
              <Pressable
                onPress={canReveal ? () => setRevealed(true) : handleClose}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: theme.accent },
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryBtnText}>{canReveal ? '看答案' : '合上图鉴'}</Text>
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



/** 有手写稿时按稿子出分镜（画面文字 = 正在朗读的那句，音画同步） */
function buildScenes(dossier: CreatureDossierData, script?: string[]): Scene[] {
  if (script && script.length >= SCENE_COUNT) {
    return script.map((main, i) => ({
      kind: i === SCENE_COUNT - 1 ? 'outro' : 'line',
      eyebrow: i === SCENE_COUNT - 1 ? '轮到你啦' : dossier.name,
      main,
    }));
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
      sub: '下次见！',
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
    `${dossier.name}，下次见！`,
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
