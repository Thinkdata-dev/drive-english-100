import React, { useEffect, useMemo, useState } from 'react';
import { Car, Video, BookOpen, BarChart3 } from 'lucide-react';
import { CORE_EXPRESSIONS } from './data/expressions';
import type {
  AudioManifest,
  ExpressionItem,
  PlaylistMode,
  ProgressMap,
  StreakState,
  UserProfile,
} from './types/expression';
import { createEmptyProgress, storage } from './services/storage';
import {
  buildTodayAutoCourse,
  completedRoundsCount,
  isDueForReview,
  markNextRoundComplete,
  recordStudyMinutes,
  toggleRound,
} from './services/srs';
import { DrivePlayer } from './components/DrivePlayer';
import { VideoTutorView } from './components/VideoTutorView';
import { StudyView } from './components/StudyView';
import { ProgressView } from './components/ProgressView';
import { AddCustomModal } from './components/AddCustomModal';

type Tab = 'drive' | 'tutor' | 'study' | 'progress';

export const App: React.FC = () => {
  const [tab, setTab] = useState<Tab>('drive');
  const [progress, setProgress] = useState<ProgressMap>(() => storage.loadProgress());
  const [customItems, setCustomItems] = useState<ExpressionItem[]>(() =>
    storage.loadCustomExpressions()
  );
  const [profile, setProfile] = useState<UserProfile>(() => storage.loadProfile());
  const [streak, setStreak] = useState<StreakState>(() => storage.loadStreak());
  const [audioManifest, setAudioManifest] = useState<AudioManifest | null>(null);
  const [playlistMode, setPlaylistMode] = useState<PlaylistMode>('today-auto');
  const [selectedChapter, setSelectedChapter] = useState<number>(1);
  const [studyFocusId, setStudyFocusId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const allExpressions = useMemo(
    () => [...CORE_EXPRESSIONS, ...customItems],
    [customItems]
  );

  const totalCompleted = useMemo(
    () => allExpressions.filter((it) => completedRoundsCount(progress[it.id]) >= 1).length,
    [allExpressions, progress]
  );

  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}audio/manifest.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: AudioManifest | null) => {
        if (data) setAudioManifest(data);
      })
      .catch(() => {});
  }, []);

  const addStudyMinutes = (minutes: number) => {
    setStreak((prev) => {
      const next = recordStudyMinutes(prev, minutes);
      storage.saveStreak(next);
      return next;
    });
  };

  const updateProgress = (updater: (prev: ProgressMap) => ProgressMap) => {
    setProgress((prev) => {
      const next = updater(prev);
      storage.saveProgress(next);
      return next;
    });
  };

  const handleToggleRound = (id: string, roundIdx: number) => {
    updateProgress((prev) => ({
      ...prev,
      [id]: toggleRound(prev[id], roundIdx),
    }));
    addStudyMinutes(1);
  };

  const handleAutoCompleteRound = (id: string) => {
    updateProgress((prev) => ({
      ...prev,
      [id]: markNextRoundComplete(prev[id]),
    }));
    addStudyMinutes(2);
  };

  const handleToggleStar = (id: string) => {
    updateProgress((prev) => {
      const base = prev[id] ?? createEmptyProgress();
      return {
        ...prev,
        [id]: { ...base, starred: !base.starred },
      };
    });
  };

  const handleSaveProfile = (next: UserProfile) => {
    setProfile(next);
    storage.saveProfile(next);
  };

  const handleAddCustom = (item: ExpressionItem) => {
    setCustomItems((prev) => {
      const next = [item, ...prev];
      storage.saveCustomExpressions(next);
      return next;
    });
    setStudyFocusId(item.id);
    setTab('study');
  };

  const playlist = useMemo(() => {
    if (playlistMode === 'today-auto') {
      return buildTodayAutoCourse(
        allExpressions,
        progress,
        audioManifest?.availableDays ?? []
      );
    }
    if (playlistMode === 'hd-only') {
      const set = new Set(audioManifest?.availableDays ?? []);
      return allExpressions.filter((it) => it.source === 'core' && set.has(it.day));
    }
    if (playlistMode === 'chapter') {
      return allExpressions.filter(
        (it) => it.source === 'core' && it.chapter === selectedChapter
      );
    }
    if (playlistMode === 'starred') {
      return allExpressions.filter((it) => progress[it.id]?.starred);
    }
    if (playlistMode === 'due') {
      return allExpressions.filter((it) => isDueForReview(progress[it.id]));
    }
    return allExpressions;
  }, [allExpressions, audioManifest, playlistMode, selectedChapter, progress]);

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-title">
          <span className="brand-dot" />
          <h1>Drive English 100</h1>
        </div>
        <span className="hd-pill">
          🎧 MP3 {audioManifest?.availableDays.length ?? 0}/100
        </span>
      </header>

      <main className="main-content">
        {tab === 'drive' && (
          <DrivePlayer
            playlist={playlist}
            playlistMode={playlistMode}
            selectedChapter={selectedChapter}
            onChangeMode={setPlaylistMode}
            onChangeChapter={setSelectedChapter}
            progress={progress}
            profile={profile}
            streak={streak}
            totalCompleted={totalCompleted}
            totalCount={allExpressions.length}
            audioManifest={audioManifest}
            onToggleStar={handleToggleStar}
            onAutoCompleteRound={handleAutoCompleteRound}
            onOpenStudy={(id) => {
              setStudyFocusId(id);
              setTab('study');
            }}
          />
        )}

        {tab === 'tutor' && (
          <VideoTutorView
            expressions={allExpressions}
            profile={profile}
            onRecordMinutes={addStudyMinutes}
          />
        )}

        {tab === 'study' && (
          <StudyView
            expressions={allExpressions}
            progress={progress}
            initialFocusId={studyFocusId}
            onClearFocus={() => setStudyFocusId(null)}
            onToggleRound={handleToggleRound}
            onToggleStar={handleToggleStar}
            onOpenAddCustom={() => setShowAddModal(true)}
          />
        )}

        {tab === 'progress' && (
          <ProgressView
            expressions={allExpressions}
            progress={progress}
            profile={profile}
            audioManifest={audioManifest}
            onSaveProfile={handleSaveProfile}
            onJumpToStudy={(id) => {
              setStudyFocusId(id);
              setTab('study');
            }}
            onImportProgress={(data) => {
              setProgress(data);
              storage.saveProgress(data);
            }}
          />
        )}
      </main>

      <nav className="bottom-nav four-tabs" aria-label="메인 탭">
        <button className={tab === 'drive' ? 'active' : ''} onClick={() => setTab('drive')}>
          <Car size={21} />
          <span>운전 홈</span>
        </button>
        <button className={tab === 'tutor' ? 'active' : ''} onClick={() => setTab('tutor')}>
          <Video size={21} />
          <span>강사 대화</span>
        </button>
        <button className={tab === 'study' ? 'active' : ''} onClick={() => setTab('study')}>
          <BookOpen size={21} />
          <span>표현장</span>
        </button>
        <button className={tab === 'progress' ? 'active' : ''} onClick={() => setTab('progress')}>
          <BarChart3 size={21} />
          <span>진도·설정</span>
        </button>
      </nav>

      {showAddModal && (
        <AddCustomModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddCustom}
        />
      )}
    </div>
  );
};
