import React, { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { CHAPTERS, getChapterCreatures, getCreatureChapter, type ChapterKey } from '../../constants/collectibles';
import { AVATAR_COLORS, COLORS, FONTS, readableOn } from '../../constants/theme';
import { squareCrop, type AvatarChoice } from '../../store/avatarStore';
import { notify } from '../../utils/dialog';
import { Avatar } from './Avatar';
import Sticker from './Sticker';

interface Props {
  name: string;
  color: string;
  onColor: (color: string) => void;
  value: AvatarChoice;
  onChange: (value: AvatarChoice) => void;
  onPicking: (busy: boolean) => void;
  busy: boolean;
}

const colorNames = ['珊瑚红', '橘子橙', '柠檬黄', '薄荷绿', '海松绿', '丁香紫', '桃花粉', '湖水绿', '青苹果绿', '蜂蜜黄'];

async function pickPhoto() {
  const picked = await launchImageLibraryAsync({
    mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1],
  });
  if (picked.canceled) return;
  const { uri, width, height } = picked.assets[0];
  if (!width || !height) throw new Error('图片无法读取');
  const context = ImageManipulator.manipulate(uri);
  try {
    // 手机上由家长取景，网页没有系统裁剪框时取中间的正方形。
    if (width !== height) context.crop(squareCrop(width, height));
    const image = await context.resize({ width: 256, height: 256 }).renderAsync();
    try {
      const photo = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82, base64: true });
      if (Platform.OS === 'web') URL.revokeObjectURL(photo.uri);
      if (!photo.base64) throw new Error('图片无法压缩');
      return 'data:image/jpeg;base64,' + photo.base64;
    } finally {
      image.release();
    }
  } finally {
    context.release();
    if (Platform.OS === 'web') URL.revokeObjectURL(uri);
  }
}

export function AvatarPicker({ name, color, onColor, value, onChange, onPicking, busy }: Props) {
  const [chapter, setChapter] = useState<ChapterKey>(() =>
    typeof value === 'number' ? getCreatureChapter(value) : 'ocean'
  );

  async function choosePhoto() {
    onPicking(true);
    try {
      const photo = await pickPhoto();
      if (photo) onChange(photo);
    } catch {
      notify('没能打开这张照片', '请检查相册权限，或换一张照片试试。');
    } finally {
      onPicking(false);
    }
  }

  return (
    <View style={[s.card, { pointerEvents: busy ? 'none' : 'auto' }]}>
      <View style={s.preview}>
        <Avatar name={name} color={color} size={78} preview={value} />
        <View style={s.actions}>
          <TouchableOpacity style={s.photo} onPress={choosePhoto} accessibilityRole="button">
            <Ionicons name="images-outline" color={COLORS.white} size={18} />
            <Text style={s.photoText}>{typeof value === 'string' ? '换一张照片' : '从相册选照片'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.reset} onPress={() => onChange(null)} accessibilityRole="button"
            accessibilityState={{ selected: value === null }}>
            {value === null && <Ionicons name="checkmark-circle" color={COLORS.primary} size={17} />}
            <Text style={s.resetText}>用名字做头像</Text>
          </TouchableOpacity>
        </View>
      </View>
      <Text style={s.note}>头像会同步到同一家庭账号，照片仅保存缩略图</Text>
      <View style={s.row}>
        {(['ocean', 'dino'] as const).map(key => (
          <TouchableOpacity key={key} style={[s.tab, chapter === key && s.activeTab]}
            accessibilityRole="tab" accessibilityState={{ selected: chapter === key }}
            onPress={() => setChapter(key)}>
            <Text style={[s.text, chapter === key && s.activeText]}>{CHAPTERS[key].tabLabel}</Text>
          </TouchableOpacity>
        ))}
        <Text style={s.hint}>左右滑动</Text>
      </View>
      <ScrollView key={chapter} horizontal showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled" contentContainerStyle={s.stickers}>
        {getChapterCreatures(chapter).map(friend => (
          <TouchableOpacity key={friend.id} accessibilityRole="button" accessibilityLabel={friend.name + '头像'}
            accessibilityState={{ selected: value === friend.id }} onPress={() => onChange(friend.id)}
            style={[s.sticker, value === friend.id && s.chosen]}>
            <Sticker id={friend.id} size={48} />
          </TouchableOpacity>
        ))}
      </ScrollView>
      <Text style={s.label}>头像颜色</Text>
      <View style={s.colors}>
        {AVATAR_COLORS.map((tint, i) => (
          <TouchableOpacity key={tint} style={s.colorChoice} onPress={() => onColor(tint)}
            accessibilityRole="button" accessibilityLabel={colorNames[i]} accessibilityState={{ selected: color === tint }}>
            <View style={[s.dot, { backgroundColor: tint }]}>
              {color === tint && <Ionicons name="checkmark" size={23} color={readableOn(tint)} />}
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: { gap: 8 },
  preview: { flexDirection: 'row', gap: 16, alignItems: 'center', justifyContent: 'center' },
  actions: { flexShrink: 1 },
  photo: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 24, minHeight: 44, paddingHorizontal: 14, backgroundColor: COLORS.primary },
  photoText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
  reset: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 40, gap: 4 },
  resetText: { fontSize: FONTS.tiny, color: COLORS.primary, fontWeight: '700' },
  note: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tab: { paddingHorizontal: 12, minHeight: 40, justifyContent: 'center', borderRadius: 20 },
  activeTab: { backgroundColor: COLORS.childBg },
  text: { fontSize: 15, color: COLORS.textSecondary, fontWeight: '700' },
  activeText: { color: COLORS.primaryDark },
  hint: { flex: 1, color: COLORS.textSecondary, fontSize: 12, textAlign: 'right' },
  stickers: { gap: 8 },
  sticker: { width: 60, height: 60, borderRadius: 22, borderWidth: 2, borderColor: 'transparent', backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },
  chosen: { backgroundColor: COLORS.childBg, borderColor: COLORS.primary },
  label: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginTop: 6 },
  colors: { flexDirection: 'row', flexWrap: 'wrap' },
  colorChoice: { width: '20%', alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  dot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
