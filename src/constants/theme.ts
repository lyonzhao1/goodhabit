// 童真风格主题 - 紫色星空系
// 参考星目标App风格：梦幻紫 + 星空渐变 + 金色星星

export const COLORS = {
  // 主色调 - 梦幻紫
  primary: '#7C5CFC',
  primaryLight: '#A78BFA',
  primaryDark: '#5B3FBF',

  // 辅助色
  secondary: '#F0ABFC',       // 浅粉紫
  accent: '#FFD93D',          // 阳光黄（星星/积分关键色，保留）
  accentLight: '#FFF0B3',

  // 功能色
  success: '#6EE7B7',         // 薄荷绿
  warning: '#FFB347',         // 温暖橙
  danger: '#FF6B6B',          // 柔和红
  info: '#A78BFA',            // 薰衣草紫

  // 中性色
  white: '#FFFFFF',
  background: '#FAF5FF',      // 薰衣草白（家长模式背景）
  surface: '#FFFFFF',
  border: '#E8D5F5',          // 紫色边框

  // 文字
  textPrimary: '#2D3436',
  textSecondary: '#636E72',
  textMuted: '#B2BEC3',

  // 禁用态
  disabled: '#DFE6E9',
  disabledText: '#B2BEC3',

  // 儿童模式背景
  childBg: '#F3EEFF',         // 薰衣草淡紫

  // 卡片阴影颜色
  cardShadow: 'rgba(124, 92, 252, 0.12)',

  // 特殊颜色
  gold: '#FFD700',
  starYellow: '#FFD93D',

  // 星空深色系（儿童模式深色背景）
  nightSky: '#1E1B4B',
  nightSkyMid: '#312E81',
  nightSkyLight: '#4C1D95',
  pinkGlow: '#F472B6',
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

  // 语义别名：供图鉴 / 海洋页等新组件按「层级」取用，
  // 避免每处都硬编码字号，也方便后续统一调整排版节奏。
  h1: 30, // 大标题（动物名）
  h2: 24, // 区块标题（页面标题）
  h3: 20, // 小标题（数值 / 卡片标题）
  body: 16, // 正文 / 按钮文字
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

// 孩子头像颜色选项 - 糖果色系（保留不变，与紫色主题搭配好）
export const AVATAR_COLORS = [
  '#FF6B6B', // 糖果红
  '#FFB347', // 糖果橙
  '#FFD93D', // 糖果黄
  '#6EE7B7', // 薄荷绿
  '#7C5CFC', // 梦幻紫
  '#A29BFE', // 薰衣草紫
  '#F472B6', // 糖果粉
  '#A78BFA', // 浅紫
  '#55EFC4', // 清新绿
  '#FDCB6E', // 蜂蜜黄
];

// 儿童模式星空渐变背景（深色）
export const CHILD_NIGHT_GRADIENT = {
  colors: ['#1E1B4B', '#312E81', '#4C1D95'],
  start: { x: 0, y: 0 },
  end: { x: 0.3, y: 1 },
};

// 认证页面星空渐变
export const AUTH_GRADIENT = {
  colors: ['#312E81', '#4C1D95', '#7C5CFC', '#A78BFA'],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};

// 积分卡片渐变（粉紫渐变）
export const SCORE_GRADIENT = {
  colors: ['#7C5CFC', '#A78BFA', '#F0ABFC'],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};

/**
 * 把 #RRGGBB 转成 rgba() 字符串。
 * 收集物的主题色要派生出一整套氛围（光晕/底色/描边），
 * 统一走这里，避免各处手写 'color + 25' 这种拼接散落全项目。
 */
export function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** 按背景色亮度挑可读的文字颜色（浅色背景用深字，深色背景用白字） */
export function readableOn(hex: string): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  // 感知亮度（ITU-R BT.601）
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  return luma > 160 ? '#241A4D' : '#FFFFFF';
}

/** 把颜色调亮（用于渐变终点），amount 0~1 */
export function lighten(hex: string, amount: number): string {
  const h = hex.replace('#', '');
  const mix = (c: number) => Math.round(c + (255 - c) * amount);
  const r = mix(parseInt(h.slice(0, 2), 16));
  const g = mix(parseInt(h.slice(2, 4), 16));
  const b = mix(parseInt(h.slice(4, 6), 16));
  return `rgb(${r},${g},${b})`;
}
