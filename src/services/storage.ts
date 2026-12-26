import type {
  ExpressionItem,
  ProgressMap,
  StreakState,
  StudyProgress,
  UserProfile,
} from '../types/expression';

export interface StorageAdapter {
  loadProgress(): ProgressMap;
  saveProgress(progress: ProgressMap): void;
  loadCustomExpressions(): ExpressionItem[];
  saveCustomExpressions(items: ExpressionItem[]): void;
  loadProfile(): UserProfile;
  saveProfile(profile: UserProfile): void;
  loadStreak(): StreakState;
  saveStreak(streak: StreakState): void;
}

const PROGRESS_KEY = 'drive_eng_100_progress_v1';
const CUSTOM_KEY = 'drive_eng_100_custom_v1';
const PROFILE_KEY = 'drive_eng_100_profile_v1';
const STREAK_KEY = 'drive_eng_100_streak_v1';

export function createEmptyProgress(): StudyProgress {
  return {
    rounds: [false, false, false, false, false],
    starred: false,
    lastStudiedAt: null,
    nextReviewAt: null,
    note: '',
  };
}

export function createDefaultProfile(): UserProfile {
  return {
    nickname: '드라이버',
    theme: 'techWork',
    dailyGoalMinutes: 12,
    preferredPersona: 'Sarah',
    geminiApiKey: '',
  };
}

export function getTodayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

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

  loadProfile(): UserProfile {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      return raw ? { ...createDefaultProfile(), ...(JSON.parse(raw) as Partial<UserProfile>) } : createDefaultProfile();
    } catch {
      return createDefaultProfile();
    }
  }

  saveProfile(profile: UserProfile): void {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore
    }
  }

  loadStreak(): StreakState {
    try {
      const raw = localStorage.getItem(STREAK_KEY);
      if (!raw) return { streakDays: 0, todayMinutes: 0, lastStudyDayKey: '' };
      const parsed = JSON.parse(raw) as StreakState;
      const todayKey = getTodayKey();
      return {
        streakDays: parsed.streakDays ?? 0,
        lastStudyDayKey: parsed.lastStudyDayKey ?? '',
        todayMinutes: parsed.lastStudyDayKey === todayKey ? (parsed.todayMinutes ?? 0) : 0,
      };
    } catch {
      return { streakDays: 0, todayMinutes: 0, lastStudyDayKey: '' };
    }
  }

  saveStreak(streak: StreakState): void {
    try {
      localStorage.setItem(STREAK_KEY, JSON.stringify(streak));
    } catch {
      // ignore
    }
  }
}

export const storage: StorageAdapter = new LocalStorageAdapter();
