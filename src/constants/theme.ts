// 童真风格主题 - 适合8岁以下小朋友
// 特点：颜色更鲜艳、字体更大、圆角更圆、元素更活泼

export const COLORS = {
  // 主色调 - 活泼的海洋蓝
  primary: '#4A90D9',
  primaryLight: '#6FB1FC',
  primaryDark: '#2E6AB0',

  // 辅助色 - 更活泼
  secondary: '#A8E6CF',       // 薄荷绿
  accent: '#FFD93D',          // 阳光黄
  accentLight: '#FFF0B3',

  // 功能色 - 更柔和但清晰
  success: '#7ED687',         // 成功绿
  warning: '#FFB347',         // 温暖橙
  danger: '#FF6B6B',          // 柔和红
  info: '#74B9FF',            // 天蓝

  // 童真配色 - 彩虹系列
  rainbow: {
    red: '#FF6B6B',
    orange: '#FFB347',
    yellow: '#FFD93D',
    green: '#7ED687',
    blue: '#4A90D9',
    purple: '#A29BFE',
    pink: '#FD79A8',
  },

  // 中性色 - 更柔和
  white: '#FFFFFF',
  background: '#FFF8E8',      // 奶油暖白背景
  surface: '#FFFFFF',
  border: '#FFE4B8',          // 温暖边框

  // 文字 - 更柔和的深色
  textPrimary: '#2D3436',
  textSecondary: '#636E72',
  textMuted: '#B2BEC3',

  // 禁用态
  disabled: '#DFE6E9',
  disabledText: '#B2BEC3',

  // 儿童模式背景 - 海洋渐变色
  childBg: '#E8F4FD',

  // 卡片阴影颜色
  cardShadow: 'rgba(74, 144, 217, 0.12)',

  // 特殊颜色
  gold: '#FFD700',
  starYellow: '#FFD93D',
};

// 童真字体 - 更大更易读
export const FONTS = {
  tiny: 14,
  small: 16,
  regular: 18,
  large: 20,
  title: 26,
  heading: 32,
  display: 40,
};

// 更大圆角 - 更柔和
export const RADIUS = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 28,
  xxl: 36,
  full: 999,
};

export const SPACING = {
  xs: 6,
  sm: 10,
  md: 18,
  lg: 28,
  xl: 36,
  xxl: 52,
};

// 孩子头像颜色选项 - 糖果色系
export const AVATAR_COLORS = [
  '#FF6B6B', // 糖果红
  '#FFB347', // 糖果橙
  '#FFD93D', // 糖果黄
  '#7ED687', // 糖果绿
  '#4A90D9', // 糖果蓝
  '#A29BFE', // 糖果紫
  '#FD79A8', // 糖果粉
  '#74B9FF', // 天空蓝
  '#55EFC4', // 薄荷绿
  '#FDCB6E', // 蜂蜜黄
];

// 儿童模式渐变背景
export const CHILD_GRADIENT = {
  colors: ['#E8F4FD', '#D4F1F9', '#B8E6F5'],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};
