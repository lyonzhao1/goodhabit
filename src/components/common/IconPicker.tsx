import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONTS, RADIUS, SPACING } from '../../constants/theme';
import { APP_ICONS, MCI_PREFIX, resolveTaskVisual, getVectorTint, type MCIName } from '../../constants/icons';

import VisualIcon from './VisualIcon';

interface IconPickerProps {
  choices: string[];
  value: string;
  onChange: (icon: string) => void;
  label?: string;
  taskName?: string;
}

/**
 * 图标选择器
 *
 * 用于让家长在创建/编辑任务、礼物时显式指定图标，
 * 而不是靠"名称里包含某个关键词"去猜——猜错时孩子会看到
 * 一个完全不相干的图标（甚至所有人都是同一个兜底图标）。
 * 选择「自动」表示留空，由客户端按名称推断。
 */
export default function IconPicker({
  choices,
  value,
  onChange,
  label = '图标',
  taskName,
}: IconPickerProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        <TouchableOpacity
          style={[styles.chip, value === '' && styles.chipActive]}
          onPress={() => onChange('')}
          accessibilityRole="button"
          accessibilityLabel="按名称自动选择图标"
        >
          {taskName !== undefined ? (
            <VisualIcon spec={resolveTaskVisual(taskName)} size={22} />
          ) : (
            <Ionicons name={APP_ICONS.refresh} size={18}
              color={value === '' ? COLORS.primary : COLORS.textMuted} />
          )}
          <Text style={[styles.chipText, value === '' && styles.chipTextActive]}>自动</Text>
        </TouchableOpacity>

        {choices.map((choice) => {
          // 'mci:xxx' → 矢量图标芯片（带类别色）；其他 → emoji
          const isVector = choice.startsWith(MCI_PREFIX);
          const mciName = isVector ? (choice.slice(MCI_PREFIX.length) as MCIName) : null;
          return (
            <TouchableOpacity
              key={choice}
              style={[styles.chip, styles.emojiChip, value === choice && styles.chipActive]}
              onPress={() => onChange(choice)}
              accessibilityRole="button"
              accessibilityLabel={`选择图标 ${isVector ? mciName : choice}`}
            >
              <VisualIcon spec={mciName ? { mci: mciName, tint: getVectorTint(mciName) } : { emoji: choice }} size={22} color={COLORS.primary} />
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: SPACING.md },
  label: {
    fontSize: FONTS.small,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
  },
  row: { gap: SPACING.xs, paddingRight: SPACING.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.background,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  emojiChip: { paddingHorizontal: 10 },
  chipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '14',
  },
  chipText: { fontSize: FONTS.tiny, fontWeight: '600', color: COLORS.textMuted },
  chipTextActive: { color: COLORS.primary },
});
