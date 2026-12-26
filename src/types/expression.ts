export interface ExampleItem {
  en: string;
  ko: string;
}

export interface DialogueTurn {
  speaker: 'A' | 'B';
  en: string;
  ko: string;
}

export interface DrillItem {
  ko: string;
  en: string;
}

export interface ExpressionItem {
  id: string; // 'day-001' .. 'day-100' or 'custom-...'
  day: number;
  chapter: number;
  chapterTitle: string;
  pattern: string;
  meaning: string;
  nuance: string;
  examples: ExampleItem[];
  dialogue: DialogueTurn[];
  drills: DrillItem[];
  source: 'core' | 'custom';
}

export interface StudyProgress {
  rounds: [boolean, boolean, boolean, boolean, boolean]; // D+0, D+1, D+3, D+7, D+30
  starred: boolean;
  lastStudiedAt: string | null;
  nextReviewAt: string | null;
  note?: string;
}

export type ProgressMap = Record<string, StudyProgress>;

export interface AudioManifest {
  generatedAt: string;
  pauseSeconds: number;
  availableDays: number[];
  files: Record<string, string>;
}

export type PlaylistMode = 'today-auto' | 'hd-only' | 'chapter' | 'starred' | 'due' | 'all';

export type InterestTheme = 'daily' | 'techWork' | 'business' | 'travel';
export type TutorPersona = 'Sarah' | 'Alex' | 'Jamie';

export interface UserProfile {
  nickname: string;
  theme: InterestTheme;
  dailyGoalMinutes: number;
  preferredPersona: TutorPersona;
  geminiApiKey: string;
}

export interface StreakState {
  streakDays: number;
  todayMinutes: number;
  lastStudyDayKey: string;
}

export const INTEREST_THEMES: { id: InterestTheme; label: string; promptHint: string }[] = [
  { id: 'daily', label: '일상 회화', promptHint: '일상생활, 카페, 출퇴근, 가족·친구와의 대화' },
  { id: 'techWork', label: 'IT · 개발 · 업무', promptHint: 'IT 스타트업, 소프트웨어 개발, 데이터 분석, 팀 협업 회의' },
  { id: 'business', label: '비즈니스 미팅', promptHint: '글로벌 비즈니스 미팅, 발표, 일정 조율, 고객 소통' },
  { id: 'travel', label: '해외여행 · 스몰토크', promptHint: '해외여행, 공항, 호텔, 식당 주문, 현지인 대화' },
];

export const TUTOR_PERSONAS: {
  id: TutorPersona;
  role: string;
  emoji: string;
  accent: string;
}[] = [
  { id: 'Sarah', role: '친절한 미국인 스피킹 코치', emoji: '👩‍🏫', accent: '#3b82f6' },
  { id: 'Alex', role: 'IT·비즈니스 실전 매니저', emoji: '👨‍💼', accent: '#10b981' },
  { id: 'Jamie', role: '유쾌한 원어민 단짝 친구', emoji: '🧑‍🎤', accent: '#f59e0b' },
];
