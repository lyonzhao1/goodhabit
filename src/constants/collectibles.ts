import { OCEAN_ANIMALS } from './oceanAnimals';
import { DINOSAURS } from './dinosaurs';

/**
 * 收集系统的统一视图
 *
 * 海洋篇（20 位）与恐龙篇（18 位）共用同一条「历史累计积分」阶梯：
 * 海洋 0 ~ 2850，恐龙 3000 ~ 5550。这样孩子集齐海洋后，
 * 下一个目标自然就是恐龙，进度条不会突然归零。
 *
 * 这里只做「只读汇总」，不复制任何业务数据；两篇章仍各自维护自己的数据表，
 * 避免一处改动要同步两个地方。
 */

/** 收集物最小公共字段（海洋动物 / 恐龙都满足） */
export interface Collectible {
  id: number;
  name: string;
  emoji: string;
  /** 专属矢量字形名（恐龙全部、海马），有则优先于 emoji 展示 */
  glyph?: string;
  unlockPoints: number;
  description: string;
  color: string;
}

export type ChapterKey = 'ocean' | 'dino';

export interface ChapterMeta {
  key: ChapterKey;
  title: string;
  tabLabel: string;
  emoji: string;
  accent: string;
  /** 篇章标题下的一句副标题 */
  subtitle: string;
}

export const CHAPTERS: Record<ChapterKey, ChapterMeta> = {
  ocean: {
    key: 'ocean',
    title: '星海探险',
    tabLabel: '海洋篇',
    emoji: '🐬',
    accent: '#7EC8E3',
    subtitle: '潜入深海，认识会游泳的朋友',
  },
  dino: {
    key: 'dino',
    title: '恐龙时代',
    tabLabel: '恐龙篇',
    emoji: '🦕',
    accent: '#FFB347',
    subtitle: '回到远古，认识陆地上的巨兽',
  },
};

/** 全部收集物，按解锁分数升序（两篇章本身已各自有序，海洋在前） */
export const ALL_CREATURES: Collectible[] = [...OCEAN_ANIMALS, ...DINOSAURS];

/** 按篇章取收集物列表 */
export function getChapterCreatures(chapter: ChapterKey): Collectible[] {
  return chapter === 'ocean' ? OCEAN_ANIMALS : DINOSAURS;
}

/** 根据 id 判断某只收集物属于哪一篇章 */
export function getCreatureChapter(id: number): ChapterKey {
  return DINOSAURS.some((d) => d.id === id) ? 'dino' : 'ocean';
}

export interface ChapterProgress {
  chapter: ChapterKey;
  unlocked: Collectible[];
  locked: Collectible[];
  next: Collectible | null;
  /** 0-100，指向篇章内下一只的进度 */
  progressToNext: number;
  /** 篇章内已解锁数量 / 总数 */
  unlockedCount: number;
  totalCount: number;
}

/** 计算指定篇章的收集进度 */
export function getChapterProgress(
  totalPoints: number,
  chapter: ChapterKey
): ChapterProgress {
  const list = getChapterCreatures(chapter);
  const unlocked = list.filter((c) => c.unlockPoints <= totalPoints);
  const locked = list.filter((c) => c.unlockPoints > totalPoints);
  const next = locked[0] ?? null;

  let progressToNext = 100;
  if (next) {
    const prevPoints = unlocked.length > 0 ? unlocked[unlocked.length - 1].unlockPoints : 0;
    const range = next.unlockPoints - prevPoints;
    const earned = totalPoints - prevPoints;
    progressToNext = Math.max(0, Math.min(100, Math.floor((earned / range) * 100)));
  }

  return {
    chapter,
    unlocked,
    locked,
    next,
    progressToNext,
    unlockedCount: unlocked.length,
    totalCount: list.length,
  };
}

export interface CollectionProgress {
  /** 全部已解锁的收集物 */
  unlocked: Collectible[];
  /** 全局排序下一位（可能是海洋，也可能是恐龙） */
  next: Collectible | null;
  /** 指向下一位的进度百分比 */
  progressToNext: number;
  unlockedCount: number;
  totalCount: number;
}

/** 跨篇章的总体进度（儿童首页的「下一个朋友」用它） */
export function getCollectionProgress(totalPoints: number): CollectionProgress {
  const unlocked = ALL_CREATURES.filter((c) => c.unlockPoints <= totalPoints);
  const next = ALL_CREATURES.find((c) => c.unlockPoints > totalPoints) ?? null;

  let progressToNext = 100;
  if (next) {
    const prevPoints = unlocked.length > 0 ? unlocked[unlocked.length - 1].unlockPoints : 0;
    const range = next.unlockPoints - prevPoints;
    const earned = totalPoints - prevPoints;
    progressToNext = Math.max(0, Math.min(100, Math.floor((earned / range) * 100)));
  }

  return {
    unlocked,
    next,
    progressToNext,
    unlockedCount: unlocked.length,
    totalCount: ALL_CREATURES.length,
  };
}

/**
 * 检查这次加分是否解锁了新的收集物（跨篇章）。
 * 返回第一个跨过门槛的收集物，用于触发庆祝弹窗。
 */
export function checkAnyNewUnlock(
  prevPoints: number,
  newPoints: number
): Collectible | null {
  if (newPoints <= prevPoints) return null;
  return (
    ALL_CREATURES.find(
      (c) => c.unlockPoints > prevPoints && c.unlockPoints <= newPoints
    ) ?? null
  );
}
