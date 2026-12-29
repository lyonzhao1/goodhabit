import React, { useEffect, useState } from 'react';
import { Image, View, Text, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { readableOn } from '../../constants/theme';
import { createAvatarStore, type AvatarChoice } from '../../store/avatarStore';
import Sticker from './Sticker';

const useAvatars = createAvatarStore(AsyncStorage);
export const saveAvatar = useAvatars.getState().save;

export function useAvatar(childId?: string) {
  const value = useAvatars(s => childId ? s.choices[childId] : undefined);
  useEffect(() => {
    if (childId) useAvatars.getState().load(childId).catch(() => undefined);
  }, [childId]);
  return value ?? null;
}

interface AvatarProps {
  childId?: string;
  preview?: AvatarChoice;
  name: string;
  color: string;
  size?: number;
  fontSize?: number;
}

export function Avatar({ childId, preview, name, color, size = 48, fontSize }: AvatarProps) {
  const saved = useAvatar(childId);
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
