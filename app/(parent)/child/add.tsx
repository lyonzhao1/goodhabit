import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { router, useIsFocused } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../../src/store/authStore';
import { useChildStore } from '../../../src/store/childStore';
import { addChild } from '../../../src/services/childService';
import { addTask } from '../../../src/services/taskService';
import { saveAvatar } from '../../../src/components/common/Avatar';
import { AvatarPicker } from '../../../src/components/common/AvatarPicker';
import type { AvatarChoice } from '../../../src/store/avatarStore';
import { Button } from '../../../src/components/common/Button';
import { APP_ICONS } from '../../../src/constants/icons';
import { notify, notifyError } from '../../../src/utils/dialog';
import { COLORS, FONTS, SPACING, RADIUS, AVATAR_COLORS } from '../../../src/constants/theme';
import { DEFAULT_TASKS } from '../../../src/constants/defaults';

export default function AddChildScreen() {
  // 此页属于常驻的标签栏。离开时销毁表单，避免另一个孩子看到上次的姓名或照片。
  return useIsFocused() ? <AddChildForm /> : null;
}

function AddChildForm() {
  const { user } = useAuthStore();
  const { addChild: addChildToStore } = useChildStore();
  const [name, setName] = useState('');
  const [selectedColor, setSelectedColor] = useState(AVATAR_COLORS[0]);
  const [avatar, setAvatar] = useState<AvatarChoice>(null);
  const [picking, setPicking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [addDefaultTasks, setAddDefaultTasks] = useState(true);

  async function handleAdd() {
    if (!user) return;
    if (!name.trim()) {
      notify('提示', '请输入孩子的名字');
      return;
    }
    setLoading(true);
    try {
      const child = await addChild(user.id, name.trim(), selectedColor);
      addChildToStore(child);
      if (avatar !== null) {
        try {
          await saveAvatar(child.id, avatar);
        } catch {
          notify('孩子已添加，头像未保存', '请检查设备剩余空间，再点孩子的头像重试。');
        }
      }

      // 添加默认任务
      if (addDefaultTasks) {
        for (const task of DEFAULT_TASKS) {
          await addTask(child.id, task.name, task.points, task.icon);
        }
      }

      router.back();
    } catch (e: any) {
      notifyError(e.message, '添加失败');
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="返回"
          >
            <View style={styles.backBtnRow}>
              <Ionicons name={APP_ICONS.back} size={20} color={COLORS.primary} />
              <Text style={styles.backBtn}>返回</Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.title}>添加小朋友</Text>
          <View style={{ width: 64 }} />
        </View>

        {/* 名字输入 */}
        <View style={styles.field}>
          <Text style={styles.label}>名字</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="请输入小朋友的名字"
            placeholderTextColor={COLORS.textMuted}
            maxLength={10}
          />
        </View>

        <View style={styles.avatarCard}>
          <AvatarPicker name={name} color={selectedColor} onColor={setSelectedColor}
            value={avatar} onChange={setAvatar} onPicking={setPicking} busy={picking || loading} />
        </View>

        {/* 默认任务选项 */}
        <TouchableOpacity
          style={[styles.optionCard, addDefaultTasks ? styles.optionCardSelected : null]}
          onPress={() => setAddDefaultTasks(!addDefaultTasks)}
        >
          <View style={[styles.checkbox, addDefaultTasks ? styles.checkboxChecked : null]}>
            {addDefaultTasks && (
              <Ionicons name="checkmark" size={18} color={COLORS.white} />
            )}
          </View>
          <View style={styles.optionContent}>
            <Text style={styles.optionTitle}>添加推荐任务</Text>
            <Text style={styles.optionDesc}>
              包括刷牙、洗脸、收拾玩具等 {DEFAULT_TASKS.length} 个适合小朋友的日常任务
            </Text>
          </View>
        </TouchableOpacity>

        <Button
          title="确认添加"
          disabled={picking}
          onPress={handleAdd}
          loading={loading}
          size="lg"
          style={styles.submitBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  container: { padding: SPACING.md, width: '100%', maxWidth: 520, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.lg,
  },
  backBtnRow: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 4 },
  backBtn: { color: COLORS.primary, fontSize: FONTS.regular },
  title: { fontSize: FONTS.title, fontWeight: '700', color: COLORS.textPrimary },
  avatarCard: { backgroundColor: COLORS.white, borderRadius: RADIUS.xl, padding: SPACING.md, marginBottom: SPACING.md },
  field: { marginBottom: SPACING.md },
  label: { fontSize: FONTS.small, fontWeight: '600', color: COLORS.textSecondary, marginBottom: SPACING.xs },
  input: {
    borderWidth: 2,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
    fontSize: FONTS.regular,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.white,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  optionCardSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary + '08',
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  checkboxChecked: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  checkmark: { color: COLORS.white, fontSize: 16, fontWeight: '700' },
  optionContent: { flex: 1 },
  optionTitle: { fontSize: FONTS.regular, fontWeight: '600', color: COLORS.textPrimary },
  optionDesc: { fontSize: FONTS.small, color: COLORS.textSecondary, marginTop: 2 },
  submitBtn: { marginTop: SPACING.md },
});
