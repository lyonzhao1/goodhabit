import React from 'react';
import { Text, StyleSheet, View, StyleProp, TextStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { IconSpec } from '../../constants/icons';

interface VisualIconProps {
  spec: IconSpec;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

/**
 * 渲染任务 / 礼物 / 收集物的图标：
 * - 有 emoji 时用 emoji（保留童趣）
 * - 没有 emoji 时用矢量图标兜底（稳定、可着色）
 *
 * emoji 用固定 lineHeight 包一层，避免不同平台 emoji 字体基线不一致
 * 导致整行文字跳动。
 */
export default function VisualIcon({ spec, size = 24, color = '#FFFFFF', style }: VisualIconProps) {
  if (spec.emoji) {
    return (
      <Text
        style={[
          styles.emoji,
          { fontSize: size, lineHeight: Math.round(size * 1.15) },
          style,
        ]}
        allowFontScaling={false}
      >
        {spec.emoji}
      </Text>
    );
  }

  return (
    <View style={styles.ionWrap}>
      <Ionicons
        name={spec.ion ?? 'help-circle-outline'}
        size={Math.round(size * 0.95)}
        color={color}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  emoji: { textAlign: 'center' },
  ionWrap: { alignItems: 'center', justifyContent: 'center' },
});
