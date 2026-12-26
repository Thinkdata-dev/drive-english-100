import coreData from './coreExpressions.json';
import type { ExpressionItem } from '../types/expression';

interface RawExpression {
  day: number;
  chapter: number;
  chapterTitle: string;
  pattern: string;
  meaning: string;
  nuance: string;
  examples: { en: string; ko: string }[];
  dialogue: { speaker: 'A' | 'B'; en: string; ko: string }[];
  drills: { ko: string; en: string }[];
}

export const CORE_EXPRESSIONS: ExpressionItem[] = (coreData as RawExpression[]).map((item) => ({
  ...item,
  id: `day-${String(item.day).padStart(3, '0')}`,
  source: 'core',
}));

export interface ChapterMeta {
  chapter: number;
  title: string;
  dayStart: number;
  dayEnd: number;
  count: number;
}

export const CHAPTERS: ChapterMeta[] = (() => {
  const map = new Map<number, ChapterMeta>();
  for (const item of CORE_EXPRESSIONS) {
    const existing = map.get(item.chapter);
    if (!existing) {
      map.set(item.chapter, {
        chapter: item.chapter,
        title: item.chapterTitle,
        dayStart: item.day,
        dayEnd: item.day,
        count: 1,
      });
    } else {
      existing.dayEnd = Math.max(existing.dayEnd, item.day);
      existing.count += 1;
    }
  }
  return Array.from(map.values()).sort((a, b) => a.chapter - b.chapter);
})();
