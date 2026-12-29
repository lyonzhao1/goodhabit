/**
 * 星海朋友 · 科普图鉴数据
 *
 * 设计说明：
 * oceanAnimals.ts 里的 OceanAnimal 只有 name/emoji/description 一句话，撑不起
 * 「解锁后给孩子一段有内容的介绍」。这里按 id 关联一份更厚的图鉴数据，
 * 采用「旁挂扩展」而非直接改 OceanAnimal 接口 —— 这样 ocean.tsx / index.tsx /
 * UnlockModal.tsx 等现有引用点完全不受影响，可以渐进接入。
 *
 * 关于视频：AnimalFact 预留了 videoUrl 字段。当前 APK 未打包 expo-video
 * （已实证 dex 中 0 命中），所以真视频需要重新构建安装包才能播放；
 * 在那之前，介绍页用 motion 字段驱动 Reanimated 程序化动画让动物「活起来」，
 * 零体积、离线可用、可随 OTA 更新。将来拿到正版片源，填上 videoUrl 即可无缝接入。
 */

/** 动物的运动方式，决定介绍页与图鉴卡片里播放哪一套程序化动画 */
export type AnimalMotion =
  | 'swim' // 左右游动 + 身体摆动（鱼类）
  | 'cruise' // 平稳巡游 + 轻微起伏（鲸豚鲨）
  | 'float' // 上下漂浮 + 伞盖脉动（水母）
  | 'jet' // 喷射推进 + 触手摆动（章鱼乌贼）
  | 'crawl' // 横向爬行 + 轻微颠簸（螃蟹龙虾）
  | 'drift' // 缓慢漂移 + 翻转（海龟海星海贝）
  | 'bounce' // 弹跳 + 拍打（海獭海狮）
  | 'sway' // 原地摇摆 + 呼吸（珊瑚海马）
  | 'glow' // 发光闪烁 + 游动（深海灯笼鱼）
  | 'magic' // 旋转 + 星光（美人鱼，传说生物专属）
  // 以下三种供恐龙篇使用：大型四足 / 兽脚类潜行 / 飞行
  | 'stomp' // 沉重踏步（腕龙、甲龙等大型恐龙）
  | 'prowl' // 低身巡行（霸王龙、迅猛龙等）
  | 'fly'; // 上下拍翼飞行（翼龙、始祖鸟）

/** IUCN 红色名录受威胁等级 */
export type IucnStatus = 'LC' | 'NT' | 'VU' | 'EN' | 'CR' | 'DD';

export interface AnimalFact {
  /** 对应 OCEAN_ANIMALS 里的 id */
  id: number;
  /** 英文名，顺便做双语启蒙 */
  enName: string;
  /** 生物分类，如「辐鳍鱼纲 · 雀鲷科」 */
  category: string;
  /** 栖息地 */
  habitat: string;
  /** 体型描述 */
  sizeText: string;
  /** 寿命描述 */
  lifespanText: string;
  /** 活动深度，用于「深度尺」可视化 */
  depthText: string;
  /** 深度数值（米），用于排序与画深度条；深海生物给较大值 */
  depthMeters: number;
  /** IUCN 保护等级，null 表示传说生物或不适用 */
  iucn: IucnStatus | null;
  /** 3 条趣味知识，儿童视角、口语化、每条不超过 40 字 */
  facts: string[];
  /** 运动动画预设 */
  motion: AnimalMotion;
  /** 预留：正版介绍片源。填了且 App 具备播放能力时优先展示视频 */
  videoUrl?: string;
}

/** IUCN 等级的中文标签与配色，用于保护等级徽章 */
export const IUCN_META: Record<IucnStatus, { label: string; short: string; color: string; bg: string }> = {
  LC: { label: '无危', short: 'LC', color: '#1B7F5A', bg: '#E4F7EE' },
  NT: { label: '近危', short: 'NT', color: '#7A8B12', bg: '#F3F8DC' },
  VU: { label: '易危', short: 'VU', color: '#C77C0A', bg: '#FFF1DC' },
  EN: { label: '濒危', short: 'EN', color: '#D2542F', bg: '#FFE9E1' },
  CR: { label: '极危', short: 'CR', color: '#B3261E', bg: '#FFE0DE' },
  DD: { label: '数据缺乏', short: 'DD', color: '#6B7280', bg: '#F1F2F4' },
};

export const ANIMAL_FACTS: AnimalFact[] = [
  {
    id: 1,
    enName: 'Clownfish',
    category: '辐鳍鱼纲 · 雀鲷科',
    habitat: '热带珊瑚礁的海葵丛中',
    sizeText: '约 11 厘米，和一个手掌差不多长',
    lifespanText: '6 ~ 10 年',
    depthText: '1 ~ 15 米',
    depthMeters: 15,
    iucn: 'LC',
    facts: [
      '小丑鱼住在海葵里，海葵的毒刺保护它，它帮海葵清理残渣，是海洋里的好室友。',
      '它身上那层黏液能让自己不被海葵蜇到，别的鱼可没这个本事。',
      '所有小丑鱼出生时都是雄性，族群里最大的一条会变成雌性当妈妈。',
    ],
    motion: 'swim',
  },
  {
    id: 2,
    enName: 'Starfish',
    category: '海星纲 · 棘皮动物',
    habitat: '潮间带到海底的岩石与沙地',
    sizeText: '10 ~ 30 厘米，大的能到 50 厘米',
    lifespanText: '5 ~ 35 年',
    depthText: '潮间带 ~ 6000 米',
    depthMeters: 200,
    iucn: null,
    facts: [
      '海星没有大脑也没有血液，靠海水在体内流动来运送养分。',
      '它的手臂断了能再长出来，有的种类甚至能从一条手臂长出一整只海星。',
      '吃东西时它会把胃从嘴里翻出来，包住食物消化完再收回去。',
    ],
    motion: 'drift',
  },
  {
    id: 3,
    enName: 'Crab',
    category: '软甲纲 · 十足目',
    habitat: '海岸礁石、沙滩与浅海',
    sizeText: '几厘米到 4 米不等（甘氏巨螯蟹）',
    lifespanText: '3 ~ 12 年',
    depthText: '潮间带 ~ 100 米',
    depthMeters: 100,
    iucn: null,
    facts: [
      '螃蟹横着走是因为腿关节只能向两侧弯，这样走反而更快更省力。',
      '它的外壳是硬硬的盔甲，长大时要先脱掉旧壳，刚脱完时软得像果冻。',
      '螃蟹的血是蓝色的，因为里面用的是铜而不是铁来运送氧气。',
    ],
    motion: 'crawl',
  },
  {
    id: 4,
    enName: 'Jellyfish',
    category: '钵水母纲 · 刺胞动物',
    habitat: '从海面到深海的开阔水域',
    sizeText: '几毫米到 2 米（狮鬃水母）',
    lifespanText: '几个月到 1 年，灯塔水母可「返老还童」',
    depthText: '海面 ~ 3000 米',
    depthMeters: 700,
    iucn: null,
    facts: [
      '水母没有大脑、心脏和骨头，身体里 95% 都是水。',
      '它在海洋里已经漂了 5 亿年，比恐龙出现得还要早得多。',
      '灯塔水母变老后能重新变回幼体，理论上可以一直循环下去。',
    ],
    motion: 'float',
  },
  {
    id: 5,
    enName: 'Sea Turtle',
    category: '爬行纲 · 海龟科',
    habitat: '热带与亚热带的浅海、海草床',
    sizeText: '60 ~ 120 厘米，最重可达 200 公斤',
    lifespanText: '50 ~ 80 年',
    depthText: '海面 ~ 300 米',
    depthMeters: 300,
    iucn: 'EN',
    facts: [
      '海龟会记住自己出生的那片沙滩，长大后再远也要回去产卵。',
      '它的壳和脊椎连在一起，是身体的一部分，不能像乌龟那样爬出来。',
      '蛋在沙里的温度决定宝宝性别：热一点是女孩，凉一点是男孩。',
    ],
    motion: 'drift',
  },
  {
    id: 6,
    enName: 'Octopus',
    category: '头足纲 · 章鱼目',
    habitat: '海底岩缝、洞穴与珊瑚礁',
    sizeText: '1 厘米到 5 米（北太平洋巨型章鱼）',
    lifespanText: '1 ~ 5 年',
    depthText: '潮间带 ~ 5000 米',
    depthMeters: 500,
    iucn: 'DD',
    facts: [
      '章鱼有三颗心脏和蓝色的血，两颗负责把血送到鳃，一颗管全身。',
      '它有 9 个「大脑」：一个在头部，八条腕足里各有一个，能自己思考。',
      '它能在眨眼间改变皮肤的颜色和纹理，是海洋里的变装大师。',
    ],
    motion: 'jet',
  },
  {
    id: 7,
    enName: 'Pufferfish',
    category: '辐鳍鱼纲 · 鲀科',
    habitat: '热带与亚热带的近海、珊瑚礁',
    sizeText: '2 ~ 60 厘米',
    lifespanText: '4 ~ 8 年',
    depthText: '1 ~ 200 米',
    depthMeters: 200,
    iucn: null,
    facts: [
      '遇到危险它会大口吞水，把自己撑成一个圆滚滚的刺球。',
      '它体内的河豚毒素比氰化物还强一千倍，所以不能随便吃。',
      '它游泳很慢，但能靠胸鳍灵活地前后左右转向，甚至能倒着游。',
    ],
    motion: 'swim',
  },
  {
    id: 8,
    enName: 'Dolphin',
    category: '哺乳纲 · 鲸目 · 海豚科',
    habitat: '温带与热带的开阔海域',
    sizeText: '1.7 ~ 4 米，重 50 ~ 600 公斤',
    lifespanText: '40 ~ 60 年',
    depthText: '海面 ~ 300 米',
    depthMeters: 300,
    iucn: 'LC',
    facts: [
      '海豚用「咔哒」声做回声定位，靠听回声判断前方有什么。',
      '它们睡觉时只让半个大脑休息，另半个保持清醒，这样不会沉下去。',
      '每只海豚都有自己独特的口哨声，就像名字一样，同伴会喊它。',
    ],
    motion: 'cruise',
  },
  {
    id: 9,
    enName: 'Hammerhead Shark',
    category: '软骨鱼纲 · 双髻鲨科',
    habitat: '热带与温带的沿岸大陆架',
    sizeText: '0.9 ~ 6 米，重可达 450 公斤',
    lifespanText: '20 ~ 30 年',
    depthText: '海面 ~ 275 米',
    depthMeters: 275,
    iucn: 'CR',
    facts: [
      '它头上那个「锤子」让两只眼睛离得很远，视野比别的鲨鱼宽得多。',
      '锤头里布满电感受器，能探测到藏在沙子里的鱼发出的微弱电流。',
      '白天它们成群巡游，晚上就各自单独出去找吃的。',
    ],
    motion: 'cruise',
  },
  {
    id: 10,
    enName: 'Blue Whale',
    category: '哺乳纲 · 鲸目 · 须鲸科',
    habitat: '各大洋的开阔冷水海域',
    sizeText: '可达 30 米，重约 180 吨',
    lifespanText: '80 ~ 90 年',
    depthText: '海面 ~ 500 米',
    depthMeters: 500,
    iucn: 'EN',
    facts: [
      '蓝鲸是地球历史上最大的动物，光它的舌头就有一头大象那么重。',
      '它的心脏和小汽车差不多大，心跳声在两公里外都能测到。',
      '它每天要吃掉约 4 吨磷虾，全靠嘴里 300 多片鲸须过滤海水。',
    ],
    motion: 'cruise',
  },
  {
    id: 11,
    enName: 'Seahorse',
    category: '辐鳍鱼纲 · 海龙科',
    habitat: '海草床、红树林与珊瑚礁',
    sizeText: '1.5 ~ 35 厘米',
    lifespanText: '1 ~ 5 年',
    depthText: '1 ~ 50 米',
    depthMeters: 50,
    iucn: 'VU',
    facts: [
      '海马是爸爸怀孕生宝宝，一次能生几百只小海马。',
      '它游泳很慢，靠背上的小鳍每秒扇动几十次才勉强前进。',
      '它的尾巴能像猴子一样卷住海草，这样就不会被水流冲走。',
    ],
    motion: 'sway',
  },
  {
    id: 12,
    enName: 'Scallop',
    category: '双壳纲 · 海扇蛤科',
    habitat: '浅海沙质与砾石海底',
    sizeText: '5 ~ 15 厘米',
    lifespanText: '2 ~ 20 年',
    depthText: '5 ~ 100 米',
    depthMeters: 100,
    iucn: null,
    facts: [
      '扇贝会游泳！它快速开合贝壳喷水，就能一鼓一鼓地向前冲。',
      '它的壳边缘长着几十只蓝色的小眼睛，能感觉到有东西靠近。',
      '大多数贝类都固定不动，扇贝是少数会主动搬家的。',
    ],
    motion: 'drift',
  },
  {
    id: 13,
    enName: 'Lobster',
    category: '软甲纲 · 十足目 · 螯龙虾科',
    habitat: '冷水的岩礁海底与洞穴',
    sizeText: '25 ~ 60 厘米，最大记录超过 1 米',
    lifespanText: '40 ~ 100 年',
    depthText: '4 ~ 50 米',
    depthMeters: 50,
    iucn: null,
    facts: [
      '龙虾一辈子都在长身体，每年要脱壳好几次，能活到一百岁。',
      '它的牙齿长在胃里，靠三颗小硬齿把食物磨碎。',
      '龙虾的血也是蓝色的，遇到危险会喷出黏糊糊的液体吓退敌人。',
    ],
    motion: 'crawl',
  },
  {
    id: 14,
    enName: 'Coral',
    category: '珊瑚虫纲 · 石珊瑚目',
    habitat: '温暖清澈的浅海珊瑚礁',
    sizeText: '单个珊瑚虫几毫米，礁体可绵延数百公里',
    lifespanText: '珊瑚虫群体可存活数百年',
    depthText: '0 ~ 60 米（需阳光）',
    depthMeters: 60,
    iucn: 'VU',
    facts: [
      '珊瑚其实是动物！每个小珊瑚虫都和海藻住在一起，海藻给它颜色和食物。',
      '海水太热时珊瑚会把海藻赶走，变成白色，这就是「珊瑚白化」。',
      '珊瑚礁只占海底面积的 1%，却养着四分之一的海洋生物。',
    ],
    motion: 'sway',
  },
  {
    id: 15,
    enName: 'Sea Otter',
    category: '哺乳纲 · 食肉目 · 鼬科',
    habitat: '北太平洋的沿岸海藻林',
    sizeText: '1 ~ 1.5 米，重 14 ~ 45 公斤',
    lifespanText: '10 ~ 20 年',
    depthText: '海面 ~ 100 米',
    depthMeters: 100,
    iucn: 'EN',
    facts: [
      '海獭睡觉时会手牵着手漂在水面，这样就不会被水流冲散。',
      '它的毛是动物界最密的，每平方厘米有十几万根，靠毛保暖而不是脂肪。',
      '它会用石头当锤子敲开贝壳，还会把喜欢的石头藏在腋下的皮兜里。',
    ],
    motion: 'bounce',
  },
  {
    id: 16,
    enName: 'Sea Lion',
    category: '哺乳纲 · 食肉目 · 海狮科',
    habitat: '温带与亚热带的岩岸、沙滩',
    sizeText: '1.5 ~ 2.5 米，重 100 ~ 1000 公斤',
    lifespanText: '20 ~ 30 年',
    depthText: '海面 ~ 400 米',
    depthMeters: 400,
    iucn: 'LC',
    facts: [
      '海狮有外耳廓，海豹没有，这是分辨它们最简单的办法。',
      '它在水里能憋气 40 分钟，游得比人快十倍。',
      '海狮很聪明，能学会玩接球、顶球，还能记住很多动作。',
    ],
    motion: 'bounce',
  },
  {
    id: 17,
    enName: 'Anglerfish',
    category: '辐鳍鱼纲 · 鮟鱇目',
    habitat: '200 米以下的漆黑深海',
    sizeText: '20 厘米 ~ 1 米',
    lifespanText: '约 25 年',
    depthText: '200 ~ 4000 米',
    depthMeters: 2000,
    iucn: 'DD',
    facts: [
      '它头顶那根「小灯笼」里住着会发光的细菌，用来在黑暗里引诱小鱼。',
      '深海太黑找不到伴侣，所以雄鱼遇到雌鱼就会咬住并融合成一家人。',
      '它的牙齿向内弯，猎物一旦被咬住就再也退不出来。',
    ],
    motion: 'glow',
  },
  {
    id: 18,
    enName: 'Giant Squid',
    category: '头足纲 · 管鱿目',
    habitat: '全球各大洋的 300 ~ 1000 米深处',
    sizeText: '可达 13 米，重约 275 公斤',
    lifespanText: '约 5 年',
    depthText: '300 ~ 1000 米',
    depthMeters: 1000,
    iucn: 'DD',
    facts: [
      '大王乌贼有动物界最大的眼睛，直径可达 27 厘米，和一个餐盘一样大。',
      '人类直到 2004 年才第一次拍到它在海里活着的样子。',
      '它的天敌是抹香鲸，鲸鱼身上的圆形伤疤就是被它的吸盘留下的。',
    ],
    motion: 'jet',
  },
  {
    id: 19,
    enName: 'Orca',
    category: '哺乳纲 · 鲸目 · 海豚科',
    habitat: '从极地到热带的所有海域',
    sizeText: '6 ~ 8 米，重 3 ~ 6 吨',
    lifespanText: '雌性 50 ~ 80 年，雄性 30 ~ 60 年',
    depthText: '海面 ~ 250 米',
    depthMeters: 250,
    iucn: 'DD',
    facts: [
      '虎鲸其实是最大的海豚，不是鲸鱼，它站在海洋食物链的最顶端。',
      '不同的虎鲸家族有自己的「方言」和捕猎技巧，会一代代教给小虎鲸。',
      '它黑白配色是伪装：从上看和深水混在一起，从下看和亮水面混在一起。',
    ],
    motion: 'cruise',
  },
  {
    id: 20,
    enName: 'Mermaid',
    category: '传说中的海洋精灵',
    habitat: '故事里的每一片海',
    sizeText: '和小朋友一样高',
    lifespanText: '永远活在故事里',
    depthText: '想象有多深就有多深',
    depthMeters: 0,
    iucn: null,
    facts: [
      '美人鱼是全世界水手传说里的朋友，每个国家都有自己的版本。',
      '科学家认为，古人看到的「美人鱼」其实是浮出水面喂奶的海牛。',
      '它是海洋送给想象力的礼物，提醒你：海里还有很多秘密等着被发现。',
    ],
    motion: 'magic',
  },
];

/** 按 id 建立索引，避免每次介绍页都遍历数组 */
const FACTS_BY_ID: Record<number, AnimalFact> = ANIMAL_FACTS.reduce(
  (acc, fact) => {
    acc[fact.id] = fact;
    return acc;
  },
  {} as Record<number, AnimalFact>
);

export function getAnimalFact(id: number): AnimalFact | undefined {
  return FACTS_BY_ID[id];
}

/**
 * 兜底数据：万一某个动物没配图鉴（比如后续新增动物忘了补），
 * 介绍页仍能正常渲染，不会白屏。
 */
export function getAnimalFactSafe(id: number, fallbackName: string): AnimalFact {
  return (
    FACTS_BY_ID[id] ?? {
      id,
      enName: '',
      category: '海洋生物',
      habitat: '广阔的海洋',
      sizeText: '—',
      lifespanText: '—',
      depthText: '—',
      depthMeters: 0,
      iucn: null,
      facts: [`${fallbackName} 是星海里的朋友，等着你去了解更多。`],
      motion: 'swim',
    }
  );
}
