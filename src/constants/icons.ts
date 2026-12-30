import type { ComponentProps } from 'react';
import type { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import type { DinoGlyphName } from './dinoGlyphs';

/**
 * 统一图标表
 *
 * 分层原则：
 * 1. 货币符号 → 文本字形 ★（U+2605）：可着色、全平台一致，
 *    与收集物「海星」的 ⭐ 明确区分。
 * 2. 功能性图标（导航 / 操作 / 状态）→ Ionicons 矢量图标。
 * 3. 任务 / 礼物 → MaterialCommunityIcons 矢量图标 + 类别色（tint）：
 *    各平台渲染完全一致、可着色、线条风格统一，解决 emoji
 *    「不同手机长得不一样、新字形在旧设备是方框」的不专业感。
 *    家长显式选择的 emoji 仍然尊重（存在 tasks.icon / rewards.icon）。
 * 4. 收集物（海洋动物 / 恐龙）→ 保留 emoji：这是孩子熟悉的视觉语言，
 *    配合徽章化设计（彩色圆环 + 光晕）呈现，见 UnlockModal / 图鉴页。
 *
 * 存储约定：tasks.icon / rewards.icon 是文本列，
 * - 'mci:图标名' → 矢量图标（新格式）
 * - 其他非空值 → emoji（历史数据与家长手选，向后兼容）
 * - 空 → 按名称关键词自动推断（矢量优先）
 */

export type IoniconName = ComponentProps<typeof Ionicons>['name'];
export type MCIName = ComponentProps<typeof MaterialCommunityIcons>['name'];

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
  taskFallback: 'star',
  rewardFallback: 'gift-outline',
} satisfies Record<string, IoniconName>;

export type AppIconKey = keyof typeof APP_ICONS;

/** 图标描述：矢量优先（dino/mci/ion），emoji 仅在显式指定时使用 */
export interface IconSpec {
  friendId?: number;
  emoji?: string;
  ion?: IoniconName;
  mci?: MCIName;
  /** 恐龙/海马专属剪影字形（DinoIcons 字体） */
  dino?: DinoGlyphName;
  /** 矢量图标的类别色，用于图标本体与底色芯片 */
  tint?: string;
}

// ============================================================
// 类别色板：同一类任务/礼物用同一个颜色，形成一致的视觉语言
// ============================================================
const TINT = {
  hygiene: '#4CC9F0',   // 清洁卫生
  meal: '#FF8C42',      // 吃饭喝水
  learn: '#7C5CFC',     // 学习启蒙
  sport: '#52B788',     // 运动健康
  chore: '#FFB347',     // 家务劳动
  social: '#F472B6',    // 情绪社交
  routine: '#A78BFA',   // 作息穿衣
  treat: '#F472B6',     // 零食甜点
  play: '#7C5CFC',      // 娱乐游戏
  outing: '#52B788',    // 外出游玩
  toy: '#FFB347',       // 玩具物品
  book: '#4CC9F0',      // 图书故事
} as const;

// ============================================================
// 任务图标（矢量 + 类别色）
// 注意：必须按「最长关键词优先」匹配。
// 例如「整理书包」应命中书包图标，而不是被更短的「整理」抢先匹配。
// 所有图标名都经过 MaterialCommunityIcons 字形表校验。
// ============================================================
export const TASK_VECTORS: Record<string, { mci: MCIName; tint: string }> = {
  刷牙: { mci: 'toothbrush', tint: TINT.hygiene },
  洗脸: { mci: 'hand-wash', tint: TINT.hygiene },
  洗手: { mci: 'hand-wash', tint: TINT.hygiene },
  洗澡: { mci: 'shower', tint: TINT.hygiene },
  吃饭: { mci: 'silverware-fork-knife', tint: TINT.meal },
  水果: { mci: 'food-apple', tint: TINT.meal },
  牛奶: { mci: 'cup', tint: TINT.meal },
  喝水: { mci: 'cup-water', tint: TINT.meal },
  筷子: { mci: 'silverware', tint: TINT.meal },
  碗筷: { mci: 'silverware-fork-knife', tint: TINT.meal },
  做作业: { mci: 'pencil', tint: TINT.learn },
  阅读: { mci: 'book-open-variant', tint: TINT.learn },
  看书: { mci: 'book-open-variant', tint: TINT.learn },
  故事: { mci: 'bookshelf', tint: TINT.learn },
  认字: { mci: 'alphabetical-variant', tint: TINT.learn },
  新字: { mci: 'alphabetical-variant', tint: TINT.learn },
  数数: { mci: 'numeric', tint: TINT.learn },
  拼图: { mci: 'puzzle', tint: TINT.learn },
  积木: { mci: 'toy-brick', tint: TINT.learn },
  儿歌: { mci: 'music', tint: TINT.learn },
  复述: { mci: 'comment-text-outline', tint: TINT.learn },
  画画: { mci: 'palette', tint: TINT.learn },
  练琴: { mci: 'piano', tint: TINT.learn },
  唱歌: { mci: 'microphone', tint: TINT.learn },
  整理: { mci: 'broom', tint: TINT.chore },
  扫地: { mci: 'broom', tint: TINT.chore },
  家务: { mci: 'broom', tint: TINT.chore },
  擦桌: { mci: 'spray-bottle', tint: TINT.chore },
  收拾玩具: { mci: 'teddy-bear', tint: TINT.chore },
  整理书包: { mci: 'bag-personal', tint: TINT.routine },
  书包: { mci: 'bag-personal', tint: TINT.routine },
  上学: { mci: 'school', tint: TINT.routine },
  换衣服: { mci: 'tshirt-crew', tint: TINT.routine },
  穿衣: { mci: 'tshirt-crew', tint: TINT.routine },
  穿鞋: { mci: 'shoe-sneaker', tint: TINT.routine },
  鞋子: { mci: 'shoe-sneaker', tint: TINT.routine },
  叠: { mci: 'hanger', tint: TINT.routine },
  午睡: { mci: 'sleep', tint: TINT.routine },
  早睡: { mci: 'weather-night', tint: TINT.routine },
  起床: { mci: 'alarm', tint: TINT.routine },
  运动: { mci: 'soccer', tint: TINT.sport },
  户外: { mci: 'tree', tint: TINT.sport },
  散步: { mci: 'walk', tint: TINT.sport },
  拍球: { mci: 'basketball', tint: TINT.sport },
  跳绳: { mci: 'jump-rope', tint: TINT.sport },
  站立: { mci: 'yoga', tint: TINT.sport },
  浇水: { mci: 'sprout', tint: TINT.chore },
  分享: { mci: 'handshake', tint: TINT.social },
  问好: { mci: 'human-greeting', tint: TINT.social },
  生气: { mci: 'emoticon-angry-outline', tint: TINT.social },
  谢谢: { mci: 'hand-heart', tint: TINT.social },
  对不起: { mci: 'hand-heart', tint: TINT.social },
  倾听: { mci: 'ear-hearing', tint: TINT.social },
  帮忙: { mci: 'home-heart', tint: TINT.social },
};

// 同一张绘本贴纸覆盖家长常用的不同说法，和原关键词一起按长度排序。
function taskAliases(source: string, words: string[]) {
  for (const word of words) TASK_VECTORS[word] = TASK_VECTORS[source];
}
TASK_VECTORS.蔬菜 = { mci: 'carrot', tint: TINT.meal };
taskAliases('蔬菜', ['青菜', '吃菜', '胡萝卜', '西兰花', '不挑食']);
taskAliases('问好', ['礼貌', '打招呼', '问候', '说你好', '说再见']);
taskAliases('数数', ['思维机', '思维训练', '学习机', '口算', '数学', '算术', '数字', '做题', '算题', '加减法']);
taskAliases('阅读', ['绘本', '读书', '读绘本', '朗读', '学习', '识字', '古诗', '拼音', '英语']);
taskAliases('收拾玩具', ['整理玩具', '收玩具', '玩具归位']);
taskAliases('早睡', ['睡觉', '按时睡', '早睡早起']);
taskAliases('起床', ['早起']);
taskAliases('换衣服', ['穿衣服', '穿外套']);
taskAliases('吃饭', ['早餐', '午餐', '晚餐', '光盘']);
taskAliases('喝水', ['饮水', '喝温水']);
taskAliases('运动', ['跑步', '踢球', '体操', '锻炼']);
taskAliases('画画', ['绘画', '涂色', '美术']);
taskAliases('刷牙', ['刷牙洗脸']);

// ============================================================
// 礼物图标（矢量 + 类别色）
// ============================================================
export const REWARD_VECTORS: Record<string, { mci: MCIName; tint: string }> = {
  动画片: { mci: 'television-play', tint: TINT.play },
  电视: { mci: 'television-play', tint: TINT.play },
  电影: { mci: 'movie-open', tint: TINT.play },
  游戏: { mci: 'gamepad-variant', tint: TINT.play },
  冰淇淋: { mci: 'ice-cream', tint: TINT.treat },
  雪糕: { mci: 'ice-cream', tint: TINT.treat },
  糖果: { mci: 'candy', tint: TINT.treat },
  零食: { mci: 'cookie', tint: TINT.treat },
  饼干: { mci: 'cookie', tint: TINT.treat },
  蛋糕: { mci: 'cake-variant', tint: TINT.treat },
  奶茶: { mci: 'cup', tint: TINT.treat },
  玩具: { mci: 'teddy-bear', tint: TINT.toy },
  乐高: { mci: 'toy-brick', tint: TINT.toy },
  贴纸: { mci: 'sticker-emoji', tint: TINT.toy },
  故事: { mci: 'book-open-variant', tint: TINT.book },
  书: { mci: 'bookshelf', tint: TINT.book },
  公园: { mci: 'ferris-wheel', tint: TINT.outing },
  游乐场: { mci: 'ferris-wheel', tint: TINT.outing },
  动物园: { mci: 'paw', tint: TINT.outing },
  海边: { mci: 'beach', tint: TINT.outing },
  游泳: { mci: 'swim', tint: TINT.outing },
  露营: { mci: 'tent', tint: TINT.outing },
  自行车: { mci: 'bike', tint: TINT.outing },
  火车: { mci: 'train', tint: TINT.outing },
  拍照: { mci: 'camera', tint: TINT.play },
  宠物: { mci: 'paw', tint: TINT.toy },
  朋友: { mci: 'account-group', tint: TINT.social },
};

/** 存储格式前缀：'mci:toothbrush' 表示矢量图标 */
export const MCI_PREFIX = 'mci:';

/** 按图标名查类别色（家长手选矢量图标时用） */
export function getVectorTint(mciName: string): string {
  for (const map of [TASK_VECTORS, REWARD_VECTORS]) {
    for (const key of Object.keys(map)) {
      if (map[key].mci === mciName) return map[key].tint;
    }
  }
  return '#7C5CFC';
}

/** 解析存储的图标值：'mci:xxx' → 矢量；其他 → emoji（历史数据兼容） */
function parseStoredIcon(stored: string): IconSpec {
  if (stored.startsWith(MCI_PREFIX)) {
    const name = stored.slice(MCI_PREFIX.length) as MCIName;
    return { mci: name, tint: getVectorTint(name) };
  }
  return { emoji: stored };
}

// 家长手动选图标时的候选：矢量在前（推荐），emoji 在后（保留童趣选择）
const TASK_VECTOR_CHOICES: string[] = [
  'toothbrush', 'hand-wash', 'shower', 'silverware-fork-knife', 'food-apple',
  'cup-water', 'book-open-variant', 'pencil', 'alphabetical-variant', 'numeric',
  'puzzle', 'toy-brick', 'palette', 'piano', 'microphone', 'music',
  'bookshelf', 'comment-text-outline', 'bag-personal', 'school', 'tshirt-crew',
  'shoe-sneaker', 'hanger', 'sleep', 'weather-night', 'alarm',
  'soccer', 'basketball', 'jump-rope', 'walk', 'tree', 'yoga',
  'broom', 'spray-bottle', 'teddy-bear', 'sprout', 'handshake',
  'carrot', 'human-greeting', 'hand-heart', 'ear-hearing', 'home-heart',
].map((n) => MCI_PREFIX + n);

const REWARD_VECTOR_CHOICES: string[] = [
  'gift', 'television-play', 'movie-open', 'gamepad-variant', 'ice-cream',
  'candy', 'cookie', 'cake-variant', 'cup', 'teddy-bear', 'toy-brick',
  'sticker-emoji', 'book-open-variant', 'bookshelf', 'ferris-wheel', 'paw',
  'beach', 'swim', 'tent', 'bike', 'train', 'camera', 'account-group',
].map((n) => MCI_PREFIX + n);

// emoji 候选保留：家长想要手绘温度时依然可以选
const TASK_EMOJI_CHOICES: string[] = [
  '🪥', '🧼', '🛁', '🍽️', '🍎', '🥛', '📚', '📖', '🎒', '🏫',
  '🧹', '🧸', '👕', '🌙', '☀️', '💧', '⚽', '🎹', '🎨', '🎤',
  '🧩', '🎵', '🏀', '🌱', '🤝', '💛',
];

const REWARD_EMOJI_CHOICES: string[] = [
  '🎁', '📺', '🎬', '🍦', '🍬', '🍪', '🎂', '🧸', '🧱', '⭐',
  '📚', '🎮', '🎡', '🎠', '🦁', '🏖️', '🏊', '⛺', '🚲', '📷',
];

export const TASK_ICON_CHOICES: string[] = [...TASK_VECTOR_CHOICES, ...TASK_EMOJI_CHOICES];
export const REWARD_ICON_CHOICES: string[] = [...REWARD_VECTOR_CHOICES, ...REWARD_EMOJI_CHOICES];

// 预算好的关键词顺序（长的在前），避免依赖对象键插入顺序
const TASK_VECTOR_KEYS = Object.keys(TASK_VECTORS).sort((a, b) => b.length - a.length);
const REWARD_VECTOR_KEYS = Object.keys(REWARD_VECTORS).sort((a, b) => b.length - a.length);

function findLongestMatch(keys: string[], name: string): string | null {
  for (const key of keys) {
    if (name.includes(key)) return key;
  }
  return null;
}

/** 解析任务图标：家长显式指定 > 关键词矢量匹配 > 矢量兜底 */
export function resolveTaskVisual(name: string, storedIcon?: string | null): IconSpec {
  // 历史通用对勾不代表任务内容，按自动模式重新匹配。
  const icon = storedIcon?.trim();
  if (icon && !['mci:check-circle-outline', 'checkmark-circle-outline'].includes(icon)) {
    return parseStoredIcon(icon);
  }
  const key = findLongestMatch(TASK_VECTOR_KEYS, name);
  if (key) return { ...TASK_VECTORS[key] };
  return { ion: APP_ICONS.taskFallback, tint: '#FFB347' };
}

/** 解析礼物图标：家长显式指定 > 关键词矢量匹配 > 矢量兜底 */
export function resolveRewardVisual(name: string, storedIcon?: string | null): IconSpec {
  if (storedIcon) return parseStoredIcon(storedIcon);
  const key = findLongestMatch(REWARD_VECTOR_KEYS, name);
  if (key) return { ...REWARD_VECTORS[key] };
  return { ion: APP_ICONS.rewardFallback, tint: '#F472B6' };
}

/** 根据任务名推断建议图标（新建任务时的初始值，可为空） */
export function suggestTaskIcon(name: string): string {
  const key = findLongestMatch(TASK_VECTOR_KEYS, name);
  return key ? MCI_PREFIX + TASK_VECTORS[key].mci : '';
}

/** 根据礼物名推断建议图标（新建礼物时的初始值，可为空） */
export function suggestRewardIcon(name: string): string {
  const key = findLongestMatch(REWARD_VECTOR_KEYS, name);
  return key ? MCI_PREFIX + REWARD_VECTORS[key].mci : '';
}