// 20种海洋动物解锁等级表
// total_points（历史累计积分）达到 unlockPoints 时解锁对应动物

export interface OceanAnimal {
  id: number;
  name: string;
  emoji: string;
  unlockPoints: number;
  description: string;  // 趣味小知识（解锁后展示）
  color: string;        // 已解锁时卡片背景色
}

export const OCEAN_ANIMALS: OceanAnimal[] = [
  {
    id: 1,
    name: '小丑鱼',
    emoji: '🐠',
    unlockPoints: 0,
    description: '小丑鱼和海葵是好朋友！它们住在海葵里，海葵保护它们，它们帮海葵赶走坏鱼。',
    color: '#FF8C42',
  },
  {
    id: 2,
    name: '海星',
    emoji: '⭐',
    unlockPoints: 150,
    description: '海星有神奇的再生能力！如果断了一条腕，它能重新长出来，真厉害！',
    color: '#FFB703',
  },
  {
    id: 3,
    name: '螃蟹',
    emoji: '🦀',
    unlockPoints: 300,
    description: '螃蟹走路是横着走的！它有10条腿，前面两条是大钳子，用来保护自己。',
    color: '#E63946',
  },
  {
    id: 4,
    name: '水母',
    emoji: '🪼',
    unlockPoints: 450,
    description: '水母没有大脑、心脏和眼睛，却活了超过5亿年，是地球上最古老的动物之一！',
    color: '#C77DFF',
  },
  {
    id: 5,
    name: '海龟',
    emoji: '🐢',
    unlockPoints: 600,
    description: '海龟可以活100多年！它们每年都会游回出生的沙滩产卵，认路能力超强。',
    color: '#52B788',
  },
  {
    id: 6,
    name: '章鱼',
    emoji: '🐙',
    unlockPoints: 750,
    description: '章鱼有3颗心脏！遇到危险时，它会喷出墨汁来迷惑敌人，然后逃跑。',
    color: '#9B5DE5',
  },
  {
    id: 7,
    name: '河豚',
    emoji: '🐡',
    unlockPoints: 900,
    description: '河豚遇到危险时会把自己变成一个大气球！它吸入大量海水让身体膨胀，让敌人无法吞下它。',
    color: '#FFB4A2',
  },
  {
    id: 8,
    name: '海豚',
    emoji: '🐬',
    unlockPoints: 1050,
    description: '海豚是海洋中最聪明的动物之一！它们会用超声波互相说话，还会帮助落水的人类。',
    color: '#4CC9F0',
  },
  {
    id: 9,
    name: '锤头鲨',
    emoji: '🦈',
    unlockPoints: 1200,
    description: '锤头鲨有奇特的T形头部，眼睛长在两端，可以360度看清周围所有方向！',
    color: '#4895EF',
  },
  {
    id: 10,
    name: '蓝鲸',
    emoji: '🐋',
    unlockPoints: 1350,
    description: '蓝鲸是地球上有史以来最大的动物，比恐龙还大！它的心脏大小像一辆小汽车。',
    color: '#0077B6',
  },
  {
    id: 11,
    name: '海马',
    emoji: '🐴',
    unlockPoints: 1500,
    description: '海马是唯一由爸爸来生宝宝的动物！海马爸爸有一个育儿袋，专门用来孵宝宝。',
    color: '#F4A261',
  },
  {
    id: 12,
    name: '扇贝',
    emoji: '🐚',
    unlockPoints: 1650,
    description: '扇贝有多达200只小眼睛！遇到危险时，它会快速开合贝壳来游泳逃跑。',
    color: '#E9C46A',
  },
  {
    id: 13,
    name: '龙虾',
    emoji: '🦞',
    unlockPoints: 1800,
    description: '龙虾会不断生长，每次蜕壳后会变得更大。科学家发现有些龙虾能活超过100年！',
    color: '#E76F51',
  },
  {
    id: 14,
    name: '珊瑚',
    emoji: '🪸',
    unlockPoints: 1950,
    description: '珊瑚礁被称为"海洋热带雨林"，虽然只占海洋面积的0.1%，却养育了全球25%的海洋生物！',
    color: '#F94144',
  },
  {
    id: 15,
    name: '海獭',
    emoji: '🦦',
    unlockPoints: 2100,
    description: '海獭睡觉时会手牵手！这样可以防止被海浪冲散，真是温馨的海洋动物。',
    color: '#8B7355',
  },
  {
    id: 16,
    name: '海狮',
    emoji: '🦭',
    unlockPoints: 2250,
    description: '海狮非常聪明，能学会各种技巧！它们靠前肢行走，可以在陆地上移动自如。',
    color: '#5C7A8A',
  },
  {
    id: 17,
    name: '灯笼鱼',
    emoji: '🐟',
    unlockPoints: 2400,
    description: '深海灯笼鱼生活在几百米深的黑暗海底，它们用自己发出的蓝色光来吸引猎物！',
    color: '#1D3557',
  },
  {
    id: 18,
    name: '大王乌贼',
    emoji: '🦑',
    unlockPoints: 2550,
    description: '大王乌贼是世界上最大的无脊椎动物，眼睛有篮球那么大！它们生活在深海里，非常神秘。',
    color: '#457B9D',
  },
  {
    id: 19,
    name: '虎鲸',
    emoji: '🐳',
    unlockPoints: 2700,
    description: '虎鲸是海洋中的顶级猎手！它们生活在家族群中，妈妈和孩子一生都在一起。',
    color: '#2B2D42',
  },
  {
    id: 20,
    name: '美人鱼',
    emoji: '🧜',
    unlockPoints: 2850,
    description: '恭喜你！你已经收集了所有海洋动物，成为了海洋大探险家！继续保持好习惯吧！',
    color: '#6A0572',
  },
];

// 根据总积分获取当前解锁状态
export function getUnlockedAnimals(totalPoints: number): {
  unlocked: OceanAnimal[];
  locked: OceanAnimal[];
  nextAnimal: OceanAnimal | null;
  progressToNext: number; // 0-100 的百分比
} {
  const unlocked = OCEAN_ANIMALS.filter(a => a.unlockPoints <= totalPoints);
  const locked = OCEAN_ANIMALS.filter(a => a.unlockPoints > totalPoints);
  const nextAnimal = locked.length > 0 ? locked[0] : null;

  let progressToNext = 100;
  if (nextAnimal) {
    const prevAnimal = unlocked[unlocked.length - 1];
    const prevPoints = prevAnimal ? prevAnimal.unlockPoints : 0;
    const range = nextAnimal.unlockPoints - prevPoints;
    const earned = totalPoints - prevPoints;
    progressToNext = Math.min(100, Math.floor((earned / range) * 100));
  }

  return { unlocked, locked, nextAnimal, progressToNext };
}

// 检查是否解锁了新动物（用于触发庆祝动画）
export function checkNewUnlock(
  prevPoints: number,
  newPoints: number
): OceanAnimal | null {
  const newlyUnlocked = OCEAN_ANIMALS.find(
    a => a.unlockPoints > prevPoints && a.unlockPoints <= newPoints
  );
  return newlyUnlocked || null;
}
