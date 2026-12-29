/**
 * 恐龙时代 · 第二篇章图鉴数据
 *
 * 设计与星海探险（oceanAnimals.ts）完全一致：
 * 都用「历史累计积分 total_points」做解锁阶梯，方便孩子在同一个进度体系里
 * 从海洋自然过渡到恐龙，不需要额外切换或重新攒分。
 *
 * 积分台阶接在海洋篇最后一只（美人鱼 2850）之后，每 150 分一位，
 * 既保持了原有的节奏感，也避免孩子刚集齐海洋就立刻被"清零"。
 *
 * 数据本身不只是名字 + 一句话，而是带完整的科普字段（时代 / 食性 / 体长 /
 * 体重 / 发现地 / 三条趣味知识），由 DinosaurDossier 渲染成图鉴。
 *
 * 说明：翼龙、沧龙严格来说不是恐龙。这里保留它们，但在 category 里明确标注，
 * 顺带教孩子一个科学小知识——「同时代的邻居 ≠ 恐龙」。
 */

export type DinoEra = 'triassic' | 'jurassic' | 'cretaceous';

export interface DinoEraMeta {
  label: string;
  short: string;
  years: string;
  /** 时代轴上的位置：0 = 三叠纪（最早），2 = 白垩纪（最晚） */
  index: number;
  color: string;
  bg: string;
}

export const DINO_ERA_META: Record<DinoEra, DinoEraMeta> = {
  triassic: {
    label: '三叠纪',
    short: '三叠',
    years: '约 2.5 亿 ~ 2 亿年前',
    index: 0,
    color: '#B45309',
    bg: '#FEF3C7',
  },
  jurassic: {
    label: '侏罗纪',
    short: '侏罗',
    years: '约 2 亿 ~ 1.45 亿年前',
    index: 1,
    color: '#15803D',
    bg: '#DCFCE7',
  },
  cretaceous: {
    label: '白垩纪',
    short: '白垩',
    years: '约 1.45 亿 ~ 6600 万年前',
    index: 2,
    color: '#7C3AED',
    bg: '#EDE9FE',
  },
};

/** 恐龙的运动方式，交由 LivingAnimal 播放对应程序化动画 */
export type DinoMotion = 'stomp' | 'prowl' | 'fly' | 'sway';

export interface Dinosaur {
  /** 专属矢量字形名（DinoIcons 字体），与名字一一对应 */
  glyph: string;
  id: number;
  name: string;
  enName: string;
  emoji: string;
  unlockPoints: number;
  color: string;
  era: DinoEra;
  /** 食性，用于图鉴徽章 */
  diet: '肉食' | '植食' | '杂食';
  /** 分类，如「蜥臀目 · 兽脚亚目」 */
  category: string;
  lengthText: string;
  weightText: string;
  region: string;
  /** 三条趣味知识，儿童视角、口语化 */
  facts: string[];
  /** 一句话简介（解锁弹窗里展示） */
  description: string;
  motion: DinoMotion;
}

export const DINOSAURS: Dinosaur[] = [
  {
    id: 101,
    name: '始盗龙',
    enName: 'Eoraptor',
    emoji: '🦎',
    glyph: 'eoraptor',
    unlockPoints: 3000,
    color: '#8D6E63',
    era: 'triassic',
    diet: '杂食',
    category: '蜥臀目 · 兽脚亚目',
    lengthText: '约 1 米，和小狗差不多长',
    weightText: '约 10 公斤',
    region: '南美洲 · 阿根廷',
    facts: [
      '它的名字意思是「黎明的小偷」，是最早被发现的恐龙之一。',
      '它只有一只小狗那么大，跑得很快，会抓小动物吃。',
      '它的牙齿有尖的也有平的，科学家猜它什么都吃一点。',
    ],
    description: '始盗龙生活在三叠纪的南美洲，个子小、跑得快，是恐龙家族里的机灵鬼。',
    motion: 'prowl',
  },
  {
    id: 102,
    name: '板龙',
    enName: 'Plateosaurus',
    emoji: '🦕',
    glyph: 'plateosaurus',
    unlockPoints: 3150,
    color: '#6D4C41',
    era: 'triassic',
    diet: '植食',
    category: '蜥臀目 · 板龙科',
    lengthText: '6 ~ 10 米',
    weightText: '约 4 吨，比一辆卡车还重',
    region: '欧洲',
    facts: [
      '它是三叠纪的大个子，能用两条后腿站起来够树上的叶子。',
      '它的前爪有一个特别大的拇指，既能抓树枝也能防身。',
      '板龙喜欢成群一起走，留下了很多化石脚印。',
    ],
    description: '板龙是三叠纪的「长脖子大个子」，喜欢成群生活在欧洲的河边。',
    motion: 'stomp',
  },
  {
    id: 103,
    name: '埃雷拉龙',
    enName: 'Herrerasaurus',
    emoji: '🦖',
    glyph: 'herrerasaurus',
    unlockPoints: 3300,
    color: '#795548',
    era: 'triassic',
    diet: '肉食',
    category: '蜥臀目 · 埃雷拉龙科',
    lengthText: '4 ~ 6 米',
    weightText: '200 ~ 350 公斤',
    region: '南美洲 · 阿根廷',
    facts: [
      '它是三叠纪最凶的猎手之一，比始盗龙大得多。',
      '它的下巴能像蛇一样张开，咬住猎物不容易松口。',
      '它的后腿很长，跑起来又快又稳。',
    ],
    description: '埃雷拉龙是三叠纪的猎手，长腿、大嘴，是那个时代的「小霸王」。',
    motion: 'prowl',
  },
  {
    id: 104,
    name: '翼龙',
    enName: 'Pterosaur',
    emoji: '🦅',
    glyph: 'pteranodon',
    unlockPoints: 3450,
    color: '#607D8B',
    era: 'triassic',
    diet: '肉食',
    category: '会飞的邻居 · 不是恐龙哦',
    lengthText: '翼展 1 ~ 11 米',
    weightText: '几公斤到 200 公斤',
    region: '欧洲 · 美洲 · 亚洲',
    facts: [
      '翼龙不是恐龙，它是恐龙的远房亲戚，自己单独算一类。',
      '它的翅膀是一层皮膜，像蝙蝠，而不是鸟那样的羽毛。',
      '它在天上飞，在地上却要用四只脚一起走。',
    ],
    description: '翼龙在天上陪着恐龙生活了一亿多年，但它其实不是恐龙，是会飞的好邻居。',
    motion: 'fly',
  },
  {
    id: 105,
    name: '腕龙',
    enName: 'Brachiosaurus',
    emoji: '🦕',
    glyph: 'brachiosaurus',
    unlockPoints: 3600,
    color: '#4DB6AC',
    era: 'jurassic',
    diet: '植食',
    category: '蜥臀目 · 腕龙科',
    lengthText: '约 25 米，比三辆公交车还长',
    weightText: '约 35 吨',
    region: '北美洲',
    facts: [
      '它的前腿比后腿长，脖子能抬到 12 米高，像四层楼。',
      '它一天要吃几百公斤植物，几乎整天都在吃。',
      '它的心脏要非常用力，才能把血送到那么高的头顶。',
    ],
    description: '腕龙是侏罗纪的「高楼」，抬头就能吃到别的恐龙够不着的树叶。',
    motion: 'stomp',
  },
  {
    id: 106,
    name: '剑龙',
    enName: 'Stegosaurus',
    emoji: '🦔',
    glyph: 'stegosaurus',
    unlockPoints: 3750,
    color: '#7CB342',
    era: 'jurassic',
    diet: '植食',
    category: '鸟臀目 · 剑龙科',
    lengthText: '7 ~ 9 米',
    weightText: '约 5 吨',
    region: '北美洲 · 欧洲',
    facts: [
      '它背上有 17 块大骨板，可能用来吓唬敌人或者调节体温。',
      '它的尾巴末端有 4 根尖刺，是防身的武器。',
      '别看它个子大，脑袋只有核桃那么大。',
    ],
    description: '剑龙背着两排骨板、甩着带刺的尾巴，是侏罗纪最有辨识度的植食恐龙。',
    motion: 'stomp',
  },
  {
    id: 107,
    name: '异特龙',
    enName: 'Allosaurus',
    emoji: '🦖',
    glyph: 'allosaurus',
    unlockPoints: 3900,
    color: '#EF6C00',
    era: 'jurassic',
    diet: '肉食',
    category: '蜥臀目 · 异特龙科',
    lengthText: '8 ~ 12 米',
    weightText: '1.5 ~ 2 吨',
    region: '北美洲',
    facts: [
      '它是侏罗纪的顶级猎手，嘴巴大、牙齿像小刀。',
      '它的手有三根带钩的指头，抓东西很牢。',
      '科学家猜它们会像狼群一样合作捕猎。',
    ],
    description: '异特龙是侏罗纪的王者猎手，跑得快、咬得狠，连大个子恐龙也怕它。',
    motion: 'prowl',
  },
  {
    id: 108,
    name: '梁龙',
    enName: 'Diplodocus',
    emoji: '🐍',
    glyph: 'diplodocus',
    unlockPoints: 4050,
    color: '#F9A825',
    era: 'jurassic',
    diet: '植食',
    category: '蜥臀目 · 梁龙科',
    lengthText: '25 ~ 30 米，是著名的「超长恐龙」',
    weightText: '约 15 吨',
    region: '北美洲',
    facts: [
      '它的尾巴有 80 多节骨头，甩起来像鞭子，还能发出响声。',
      '它的脖子很长却抬不高，主要吃低处的植物。',
      '它的鼻孔长在头顶上，喝水时也能呼吸。',
    ],
    description: '梁龙像一列长长的火车，脖子和尾巴都很惊人，是侏罗纪的「长条冠军」。',
    motion: 'sway',
  },
  {
    id: 109,
    name: '始祖鸟',
    enName: 'Archaeopteryx',
    emoji: '🐦',
    glyph: 'archaeopteryx',
    unlockPoints: 4200,
    color: '#5C6BC0',
    era: 'jurassic',
    diet: '肉食',
    category: '兽脚类 · 近鸟类',
    lengthText: '约 50 厘米',
    weightText: '约 1 公斤',
    region: '欧洲 · 德国',
    facts: [
      '它有羽毛和翅膀，却还长着牙齿和一条长长的骨尾。',
      '它是恐龙慢慢变成鸟类的重要证据，被称为「第一只鸟」。',
      '它的化石保存在细细的石灰岩里，羽毛印子都看得见。',
    ],
    description: '始祖鸟一半像恐龙、一半像鸟，是天空故事里最关键的一页。',
    motion: 'fly',
  },
  {
    id: 110,
    name: '霸王龙',
    enName: 'Tyrannosaurus rex',
    emoji: '🦖',
    glyph: 'tyrannosaurus',
    unlockPoints: 4350,
    color: '#D84315',
    era: 'cretaceous',
    diet: '肉食',
    category: '蜥臀目 · 暴龙科',
    lengthText: '12 ~ 13 米',
    weightText: '8 ~ 9 吨',
    region: '北美洲',
    facts: [
      '它有大约 60 颗牙，最长的一颗有 30 厘米。',
      '它的咬合力是陆地上动物里最强的之一。',
      '它的前腿特别短，只有两根手指，帮不上什么忙。',
    ],
    description: '霸王龙是白垩纪最有名的猎手，大脑袋、粗牙齿，走路都带着震动。',
    motion: 'stomp',
  },
  {
    id: 111,
    name: '三角龙',
    enName: 'Triceratops',
    emoji: '🦏',
    glyph: 'triceratops',
    unlockPoints: 4500,
    color: '#43A047',
    era: 'cretaceous',
    diet: '植食',
    category: '鸟臀目 · 角龙科',
    lengthText: '8 ~ 9 米',
    weightText: '6 ~ 12 吨',
    region: '北美洲',
    facts: [
      '它头上有三只角，还有一块像盾牌一样的大颈盾。',
      '颈盾能保护脖子，也能向同伴炫耀。',
      '它的牙齿像剪刀，能剪断很硬的植物。',
    ],
    description: '三角龙是白垩纪的「移动堡垒」，三只角和颈盾让它连霸王龙都敢顶。',
    motion: 'stomp',
  },
  {
    id: 112,
    name: '甲龙',
    enName: 'Ankylosaurus',
    emoji: '🐢',
    glyph: 'ankylosaurus',
    unlockPoints: 4650,
    color: '#8D6E63',
    era: 'cretaceous',
    diet: '植食',
    category: '鸟臀目 · 甲龙科',
    lengthText: '6 ~ 8 米',
    weightText: '约 6 吨',
    region: '北美洲',
    facts: [
      '它背上铺满骨甲，像一辆会走路的小坦克。',
      '它的尾巴末端有一个大骨锤，甩一下很有威力。',
      '连眼皮上都长着骨片，全身几乎没有弱点。',
    ],
    description: '甲龙把自己武装成了一辆坦克，遇到危险就低头护住肚子，再用尾巴反击。',
    motion: 'stomp',
  },
  {
    id: 113,
    name: '副栉龙',
    enName: 'Parasaurolophus',
    emoji: '🦆',
    glyph: 'parasaurolophus',
    unlockPoints: 4800,
    color: '#00897B',
    era: 'cretaceous',
    diet: '植食',
    category: '鸟臀目 · 鸭嘴龙科',
    lengthText: '9 ~ 12 米',
    weightText: '约 2.5 吨',
    region: '北美洲',
    facts: [
      '它头顶有一根长长的冠，能发出低沉的号声。',
      '它的嘴巴扁扁的，像鸭子，方便啃植物。',
      '它可能用叫声和家人联系，就像在「打电话」。',
    ],
    description: '副栉龙是恐龙里的「小号手」，头顶长冠一吹，整个族群都听得到。',
    motion: 'stomp',
  },
  {
    id: 114,
    name: '迅猛龙',
    enName: 'Velociraptor',
    emoji: '🪶',
    glyph: 'velociraptor',
    unlockPoints: 4950,
    color: '#C62828',
    era: 'cretaceous',
    diet: '肉食',
    category: '蜥臀目 · 驰龙科',
    lengthText: '约 2 米，其实只有火鸡那么大',
    weightText: '约 15 公斤',
    region: '亚洲 · 蒙古',
    facts: [
      '它身上长着羽毛，和鸡、鸽子是远房亲戚。',
      '它脚上有一个镰刀形的大爪子，用来抓住猎物。',
      '电影里的迅猛龙被放大了，真正的它比人矮很多。',
    ],
    description: '迅猛龙个头不大，却非常聪明、跑得飞快，是白垩纪的「小刺客」。',
    motion: 'prowl',
  },
  {
    id: 115,
    name: '肿头龙',
    enName: 'Pachycephalosaurus',
    emoji: '🐏',
    glyph: 'pachycephalosaurus',
    unlockPoints: 5100,
    color: '#6D4C41',
    era: 'cretaceous',
    diet: '杂食',
    category: '鸟臀目 · 肿头龙科',
    lengthText: '4 ~ 5 米',
    weightText: '约 450 公斤',
    region: '北美洲',
    facts: [
      '它头顶有一块又厚又圆的骨头，像戴了头盔。',
      '它们可能会用脑袋互相顶撞，比谁的力气大。',
      '有的头骨上留着愈合的伤口，说明真的顶过。',
    ],
    description: '肿头龙顶着厚厚的「头盔」，是恐龙里最爱比头硬的家伙。',
    motion: 'stomp',
  },
  {
    id: 116,
    name: '慈母龙',
    enName: 'Maiasaura',
    emoji: '🥚',
    glyph: 'maiasaura',
    unlockPoints: 5250,
    color: '#FFB300',
    era: 'cretaceous',
    diet: '植食',
    category: '鸟臀目 · 鸭嘴龙科',
    lengthText: '约 9 米',
    weightText: '约 4 吨',
    region: '北美洲',
    facts: [
      '它的名字意思是「好妈妈蜥蜴」，因为它会照顾宝宝。',
      '科学家发现过成片的恐龙蛋和刚出生的小恐龙化石。',
      '它会一直照顾小恐龙很久，直到它们能自己找吃的。',
    ],
    description: '慈母龙是恐龙里出了名的好妈妈，会把蛋放在窝里，还会喂养小宝宝。',
    motion: 'stomp',
  },
  {
    id: 117,
    name: '棘龙',
    enName: 'Spinosaurus',
    emoji: '🐊',
    glyph: 'spinosaurus',
    unlockPoints: 5400,
    color: '#00695C',
    era: 'cretaceous',
    diet: '肉食',
    category: '蜥臀目 · 棘龙科',
    lengthText: '12 ~ 15 米',
    weightText: '7 ~ 10 吨',
    region: '非洲',
    facts: [
      '它背上有一面高高的「帆」，由长长的骨刺撑起来。',
      '它的嘴巴像鳄鱼，适合在水边抓鱼。',
      '它可能是第一种会游泳的恐龙，尾巴能像鱼一样摆。',
    ],
    description: '棘龙背着一面大帆，喜欢在水边抓鱼，是恐龙里少见的「游泳高手」。',
    motion: 'prowl',
  },
  {
    id: 118,
    name: '沧龙',
    enName: 'Mosasaurus',
    emoji: '🐋',
    glyph: 'mosasaurus',
    unlockPoints: 5550,
    color: '#0277BD',
    era: 'cretaceous',
    diet: '肉食',
    category: '有鳞目 · 沧龙科 · 不是恐龙',
    lengthText: '13 ~ 17 米',
    weightText: '约 10 吨',
    region: '欧洲 · 北美洲',
    facts: [
      '它不是恐龙，而是海里的巨型蜥蜴，和蛇是亲戚。',
      '它的四肢变成了鳍，游泳又快又灵活。',
      '它和恐龙生活在同一个时代，是海里的顶级猎手。',
    ],
    description: '沧龙统治着白垩纪的海洋，它不是恐龙，却是那个时代最可怕的海中猎手。',
    motion: 'sway',
  },
];

/** 恐龙篇的积分区间（用于「篇章进度」文案） */
export const DINO_POINT_START = DINOSAURS[0].unlockPoints;
export const DINO_POINT_END = DINOSAURS[DINOSAURS.length - 1].unlockPoints;

/** 按累计积分计算恐龙篇的解锁状态 */
export function getUnlockedDinosaurs(totalPoints: number): {
  unlocked: Dinosaur[];
  locked: Dinosaur[];
  next: Dinosaur | null;
} {
  const unlocked = DINOSAURS.filter((d) => d.unlockPoints <= totalPoints);
  const locked = DINOSAURS.filter((d) => d.unlockPoints > totalPoints);
  return { unlocked, locked, next: locked[0] ?? null };
}

/**
 * 时代轴位置换算：三叠纪 0%、侏罗纪 50%、白垩纪 100%。
 * 用于图鉴里的「它生活在哪个时代」进度条。
 */
export function eraToRatio(era: DinoEra): number {
  return DINO_ERA_META[era].index / 2;
}
