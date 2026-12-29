// 童真风格主题 - 海边绘本
// 参考星目标App风格：海松绿 + 星空渐变 + 金色星星

export const COLORS = {
  // 主色调 - 海松绿
  primary: '#13796F',
  primaryLight: '#42B59F',
  primaryDark: '#095E59',

  // 辅助色
  secondary: '#FFAC85',       // 杏橙
  accent: '#FFD93D',          // 阳光黄（星星/积分关键色，保留）
  accentLight: '#FFF0B3',

  // 功能色
  success: '#6EE7B7',         // 薄荷绿
  warning: '#FFB347',         // 温暖橙
  danger: '#FF6B6B',          // 柔和红
  info: '#42B59F',            // 薄荷绿

  // 中性色
  white: '#FFFFFF',
  background: '#FFF9ED',      // 暖白（家长模式背景）
  surface: '#FFFFFF',
  border: '#D9E8DF',          // 浅绿边框

  // 文字
  textPrimary: '#2D3436',
  textSecondary: '#636E72',
  textMuted: '#B2BEC3',

  // 禁用态
  disabled: '#DFE6E9',
  disabledText: '#B2BEC3',

  // 儿童模式背景
  childBg: '#EDF9F3',         // 薄荷白

  // 卡片阴影颜色
  cardShadow: 'rgba(19, 121, 111, 0.12)',

  // 特殊颜色
  gold: '#FFD700',
  starYellow: '#FFD93D',

  // 星空深色系（儿童模式深色背景）
  nightSky: '#10394A',
  nightSkyMid: '#115163',
  nightSkyLight: '#16665F',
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
  '#13796F', // 海松绿
  '#A29BFE', // 薄荷绿
  '#F472B6', // 糖果粉
  '#42B59F', // 浅紫
  '#55EFC4', // 清新绿
  '#FDCB6E', // 蜂蜜黄
];

// 儿童模式星空渐变背景（深色）
export const CHILD_NIGHT_GRADIENT = {
  colors: ['#10394A', '#115163', '#16665F'],
  start: { x: 0, y: 0 },
  end: { x: 0.3, y: 1 },
};

// 认证页面星空渐变
export const AUTH_GRADIENT = {
  colors: ['#10394A', '#115163', '#16665F', '#13796F'],
  start: { x: 0, y: 0 },
  end: { x: 1, y: 1 },
};

// 积分卡片渐变（海水渐变）
export const SCORE_GRADIENT = {
  colors: ['#197B79', '#136867', '#135E65'],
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
