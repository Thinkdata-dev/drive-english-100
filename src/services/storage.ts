import type { ExpressionItem, ProgressMap, StudyProgress } from '../types/expression';

export interface StorageAdapter {
  loadProgress(): ProgressMap;
  saveProgress(progress: ProgressMap): void;
  loadCustomExpressions(): ExpressionItem[];
  saveCustomExpressions(items: ExpressionItem[]): void;
}

const PROGRESS_KEY = 'drive_eng_100_progress_v1';
const CUSTOM_KEY = 'drive_eng_100_custom_v1';

export function createEmptyProgress(): StudyProgress {
  return {
    rounds: [false, false, false, false, false],
    starred: false,
    lastStudiedAt: null,
    nextReviewAt: null,
    note: '',
  };
}

/**
 * MVP 1단계: 브라우저 localStorage 어댑터.
 * MVP 2단계에서는 동일한 StorageAdapter 인터페이스로 SupabaseAdapter를 추가해
 * PC ↔ 아이폰 클라우드 동기화로 즉시 확장할 수 있습니다.
 */
class LocalStorageAdapter implements StorageAdapter {
  loadProgress(): ProgressMap {
    try {
      const raw = localStorage.getItem(PROGRESS_KEY);
      return raw ? (JSON.parse(raw) as ProgressMap) : {};
    } catch {
      return {};
    }
  }

  saveProgress(progress: ProgressMap): void {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // ignore quota errors
    }
  }

  loadCustomExpressions(): ExpressionItem[] {
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      return raw ? (JSON.parse(raw) as ExpressionItem[]) : [];
    } catch {
      return [];
    }
  }

  saveCustomExpressions(items: ExpressionItem[]): void {
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(items));
    } catch {
      // ignore quota errors
    }
  }
}

export const storage: StorageAdapter = new LocalStorageAdapter();
