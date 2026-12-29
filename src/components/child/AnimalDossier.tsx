import React, { useMemo } from 'react';
import { OCEAN_ANIMALS } from '../../constants/oceanAnimals';
import { APP_ICONS } from '../../constants/icons';
import {
  IUCN_META,
  getAnimalFactSafe,
  type AnimalFact,
} from '../../constants/oceanAnimalFacts';
import {
  CreatureDossier,
  type CreatureDossierData,
} from './CreatureDossier';

/**
 * AnimalDossier —— 星海朋友图鉴详情页
 *
 * 具体版式已抽到 CreatureDossier（与恐龙篇共用），这里只负责把
 * 海洋动物的数据（含深度尺、IUCN 保护等级）映射成通用档案。
 */

/** 深度尺用对数刻度：动物深度跨度从 15 米到 4000 米，线性刻度会把浅海生物全挤在最左边 */
const MAX_DEPTH = 4000;
function depthToRatio(meters: number): number {
  if (meters <= 0) return 0;
  return Math.min(1, Math.log10(meters + 1) / Math.log10(MAX_DEPTH + 1));
}

interface Props {
  /** 要展示的动物 id，null 表示关闭 */
  animalId: number | null;
  /** 该动物是否已解锁。未解锁时只展示剪影与提示，不剧透内容 */
  unlocked: boolean;
  /** 当前积分，用于未解锁时提示还差多少 */
  currentPoints: number;
  onClose: () => void;
  /** 已解锁时展示「看10秒介绍」 */
  onWatchIntro?: () => void;
}

export function buildOceanDossier(
  animalId: number | null,
  unlocked: boolean
): CreatureDossierData | null {
  const animal = OCEAN_ANIMALS.find((a) => a.id === animalId);
  if (!animal) return null;

  const fact: AnimalFact = getAnimalFactSafe(animal.id, animal.name);
  const iucn = fact.iucn ? IUCN_META[fact.iucn] : null;

  return {
    id: animal.id,
    name: animal.name,
    enName: fact.enName,
    emoji: animal.emoji,
    glyph: animal.glyph,
    color: animal.color,
    category: fact.category,
    description: animal.description,
    facts: fact.facts,
    motion: fact.motion,
    unlockPoints: animal.unlockPoints,
    unlocked,
    theme: 'ocean',
    stats: [
      { icon: APP_ICONS.ruler, label: '体型', value: fact.sizeText },
      { icon: APP_ICONS.clock, label: '寿命', value: fact.lifespanText },
      { icon: APP_ICONS.location, label: '住在哪', value: fact.habitat },
      { icon: APP_ICONS.wave, label: '活动深度', value: fact.depthText },
    ],
    badge: iucn
      ? {
          text: `IUCN ${iucn.short} · ${iucn.label}`,
          color: iucn.color,
          bg: iucn.bg,
          icon: APP_ICONS.shield,
        }
      : null,
    timeline:
      fact.depthMeters > 0
        ? {
            title: '它住在多深的地方？',
            ratio: depthToRatio(fact.depthMeters),
            labels: ['海面', '1000 米', '4000 米'],
            gradient: ['#BFE9FF', '#4FA8D8', '#1B4F72', '#0A1F33'],
          }
        : null,
  };
}

export function AnimalDossier({
  animalId,
  unlocked,
  currentPoints,
  onClose,
  onWatchIntro,
}: Props) {
  const dossier = useMemo(
    () => buildOceanDossier(animalId, unlocked),
    [animalId, unlocked]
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

export default AnimalDossier;
