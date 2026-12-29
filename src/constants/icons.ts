import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';

/**
 * 统一图标表
 *
 * 分层原则（解决 emoji 承担全部表意职责带来的问题）：
 * 1. 货币符号 → 文本字形 ★（U+2605）：
 *    它不是彩色 emoji，能被 style.color 着色，各平台渲染一致，
 *    且与海洋收集物「海星」的 ⭐ emoji 明确区分开（原实现两者同形）。
 * 2. 功能性图标（导航 / 操作 / 状态）→ 矢量图标 Ionicons：
 *    可跟随主题色，选中态用「实心 + 主题色」表达而非只靠透明度，
 *    并且不会出现「新版本 emoji 在老设备上是方框」的问题。
 * 3. 童趣图形（任务 / 礼物 / 海洋动物）→ 保留 emoji：
 *    这个年龄段需要手绘温度，但所有卡片都同时带中文名与数值，
 *    即使个别字形在旧设备上降级为方框也不影响理解；
 *    无匹配时用矢量图标兜底，而不是统一退化成 ⭐。
 */

export type IoniconName = ComponentProps<typeof Ionicons>['name'];

// 积分货币字形：文本符号，可着色、全平台一致
export const POINTS_MARK = '★';

export const APP_ICONS = {
  // 货币（大号独立展示时用矢量图标，避免字体基线抖动）
  points: 'star',
  pointsOutline: 'star-outline',

  // 家长端 Tab
  tabChildren: 'people',
  tabChildrenOutline: 'people-outline',
  tabTasks: 'list',
  tabTasksOutline: 'list-outline',
  tabShop: 'gift',
  tabShopOutline: 'gift-outline',
  tabSettings: 'settings',
  tabSettingsOutline: 'settings-outline',

  // 儿童端 Tab
  tabStar: 'star',
  tabStarOutline: 'star-outline',
  tabOcean: 'water',
  tabOceanOutline: 'water-outline',
  // 探险图鉴（海洋 + 恐龙）
  tabExplore: 'compass',
  tabExploreOutline: 'compass-outline',
  tabWish: 'sparkles',
  tabWishOutline: 'sparkles-outline',

  // 操作
  edit: 'pencil',
  remove: 'trash-outline',
  enable: 'play-circle',
  disable: 'pause-circle',
  add: 'add',
  back: 'chevron-back',
  forward: 'chevron-forward',
  lock: 'lock-closed',
  unlock: 'lock-open',
  refresh: 'refresh',
  hourglass: 'hourglass-outline',
  check: 'checkmark-circle',
  checkDone: 'checkmark-done',
  close: 'close-circle',
  calendar: 'calendar-outline',
  bulkAdd: 'color-wand',
  gauge: 'speedometer-outline',
  logout: 'log-out-outline',
  user: 'person-circle-outline',
  shield: 'shield-checkmark-outline',
  info: 'information-circle-outline',
  alert: 'alert-circle-outline',
  alertTriangle: 'warning-outline',
  wave: 'water',
  sparkles: 'sparkles',

  // 星海朋友图鉴档案（AnimalDossier 的数据格子）
  ruler: 'resize-outline',
  clock: 'time-outline',
  location: 'location-outline',
  depth: 'arrow-down-outline',

  // 恐龙图鉴档案
  diet: 'restaurant-outline',
  weight: 'barbell-outline',

  // 兜底图标
  taskFallback: 'checkmark-circle-outline',
  rewardFallback: 'gift-outline',
} satisfies Record<string, IoniconName>;

export type AppIconKey = keyof typeof APP_ICONS;

/** 图标描述：emoji 优先（童趣），无 emoji 时用矢量图标（稳定、可着色） */
export interface IconSpec {
  emoji?: string;
  ion?: IoniconName;
}

// ============================================================
// 任务图标
// 注意：必须按「最长关键词优先」匹配。
// 例如「整理书包」应命中 🎒 而不是被更短的「整理」抢先匹配成 🧹。
// ============================================================
export const TASK_ICONS: Record<string, string> = {
  刷牙: '🪥',
  洗脸: '🧼',
  洗手: '🧴',
  洗澡: '🛁',
  吃饭: '🍽️',
  水果: '🍎',
  牛奶: '🥛',
  做作业: '📚',
  阅读: '📖',
  看书: '📖',
  整理: '🧹',
  扫地: '🧹',
  家务: '🧹',
  收拾玩具: '🧸',
  整理书包: '🎒',
  上学: '🏫',
  换衣服: '👕',
  午睡: '🛏️',
  运动: '⚽',
  散步: '🚶',
  练琴: '🎹',
  画画: '🎨',
  唱歌: '🎤',
  早睡: '🌙',
  起床: '☀️',
  喝水: '💧',
  // 中班模板补充（按最长关键词优先匹配）
  穿衣: '👕',
  穿鞋: '👟',
  鞋子: '👟',
  筷子: '🥢',
  叠: '🧺',
  认字: '🔤',
  新字: '🔤',
  数数: '🔢',
  拼图: '🧩',
  积木: '🧱',
  儿歌: '🎵',
  复述: '🗣️',
  故事: '📚',
  拍球: '🏀',
  跳绳: '🏃',
  户外: '⚽',
  浇水: '🌱',
  碗筷: '🍽️',
  擦桌: '🧽',
  分享: '🤝',
  问好: '👋',
  生气: '💬',
  谢谢: '🙏',
  对不起: '🙏',
  倾听: '👂',
  帮忙: '🤝',
};

// ============================================================
// 礼物图标
// ============================================================
export const REWARD_ICONS: Record<string, string> = {
  动画片: '📺',
  电视: '📺',
  电影: '🎬',
  冰淇淋: '🍦',
  雪糕: '🍦',
  糖果: '🍬',
  零食: '🍪',
  饼干: '🍪',
  蛋糕: '🎂',
  奶茶: '🧋',
  玩具: '🧸',
  积木: '🧱',
  乐高: '🧱',
  贴纸: '⭐',
  故事: '📚',
  书: '📚',
  游戏: '🎮',
  公园: '🎡',
  游乐场: '🎠',
  动物园: '🦁',
  海边: '🏖️',
  游泳: '🏊',
  露营: '⛺',
  自行车: '🚲',
  火车: '🚂',
  拍照: '📷',
  画画: '🎨',
  宠物: '🐹',
  朋友: '👫',
};

// 家长手动选图标时可选的候选（按场景分组，避免一个超长列表）
export const TASK_ICON_CHOICES: string[] = [
  '🪥', '🧼', '🧴', '🛁', '🍽️', '🍎', '🥛',
  '📚', '📖', '🎒', '🏫', '🧹', '🧸', '👕',
  '🛏️', '☀️', '🌙', '💧', '⚽', '🚶', '🎹',
  '🎨', '🎤', '👟', '🥢', '🧺', '🔤', '🔢',
  '🧩', '🎵', '🗣️', '🏀', '🏃', '🌱', '🧽',
  '🤝', '👋', '💬', '🙏', '👂', '💛',
];

export const REWARD_ICON_CHOICES: string[] = [
  '🎁', '📺', '🎬', '🍦', '🍬', '🍪', '🎂',
  '🧋', '🧸', '🧱', '⭐', '📚', '🎮', '🎡',
  '🎠', '🦁', '🏖️', '🏊', '⛺', '🚲', '📷',
  '🐹', '👫',
];

// 预算好的关键词顺序（长的在前），避免依赖对象键插入顺序
const TASK_ICON_KEYS = Object.keys(TASK_ICONS).sort((a, b) => b.length - a.length);
const REWARD_ICON_KEYS = Object.keys(REWARD_ICONS).sort((a, b) => b.length - a.length);

function findLongestMatch(keys: string[], name: string): string | null {
  for (const key of keys) {
    if (name.includes(key)) return key;
  }
  return null;
}

/** 解析任务图标：家长显式指定的图标 > 关键词匹配 > 矢量兜底 */
export function resolveTaskVisual(name: string, storedIcon?: string | null): IconSpec {
  if (storedIcon) return { emoji: storedIcon };
  const key = findLongestMatch(TASK_ICON_KEYS, name);
  if (key) return { emoji: TASK_ICONS[key] };
  return { ion: APP_ICONS.taskFallback };
}

/** 解析礼物图标：家长显式指定的图标 > 关键词匹配 > 矢量兜底 */
export function resolveRewardVisual(name: string, storedIcon?: string | null): IconSpec {
  if (storedIcon) return { emoji: storedIcon };
  const key = findLongestMatch(REWARD_ICON_KEYS, name);
  if (key) return { emoji: REWARD_ICONS[key] };
  return { ion: APP_ICONS.rewardFallback };
}

/** 根据任务名推断一个建议图标（新建任务时的初始值，可为空） */
export function suggestTaskIcon(name: string): string {
  const key = findLongestMatch(TASK_ICON_KEYS, name);
  return key ? TASK_ICONS[key] : '';
}

/** 根据礼物名推断一个建议图标（新建礼物时的初始值，可为空） */
export function suggestRewardIcon(name: string): string {
  const key = findLongestMatch(REWARD_ICON_KEYS, name);
  return key ? REWARD_ICONS[key] : '';
}
