import React from 'react';
import { Image, type ImageSourcePropType } from 'react-native';

// 打包时静态收录，离线也能显示。数字沿用图鉴编号，字符串沿用任务图标名。
const stickers: Record<string, ImageSourcePropType> = {
  1: require('../../../assets/friends/1.png'),
  2: require('../../../assets/friends/2.png'),
  3: require('../../../assets/friends/3.png'),
  4: require('../../../assets/friends/4.png'),
  5: require('../../../assets/friends/5.png'),
  6: require('../../../assets/friends/6.png'),
  7: require('../../../assets/friends/7.png'),
  8: require('../../../assets/friends/8.png'),
  9: require('../../../assets/friends/9.png'),
  10: require('../../../assets/friends/10.png'),
  11: require('../../../assets/friends/11.png'),
  12: require('../../../assets/friends/12.png'),
  13: require('../../../assets/friends/13.png'),
  14: require('../../../assets/friends/14.png'),
  15: require('../../../assets/friends/15.png'),
  16: require('../../../assets/friends/16.png'),
  17: require('../../../assets/friends/17.png'),
  18: require('../../../assets/friends/18.png'),
  19: require('../../../assets/friends/19.png'),
  20: require('../../../assets/friends/20.png'),
  101: require('../../../assets/friends/101.png'),
  102: require('../../../assets/friends/102.png'),
  103: require('../../../assets/friends/103.png'),
  104: require('../../../assets/friends/104.png'),
  105: require('../../../assets/friends/105.png'),
  106: require('../../../assets/friends/106.png'),
  107: require('../../../assets/friends/107.png'),
  108: require('../../../assets/friends/108.png'),
  109: require('../../../assets/friends/109.png'),
  110: require('../../../assets/friends/110.png'),
  111: require('../../../assets/friends/111.png'),
  112: require('../../../assets/friends/112.png'),
  113: require('../../../assets/friends/113.png'),
  114: require('../../../assets/friends/114.png'),
  115: require('../../../assets/friends/115.png'),
  116: require('../../../assets/friends/116.png'),
  117: require('../../../assets/friends/117.png'),
  118: require('../../../assets/friends/118.png'),
  'carrot': require('../../../assets/habits/carrot.png'),
  'human-greeting': require('../../../assets/habits/human-greeting.png'),
  'numeric': require('../../../assets/habits/numeric.png'),
  'toothbrush': require('../../../assets/habits/toothbrush.png'),
  'hand-wash': require('../../../assets/habits/hand-wash.png'),
  'teddy-bear': require('../../../assets/habits/teddy-bear.png'),
  'silverware-fork-knife': require('../../../assets/habits/silverware-fork-knife.png'),
  'book-open-variant': require('../../../assets/habits/book-open-variant.png'),
  'weather-night': require('../../../assets/habits/weather-night.png'),
  'broom': require('../../../assets/habits/broom.png'),
  'tshirt-crew': require('../../../assets/habits/tshirt-crew.png'),
  'shoe-sneaker': require('../../../assets/habits/shoe-sneaker.png'),
  'silverware': require('../../../assets/habits/silverware.png'),
  'bag-personal': require('../../../assets/habits/bag-personal.png'),
  'hanger': require('../../../assets/habits/hanger.png'),
  'food-apple': require('../../../assets/habits/food-apple.png'),
  'cup-water': require('../../../assets/habits/cup-water.png'),
  'puzzle': require('../../../assets/habits/puzzle.png'),
  'palette': require('../../../assets/habits/palette.png'),
  'ice-cream': require('../../../assets/habits/ice-cream.png'),
  'television-play': require('../../../assets/habits/television-play.png'),
  'toy-brick': require('../../../assets/habits/toy-brick.png'),
  'star': require('../../../assets/habits/star.png'),
};

const legacy: Record<string, string> = {
  '🦷': 'toothbrush', '🪥': 'toothbrush', '🧼': 'hand-wash', '🧸': 'teddy-bear',
  '🍚': 'silverware-fork-knife', '📖': 'book-open-variant', '📚': 'book-open-variant',
  '🌙': 'weather-night', '🧹': 'broom', '👕': 'tshirt-crew', '🎒': 'bag-personal',
  '🍎': 'food-apple', '💧': 'cup-water', '🧩': 'puzzle', '🎨': 'palette',
  '🍦': 'ice-cream', '📺': 'television-play', '⭐': 'star',
};

export function stickerFor(key: string | number) {
  return stickers[legacy[key] ?? key];
}

export default function Sticker({ id, size }: { id: number | string; size: number }) {
  return <Image source={stickerFor(id)} resizeMode="contain" style={{ width: size, height: size }} />;
}
