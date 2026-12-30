import React from 'react';
import { Text, StyleSheet, View, StyleProp, TextStyle } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { IconSpec } from '../../constants/icons';
import Sticker, { stickerFor } from './Sticker';
import DinoIcons from './DinoIcons';

interface VisualIconProps {
  spec: IconSpec;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle>;
}

/**
 * 渲染任务 / 礼物 / 收集物的图标：
 * - mci / ion 矢量图标优先（全平台一致、可着色），颜色取类别色 tint
 * - emoji 仅在家长显式选择或收集物时使用（保留童趣）
 *
 * emoji 用固定 lineHeight 包一层，避免不同平台 emoji 字体基线不一致
 * 导致整行文字跳动。
 */
export default function VisualIcon({ spec, size = 24, color = '#FFFFFF', style }: VisualIconProps) {
  const key = spec.friendId ?? spec.mci ?? spec.emoji ?? spec.ion;
  if (key && stickerFor(key)) return <Sticker id={key} size={size * 1.12} />;

  if (spec.dino) {
    return (
      <View style={styles.ionWrap}>
        <DinoIcons name={spec.dino} size={Math.round(size * 1.15)} color={spec.tint ?? color} />
      </View>
    );
  }

  if (spec.mci) {
    return (
      <View style={styles.ionWrap}>
        <MaterialCommunityIcons
          name={spec.mci}
          size={Math.round(size * 1.05)}
          color={spec.tint ?? color}
        />
      </View>
    );
  }

  if (spec.ion) {
    return (
      <View style={styles.ionWrap}>
        <Ionicons
          name={spec.ion}
          size={Math.round(size * 0.95)}
          color={spec.tint ?? color}
        />
      </View>
    );
  }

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

const styles = StyleSheet.create({
  emoji: { textAlign: 'center' },
  ionWrap: { alignItems: 'center', justifyContent: 'center' },
});