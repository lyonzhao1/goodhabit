import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, RADIUS, SPACING, FONTS } from '../../constants/theme';

interface PointsBadgeProps {
  points: number;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  color?: string;
}

export function PointsBadge({
  points,
  label = '积分',
  size = 'md',
  color = COLORS.accent,
}: PointsBadgeProps) {
  return (
    <View style={[styles.container, { backgroundColor: color + '22' }]}>
      <Text style={[styles.points, styles[`points_${size}`], { color }]}>
        ⭐ {points}
      </Text>
      {label ? (
        <Text style={[styles.label, { color }]}>{label}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    gap: 2,
  },
  points: {
    fontWeight: '700',
  },
  points_sm: { fontSize: FONTS.small },
  points_md: { fontSize: FONTS.regular },
  points_lg: { fontSize: FONTS.large },
  label: {
    fontSize: FONTS.small,
    fontWeight: '500',
  },
});
