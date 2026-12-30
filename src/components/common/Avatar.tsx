import React, { useCallback, useState } from 'react';
import { AppState, Image, View, Text, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readableOn } from '../../constants/theme';
import { createAvatarStore, type AvatarChoice } from '../../store/avatarStore';
import { useFocusEffect } from 'expo-router';
import { useAuthStore } from '../../store/authStore';
import { supabase } from '../../services/supabase';
import Sticker from './Sticker';

const useAvatars = createAvatarStore(AsyncStorage, {
  async read(id) {
    const { data, error } = await supabase.from('child_avatars')
      .select('choice').eq('child_id', id).maybeSingle();
    if (error) throw error;
    return data?.choice;
  },
  async write(id, choice, migrate) {
    const { error } = await supabase.from('child_avatars')
      .upsert({ child_id: id, choice }, { onConflict: 'child_id', ignoreDuplicates: migrate });
    if (error) throw error;
  },
});
export const saveAvatar = useAvatars.getState().save;
export const clearLocalAvatar = useAvatars.getState().clearLocal;

export function useAvatar(childId?: string, parentId?: string) {
  const userId = useAuthStore(s => s.user?.id);
  const id = userId && userId === parentId ? childId : undefined;
  const value = useAvatars(s => id ? s.choices[id] : undefined);
  useFocusEffect(useCallback(() => {
    if (!id) return;
    const refresh = () => useAvatars.getState().load(id).catch(() => undefined);
    void refresh();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') void refresh();
    });
    return () => sub.remove();
  }, [id]));
  return value ?? null;
}

interface AvatarProps {
  childId?: string;
  parentId?: string;
  preview?: AvatarChoice;
  name: string;
  color: string;
  size?: number;
  fontSize?: number;
}

export function Avatar({ childId, parentId, preview, name, color, size = 48, fontSize }: AvatarProps) {
  const saved = useAvatar(childId, parentId);
  const value = preview === undefined ? saved : preview;
  const [failed, setFailed] = useState<string>();
  const diameter = size - 4;

  return (
    <View style={[styles.container, {
      width: size, height: size, borderRadius: size / 2, backgroundColor: color,
    }]}>
      {typeof value === 'string' && failed !== value ? (
        <Image
          source={{ uri: value }}
          onError={() => setFailed(value)}
          style={{ width: diameter, height: diameter, borderRadius: diameter / 2 }}
        />
      ) : typeof value === 'number' ? (
        <Sticker id={value} size={size * 0.84} />
      ) : (
        <Text style={{ color: readableOn(color), fontWeight: '800', fontSize: fontSize ?? size * 0.45 }}>
          {Array.from(name.trim())[0] || '?'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
