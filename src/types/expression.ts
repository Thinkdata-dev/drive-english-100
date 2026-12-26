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
  lastStudiedAt: string | null; // ISO date string
  nextReviewAt: string | null;  // ISO date string
  note?: string;
}

export type ProgressMap = Record<string, StudyProgress>;

export interface AudioManifest {
  generatedAt: string;
  pauseSeconds: number;
  availableDays: number[]; // e.g. [1, 2, 3, 4, 5, 6]
  files: Record<string, string>; // { "1": "/audio/day-001.mp3" }
}

export type PlaylistMode = 'chapter' | 'starred' | 'due' | 'all' | 'hd-only';
