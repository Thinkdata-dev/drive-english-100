import type {
  ExpressionItem,
  ProgressMap,
  StreakState,
  StudyProgress,
} from '../types/expression';
import { createEmptyProgress, getTodayKey } from './storage';

/** 에빙하우스 망각곡선 기반 5회독 간격 (일 단위) */
export const ROUND_INTERVAL_DAYS = [0, 1, 3, 7, 30] as const;
export const ROUND_LABELS = ['1회독(D+0)', '2회독(D+1)', '3회독(D+3)', '4회독(D+7)', '5회독(D+30)'] as const;

function addDaysIso(baseDate: Date, days: number): string {
  const d = new Date(baseDate.getTime());
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

export function computeNextReview(
  rounds: [boolean, boolean, boolean, boolean, boolean],
  now = new Date()
): string | null {
  const nextIdx = rounds.findIndex((done) => !done);
  if (nextIdx === -1) return null;
  if (nextIdx === 0) return null;
  const gapDays = ROUND_INTERVAL_DAYS[nextIdx] - ROUND_INTERVAL_DAYS[nextIdx - 1];
  return addDaysIso(now, Math.max(1, gapDays));
}

export function toggleRound(prev: StudyProgress | undefined, roundIdx: number): StudyProgress {
  const base = prev
    ? { ...prev, rounds: [...prev.rounds] as StudyProgress['rounds'] }
    : createEmptyProgress();
  base.rounds[roundIdx] = !base.rounds[roundIdx];
  const now = new Date();
  base.lastStudiedAt = now.toISOString();
  base.nextReviewAt = computeNextReview(base.rounds, now);
  return base;
}

export function markNextRoundComplete(prev: StudyProgress | undefined): StudyProgress {
  const base = prev
    ? { ...prev, rounds: [...prev.rounds] as StudyProgress['rounds'] }
    : createEmptyProgress();
  const nextIdx = base.rounds.findIndex((done) => !done);
  if (nextIdx !== -1) {
    base.rounds[nextIdx] = true;
  }
  const now = new Date();
  base.lastStudiedAt = now.toISOString();
  base.nextReviewAt = computeNextReview(base.rounds, now);
  return base;
}

export function isDueForReview(p: StudyProgress | undefined, now = new Date()): boolean {
  if (!p || !p.nextReviewAt) return false;
  return new Date(p.nextReviewAt).getTime() <= now.getTime();
}

export function completedRoundsCount(p: StudyProgress | undefined): number {
  if (!p) return 0;
  return p.rounds.filter(Boolean).length;
}

/**
 * 🚗 오늘의 출근 자동 코스 (약 8~12분, 최대 7~8개 표현 자동 편성)
 * 1) 오늘 복습 도래 (최대 2) + 2) ⭐ 취약 표현 (최대 2) + 3) 미학습 신규 표현 (최대 3~4)
 */
export function buildTodayAutoCourse(
  allExpressions: ExpressionItem[],
  progress: ProgressMap,
  availableDays: number[]
): ExpressionItem[] {
  const result: ExpressionItem[] = [];
  const seen = new Set<string>();
  const hdSet = new Set(availableDays);

  const pushUnique = (items: ExpressionItem[], maxAdd: number) => {
    let added = 0;
    for (const item of items) {
      if (added >= maxAdd || result.length >= 8) break;
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      result.push(item);
      added += 1;
    }
  };

  const due = allExpressions.filter((it) => isDueForReview(progress[it.id]));
  const starred = allExpressions.filter((it) => progress[it.id]?.starred);
  const unstudied = allExpressions.filter((it) => completedRoundsCount(progress[it.id]) === 0);
  // MP3가 있는 신규 표현을 우선 편성
  const unstudiedSorted = [...unstudied].sort((a, b) => {
    const aHd = a.source === 'core' && hdSet.has(a.day) ? 0 : 1;
    const bHd = b.source === 'core' && hdSet.has(b.day) ? 0 : 1;
    return aHd - bHd || a.day - b.day;
  });

  pushUnique(due, 2);
  pushUnique(starred, 2);
  pushUnique(unstudiedSorted, 4);

  if (result.length < 6) {
    pushUnique(allExpressions, 6 - result.length);
  }
  return result;
}

/** 연속 학습일(Streak) 및 오늘 학습 시간(분) 갱신 */
export function recordStudyMinutes(prev: StreakState, minutesDelta: number, now = new Date()): StreakState {
  const todayKey = getTodayKey(now);
  if (prev.lastStudyDayKey === todayKey) {
    return {
      streakDays: Math.max(1, prev.streakDays),
      todayMinutes: prev.todayMinutes + minutesDelta,
      lastStudyDayKey: todayKey,
    };
  }
  const yesterday = new Date(now.getTime());
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getTodayKey(yesterday);
  const nextStreak = prev.lastStudyDayKey === yesterdayKey ? prev.streakDays + 1 : 1;

  return {
    streakDays: nextStreak,
    todayMinutes: minutesDelta,
    lastStudyDayKey: todayKey,
  };
}
