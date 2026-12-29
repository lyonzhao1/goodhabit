import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, AppState } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';

/** 连续前台使用多久提醒休息（秒）：20 分钟，符合幼儿用眼建议 */
const REST_AFTER_SECONDS = 20 * 60;

/**
 * 用眼休息提示：儿童模式连续前台 20 分钟弹一次温和提醒，
 * 点「休息好啦」关闭并重新计时；切后台即中断连续计时。
 * 与「健康习惯」的产品定位一致，而不是鼓励无限刷。
 *
 * 性能：1s 定时器只累加 ref，不触发渲染；仅跨越阈值时 setState 一次。
 */
export default function RestReminder() {
  const [show, setShow] = useState(false);
  const secondsRef = useRef(0);
  const shownRef = useRef(false);

  useEffect(() => {
    const timer = setInterval(() => {
      if (AppState.currentState !== 'active' || shownRef.current) return;
      secondsRef.current += 1;
      if (secondsRef.current >= REST_AFTER_SECONDS) {
        shownRef.current = true;
        setShow(true);
      }
    }, 1000);

    const sub = AppState.addEventListener('change', (state) => {
      // 离开前台中断连续计时
      if (state !== 'active') secondsRef.current = 0;
    });

    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  function dismiss() {
    secondsRef.current = 0;
    shownRef.current = false;
    setShow(false);
  }

  return (
    <Modal visible={show} transparent animationType="fade" onRequestClose={dismiss}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <MaterialCommunityIcons name="eye-outline" size={40} color={COLORS.primary} />
          <Text style={styles.title}>眼睛休息一下</Text>
          <Text style={styles.desc}>
            已经玩了好一会儿啦。{'\n'}放下平板，看看窗外远处 20 秒，{'\n'}让眼睛歇一歇再回来摘星星。
          </Text>
          <TouchableOpacity style={styles.btn} onPress={dismiss} accessibilityRole="button">
            <Text style={styles.btnText}>休息好啦，继续</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(8,6,24,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.xxl,
    padding: SPACING.xl,
    alignItems: 'center',
    gap: SPACING.sm,
    width: '100%',
    maxWidth: 340,
  },
  title: { fontSize: FONTS.h3, fontWeight: '800', color: COLORS.textPrimary },
  desc: {
    fontSize: FONTS.small,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.sm,
  },
  btn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.full,
    width: '100%',
    alignItems: 'center',
  },
  btnText: { color: '#FFFFFF', fontSize: FONTS.body, fontWeight: '800' },
});