// 8岁以下小朋友的默认任务和礼物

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

// 适合8岁以下孩子的每日任务
export const DEFAULT_TASKS: DefaultTask[] = [
  { name: '刷牙', points: 10, icon: '🪥' },
  { name: '洗脸', points: 10, icon: '🧼' },
  { name: '收拾玩具', points: 15, icon: '🧸' },
  { name: '吃饭不挑食', points: 15, icon: '🍽️' },
  { name: '看书15分钟', points: 20, icon: '📖' },
  { name: '早睡早起', points: 10, icon: '🌙' },
  { name: '帮忙做家务', points: 20, icon: '🧹' },
];

// 适合8岁以下孩子的奖励礼物
export const DEFAULT_REWARDS: DefaultReward[] = [
  { name: '看30分钟动画片', pointsCost: 100, icon: '📺' },
  { name: '吃一份冰淇淋', pointsCost: 150, icon: '🍦' },
  { name: '买一个小玩具', pointsCost: 300, icon: '🧸' },
  { name: '去公园玩', pointsCost: 200, icon: '🎡' },
  { name: '吃喜欢的零食', pointsCost: 100, icon: '🍪' },
  { name: '睡前多讲一个故事', pointsCost: 80, icon: '📚' },
  { name: '周末去游乐场', pointsCost: 500, icon: '🎠' },
  { name: '想要的小贴纸', pointsCost: 50, icon: '⭐' },
];
