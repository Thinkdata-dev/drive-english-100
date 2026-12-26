import type { StudyProgress } from '../types/expression';
import { createEmptyProgress } from './storage';

/** 에빙하우스 망각곡선 기반 5회독 간격 (일 단위) */
export const ROUND_INTERVAL_DAYS = [0, 1, 3, 7, 30] as const;
export const ROUND_LABELS = ['1회독(D+0)', '2회독(D+1)', '3회독(D+3)', '4회독(D+7)', '5회독(D+30)'] as const;

function addDaysIso(baseDate: Date, days: number): string {
  const d = new Date(baseDate.getTime());
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

/** 다음 복습 예정일 재계산 */
export function computeNextReview(rounds: [boolean, boolean, boolean, boolean, boolean], now = new Date()): string | null {
  const nextIdx = rounds.findIndex((done) => !done);
  if (nextIdx === -1) return null; // 5회독 완주
  if (nextIdx === 0) return null;  // 아직 시작 전
  const gapDays = ROUND_INTERVAL_DAYS[nextIdx] - ROUND_INTERVAL_DAYS[nextIdx - 1];
  return addDaysIso(now, Math.max(1, gapDays));
}

export function toggleRound(prev: StudyProgress | undefined, roundIdx: number): StudyProgress {
  const base = prev ? { ...prev, rounds: [...prev.rounds] as StudyProgress['rounds'] } : createEmptyProgress();
  base.rounds[roundIdx] = !base.rounds[roundIdx];
  const now = new Date();
  base.lastStudiedAt = now.toISOString();
  base.nextReviewAt = computeNextReview(base.rounds, now);
  return base;
}

/** 운전 중 1트랙 완주 시 다음 미완료 회독을 자동 체크 */
export function markNextRoundComplete(prev: StudyProgress | undefined): StudyProgress {
  const base = prev ? { ...prev, rounds: [...prev.rounds] as StudyProgress['rounds'] } : createEmptyProgress();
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
  if (!p) return false;
  if (!p.nextReviewAt) return false;
  return new Date(p.nextReviewAt).getTime() <= now.getTime();
}

export function completedRoundsCount(p: StudyProgress | undefined): number {
  if (!p) return 0;
  return p.rounds.filter(Boolean).length;
}
