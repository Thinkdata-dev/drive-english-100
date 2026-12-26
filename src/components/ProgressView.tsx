import React, { useState } from 'react';
import { Download, Upload, HardDriveDownload, CheckCircle2, User } from 'lucide-react';
import {
  INTEREST_THEMES,
  TUTOR_PERSONAS,
  type AudioManifest,
  type ExpressionItem,
  type InterestTheme,
  type ProgressMap,
  type TutorPersona,
  type UserProfile,
} from '../types/expression';
import { completedRoundsCount, isDueForReview } from '../services/srs';

interface ProgressViewProps {
  expressions: ExpressionItem[];
  progress: ProgressMap;
  profile: UserProfile;
  audioManifest: AudioManifest | null;
  onSaveProfile: (profile: UserProfile) => void;
  onJumpToStudy: (id: string) => void;
  onImportProgress: (data: ProgressMap) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  expressions,
  progress,
  profile,
  audioManifest,
  onSaveProfile,
  onJumpToStudy,
  onImportProgress,
}) => {
  const [cacheMsg, setCacheMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState<UserProfile>(profile);
  const [savedProfile, setSavedProfile] = useState(false);

  const stats = expressions.reduce(
    (acc, it) => {
      const p = progress[it.id];
      const c = completedRoundsCount(p);
      if (c >= 1) acc.done += 1;
      if (c >= 3) acc.mastered += 1;
      if (p?.starred) acc.starred += 1;
      if (isDueForReview(p)) acc.due += 1;
      return acc;
    },
    { done: 0, mastered: 0, starred: 0, due: 0 }
  );

  const handleCacheAllAudio = async () => {
    if (!audioManifest || audioManifest.availableDays.length === 0) {
      setCacheMsg('아직 생성된 MP3 파일이 없습니다.');
      return;
    }
    const urls = Object.values(audioManifest.files).map(
      (u) => `${import.meta.env.BASE_URL}${u.replace(/^\/+/, '')}`
    );
    setCacheMsg(`MP3 ${urls.length}개 오프라인 저장 중... (잠시만 기다려 주세요)`);
    try {
      const cache = await caches.open('drive-english-100-audio-v2');
      let done = 0;
      const batchSize = 6;
      for (let i = 0; i < urls.length; i += batchSize) {
        const slice = urls.slice(i, i + batchSize);
        await Promise.all(slice.map((u) => cache.add(u)));
        done += slice.length;
        setCacheMsg(`MP3 오프라인 저장 중... (${done}/${urls.length})`);
      }
      setCacheMsg(`✅ MP3 ${urls.length}개 오프라인 저장 완료! (터널·지하에서도 끊김 없이 재생)`);
    } catch {
      setCacheMsg('⚠️ 오프라인 캐싱은 HTTPS(GitHub Pages/Vercel) 환경에서 지원됩니다.');
    }
  };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'drive-english-100-backup.json';
    a.click();
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as ProgressMap;
      onImportProgress(parsed);
      setCacheMsg('✅ 진도 백업을 복원했습니다.');
    } catch {
      setCacheMsg('⚠️ 올바른 백업 JSON 파일이 아닙니다.');
    }
  };

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    setSavedProfile(true);
    setTimeout(() => setSavedProfile(false), 1800);
  };

  return (
    <div className="progress-layout">
      <div className="stats-grid">
        <div className="stat-box">
          <strong>{stats.done}</strong>
          <span>1회독 이상 (/ {expressions.length})</span>
        </div>
        <div className="stat-box">
          <strong>{stats.mastered}</strong>
          <span>3회독 정착</span>
        </div>
        <div className="stat-box">
          <strong>{stats.starred}</strong>
          <span>⭐ 취약 표현</span>
        </div>
        <div className="stat-box">
          <strong>{stats.due}</strong>
          <span>🔄 오늘 복습</span>
        </div>
      </div>

      {/* 👤 개인화 프로필 & AI 강사 설정 */}
      <form className="utility-card profile-form" onSubmit={handleProfileSubmit}>
        <div className="profile-head">
          <User size={16} />
          <strong>내 맞춤 프로필 & 강사 설정</strong>
        </div>

        <div className="profile-grid">
          <label>
            닉네임
            <input
              value={draft.nickname}
              onChange={(e) => setDraft({ ...draft, nickname: e.target.value })}
              placeholder="닉네임"
            />
          </label>
          <label>
            일일 목표 (분)
            <input
              type="number"
              min={5}
              max={60}
              step={1}
              value={draft.dailyGoalMinutes}
              onChange={(e) => setDraft({ ...draft, dailyGoalMinutes: Number(e.target.value) || 12 })}
            />
          </label>
        </div>

        <div className="profile-grid">
          <label>
            관심 테마
            <select
              value={draft.theme}
              onChange={(e) => setDraft({ ...draft, theme: e.target.value as InterestTheme })}
            >
              {INTEREST_THEMES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            기본 강사님
            <select
              value={draft.preferredPersona}
              onChange={(e) => setDraft({ ...draft, preferredPersona: e.target.value as TutorPersona })}
            >
              {TUTOR_PERSONAS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.emoji} {p.id}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label>
          Gemini API Key (선택 · 입력 시 강사 대화 실시간 AI 교정, 폰에만 로컬 저장)
          <input
            type="password"
            value={draft.geminiApiKey}
            onChange={(e) => setDraft({ ...draft, geminiApiKey: e.target.value })}
            placeholder="비워두면 오프라인 내장 코치로 동작"
          />
        </label>

        <button type="submit" className="submit-btn" style={{ marginTop: 4 }}>
          {savedProfile ? '✅ 맞춤 설정 저장됨!' : '맞춤 설정 저장'}
        </button>
      </form>

      {/* 오프라인 캐시 & 백업 */}
      <div className="utility-card">
        <div className="utility-row">
          <div>
            <strong>오프라인 MP3 저장 (지하주차장 · 터널 대비)</strong>
            <p className="muted-sm">
              사용 가능한 HD MP3: {audioManifest?.availableDays.length ?? 0}개
            </p>
          </div>
          <button className="chip active" onClick={handleCacheAllAudio}>
            <HardDriveDownload size={15} /> 폰에 저장
          </button>
        </div>

        <div className="utility-row" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          <div>
            <strong>진도 백업 · 복원</strong>
            <p className="muted-sm">JSON 파일로 학습 기록 안전 보관</p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="chip" onClick={handleExport}>
              <Download size={14} /> 백업
            </button>
            <label className="chip" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> 복원
              <input type="file" accept="application/json" hidden onChange={handleImport} />
            </label>
          </div>
        </div>
        {cacheMsg && (
          <div className="status-msg">
            <CheckCircle2 size={14} /> {cacheMsg}
          </div>
        )}
      </div>

      {/* 100일 그리드 */}
      <div className="day-grid">
        {expressions.map((it) => {
          const p = progress[it.id];
          const c = completedRoundsCount(p);
          const hasMp3 = Boolean(it.source === 'core' && audioManifest?.files[String(it.day)]);
          return (
            <button
              key={it.id}
              className={`grid-cell ${c >= 1 ? 'done' : ''} ${p?.starred ? 'starred' : ''}`}
              onClick={() => onJumpToStudy(it.id)}
            >
              <div className="cell-top">
                <strong>{it.source === 'custom' ? 'MY' : `D${it.day}`}</strong>
                <span>{hasMp3 ? '🎧' : ''}{p?.starred ? '⭐' : ''}</span>
              </div>
              <div className="cell-pat">{it.pattern}</div>
              <div className="cell-sub">{c}/5회독</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
