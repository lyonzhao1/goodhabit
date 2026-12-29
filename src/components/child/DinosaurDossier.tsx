import React, { useMemo } from 'react';
import { DINOSAURS, DINO_ERA_META, eraToRatio } from '../../constants/dinosaurs';
import { APP_ICONS } from '../../constants/icons';
import {
  CreatureDossier,
  type CreatureDossierData,
} from './CreatureDossier';

/**
 * DinosaurDossier —— 恐龙时代图鉴详情页
 *
 * 与海洋篇共用 CreatureDossier 版式，差异只有：
 * 1. 标尺换成「三叠纪 → 侏罗纪 → 白垩纪」时代轴；
 * 2. 档案格子换成食性 / 体长 / 体重 / 发现地；
 * 3. 徽章展示生存年代，而不是 IUCN 保护等级（恐龙已经灭绝了）。
 */

interface Props {
  /** 要展示的恐龙 id，null 表示关闭 */
  dinoId: number | null;
  unlocked: boolean;
  currentPoints: number;
  onClose: () => void;
  /** 已解锁时展示「看10秒介绍」 */
  onWatchIntro?: () => void;
}

export function buildDinoDossier(
  dinoId: number | null,
  unlocked: boolean
): CreatureDossierData | null {
  const dino = DINOSAURS.find((d) => d.id === dinoId);
  if (!dino) return null;

  const era = DINO_ERA_META[dino.era];

  return {
    id: dino.id,
    name: dino.name,
    enName: dino.enName,
    emoji: dino.emoji,
    glyph: dino.glyph,
    color: dino.color,
    category: dino.category,
    description: dino.description,
    facts: dino.facts,
    motion: dino.motion,
    unlockPoints: dino.unlockPoints,
    unlocked,
    theme: 'land',
    stats: [
      { icon: APP_ICONS.diet, label: '吃什么', value: dino.diet },
      { icon: APP_ICONS.ruler, label: '体长', value: dino.lengthText },
      { icon: APP_ICONS.weight, label: '体重', value: dino.weightText },
      { icon: APP_ICONS.location, label: '发现地', value: dino.region },
    ],
    badge: {
      text: `${era.label} · ${era.years}`,
      color: era.color,
      bg: era.bg,
      icon: APP_ICONS.hourglass,
    },
    timeline: {
      title: '它生活在哪个时代？',
      ratio: eraToRatio(dino.era),
      labels: ['三叠纪', '侏罗纪', '白垩纪'],
      gradient: ['#FDE68A', '#BBF7D0', '#C4B5FD', '#A78BFA'],
    },
  };
}

export function DinosaurDossier({
  dinoId,
  unlocked,
  currentPoints,
  onClose,
  onWatchIntro,
}: Props) {
  const dossier = useMemo(
    () => buildDinoDossier(dinoId, unlocked),
    [dinoId, unlocked]
  );

  return (
    <CreatureDossier
      creature={dossier}
      currentPoints={currentPoints}
      onClose={onClose}
      onWatchIntro={onWatchIntro}
    />
  );
}

export default DinosaurDossier;
