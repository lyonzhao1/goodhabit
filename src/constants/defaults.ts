// 学龄前小朋友的默认任务、中班任务模板与行为扣分项
// 图标统一用 'mci:图标名' 矢量格式（见 constants/icons.ts），
// 各平台渲染一致、带类别色；历史数据里的 emoji 依然兼容。

export interface DefaultTask {
  name: string;
  points: number;
  icon: string;
}

export interface DefaultReward {
  name: string;
  pointsCost: number;
  icon: string;
}

/** 行为扣分模板。points 保持正数，实际扣除时取负值 */
export interface DefaultPenalty {
  name: string;
  points: number;
  icon: string;
  /** 给家长看的补充说明（如适用场景） */
  hint?: string;
}

// 基础任务（保持原有内容，老用户「一键添加」的行为不变）
export const DEFAULT_TASKS: DefaultTask[] = [
  { name: '刷牙', points: 10, icon: 'mci:toothbrush' },
  { name: '洗脸', points: 10, icon: 'mci:hand-wash' },
  { name: '收拾玩具', points: 15, icon: 'mci:teddy-bear' },
  { name: '吃饭不挑食', points: 15, icon: 'mci:silverware-fork-knife' },
  { name: '看书15分钟', points: 20, icon: 'mci:book-open-variant' },
  { name: '早睡早起', points: 10, icon: 'mci:weather-night' },
  { name: '帮忙做家务', points: 20, icon: 'mci:broom' },
];

export interface TaskTemplateGroup {
  key: string;
  title: string;
  /** 一句话说明这一组训练什么 */
  subtitle: string;
  icon: string;
  tasks: DefaultTask[];
}

/**
 * 中班（4~5 岁）任务模板
 *
 * 选题依据：这个年龄段的关键发展任务是「生活自理 + 前书写/前阅读准备 +
 * 大肌肉动作 + 情绪表达 + 简单合作」。所以模板刻意避开写字、算术等
 * 超前内容，改成「自己穿鞋分左右」「生气时用说的不动手」这类可观察、
 * 可当天验证的行为，方便家长打卡。
 */
export const TASK_TEMPLATE_GROUPS: TaskTemplateGroup[] = [
  {
    key: 'basic',
    title: '基础每日任务',
    subtitle: '每天都要做的生活小事',
    icon: '⭐',
    tasks: DEFAULT_TASKS,
  },
  {
    key: 'selfcare',
    title: '生活自理',
    subtitle: '中班啦，自己的事情自己做',
    icon: '👕',
    tasks: [
      { name: '自己穿衣服', points: 10, icon: 'mci:tshirt-crew' },
      { name: '自己穿鞋分左右', points: 5, icon: 'mci:shoe-sneaker' },
      { name: '自己刷牙2分钟', points: 10, icon: 'mci:toothbrush' },
      { name: '饭前便后洗手', points: 10, icon: 'mci:hand-wash' },
      { name: '自己用筷子吃饭', points: 10, icon: 'mci:silverware' },
      { name: '自己收拾书包', points: 10, icon: 'mci:bag-personal' },
      { name: '睡前把衣服叠好', points: 10, icon: 'mci:hanger' },
      { name: '按时上床睡觉', points: 10, icon: 'mci:weather-night' },
    ],
  },
  {
    key: 'learning',
    title: '学习启蒙',
    subtitle: '读一读、数一数、说一说',
    icon: '📖',
    tasks: [
      { name: '亲子阅读15分钟', points: 20, icon: 'mci:book-open-variant' },
      { name: '认识5个新字', points: 15, icon: 'mci:alphabetical-variant' },
      { name: '数数1到50', points: 10, icon: 'mci:numeric' },
      { name: '拼图或积木20分钟', points: 15, icon: 'mci:puzzle' },
      { name: '画一幅画并讲一讲', points: 15, icon: 'mci:palette' },
      { name: '听英语儿歌10分钟', points: 10, icon: 'mci:music' },
      { name: '复述一个小故事', points: 20, icon: 'mci:comment-text-outline' },
    ],
  },
  {
    key: 'sports',
    title: '运动健康',
    subtitle: '每天出点汗，身体棒棒',
    icon: '⚽',
    tasks: [
      { name: '户外活动30分钟', points: 20, icon: 'mci:tree' },
      { name: '拍球50下', points: 15, icon: 'mci:basketball' },
      { name: '单脚站立10秒', points: 10, icon: 'mci:yoga' },
      { name: '跳绳20下', points: 15, icon: 'mci:jump-rope' },
      { name: '自己喝够水', points: 5, icon: 'mci:cup-water' },
    ],
  },
  {
    key: 'chores',
    title: '家务小帮手',
    subtitle: '家里的事，我也能帮上忙',
    icon: '🧹',
    tasks: [
      { name: '玩具玩完归位', points: 15, icon: 'mci:teddy-bear' },
      { name: '帮忙摆碗筷', points: 15, icon: 'mci:silverware-fork-knife' },
      { name: '帮忙擦桌子', points: 10, icon: 'mci:spray-bottle' },
      { name: '给植物浇水', points: 10, icon: 'mci:sprout' },
      { name: '脏衣服放进篮子', points: 10, icon: 'mci:hanger' },
      { name: '帮家人递东西', points: 10, icon: 'mci:home-heart' },
    ],
  },
  {
    key: 'social',
    title: '情绪与社交',
    subtitle: '中班重点：会表达、会等待、会合作',
    icon: '💬',
    tasks: [
      { name: '主动和老师问好', points: 10, icon: 'mci:human-greeting' },
      { name: '和小朋友分享玩具', points: 15, icon: 'mci:handshake' },
      { name: '生气时用说的不动手', points: 20, icon: 'mci:emoticon-angry-outline' },
      { name: '说谢谢和对不起', points: 10, icon: 'mci:hand-heart' },
      { name: '安静听完别人说话', points: 10, icon: 'mci:ear-hearing' },
      { name: '主动帮小朋友一个忙', points: 15, icon: 'mci:home-heart' },
    ],
  },
];

/** 所有任务模板的扁平列表（去重用） */
export const ALL_TEMPLATE_TASKS: DefaultTask[] = TASK_TEMPLATE_GROUPS.flatMap(
  (g) => g.tasks
);

/**
 * 行为扣分模板（家长专用）
 *
 * 设计原则：
 * 1. 只扣「可用星星 current_points」，不动「累计星星 total_points」，
 *    所以图鉴解锁进度不会倒退 —— 对 4~5 岁孩子，收回已获得的收集物
 *    很容易造成挫败，罚到手的奖励更有效也更温和。
 * 2. 优先针对「行为」而不是「能力」：打人、抢玩具、撒谎、摔东西，
 *    而不是「算错题」「写得慢」。
 * 3. 分值控制在 5~15，单次扣分不超过孩子一天能挣到的量，
 *    避免出现「怎么努力也还不清」的情况。
 *
 * 扣分项保留表情 emoji：这是给家长看的情绪提示，表情比线条图标更达意。
 */
export const DEFAULT_PENALTIES: DefaultPenalty[] = [
  { name: '打人、推人', points: 15, icon: '🚫', hint: '先制止，再说明为什么不可以' },
  { name: '抢玩具、咬人', points: 15, icon: '😤', hint: '教他用嘴巴说「我想玩」' },
  { name: '说脏话、骂人', points: 10, icon: '🤐' },
  { name: '摔东西、砸东西', points: 10, icon: '💥' },
  { name: '撒谎不承认', points: 10, icon: '🤥', hint: '承认错误可以先减少扣分' },
  { name: '顶嘴、故意不听', points: 5, icon: '😠' },
  { name: '玩具乱扔不收', points: 5, icon: '🧸', hint: '提醒三次仍不收再扣' },
  { name: '看屏幕超时耍赖', points: 5, icon: '📺' },
  { name: '吃饭乱跑、边玩边吃', points: 5, icon: '🍚' },
  { name: '欺负小动物', points: 10, icon: '🐾' },
];

// 适合8岁以下孩子的奖励礼物
export const DEFAULT_REWARDS: DefaultReward[] = [
  { name: '看30分钟动画片', pointsCost: 100, icon: 'mci:television-play' },
  { name: '吃一份冰淇淋', pointsCost: 150, icon: 'mci:ice-cream' },
  { name: '买一个小玩具', pointsCost: 300, icon: 'mci:teddy-bear' },
  { name: '去公园玩', pointsCost: 200, icon: 'mci:ferris-wheel' },
  { name: '吃喜欢的零食', pointsCost: 100, icon: 'mci:cookie' },
  { name: '睡前多讲一个故事', pointsCost: 80, icon: 'mci:book-open-variant' },
  { name: '周末去游乐场', pointsCost: 500, icon: 'mci:ferris-wheel' },
  { name: '想要的小贴纸', pointsCost: 50, icon: 'mci:sticker-emoji' },
];