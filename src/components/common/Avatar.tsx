import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, FONTS, RADIUS } from '../../constants/theme';

interface AvatarProps {
  name: string;
  color: string;
  size?: number;
  fontSize?: number;
}

export function Avatar({ name, color, size = 48, fontSize }: AvatarProps) {
  const initials = name.slice(0, 1);
  const actualFontSize = fontSize ?? size * 0.45;

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
      ]}
    >
      <Text style={[styles.text, { fontSize: actualFontSize }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: COLORS.white,
    fontWeight: '700',
  },
});
