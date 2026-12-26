import React, { useState } from 'react';
import { Download, Upload, HardDriveDownload, CheckCircle2 } from 'lucide-react';
import type { AudioManifest, ExpressionItem, ProgressMap } from '../types/expression';
import { completedRoundsCount, isDueForReview } from '../services/srs';

interface ProgressViewProps {
  expressions: ExpressionItem[];
  progress: ProgressMap;
  audioManifest: AudioManifest | null;
  onJumpToStudy: (id: string) => void;
  onImportProgress: (data: ProgressMap) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  expressions,
  progress,
  audioManifest,
  onJumpToStudy,
  onImportProgress,
}) => {
  const [cacheMsg, setCacheMsg] = useState<string | null>(null);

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
    setCacheMsg(`MP3 ${audioManifest.availableDays.length}개 오프라인 캐싱 중...`);
    try {
      const cache = await caches.open('drive-english-100-audio-v1');
      const urls = Object.values(audioManifest.files).map(
        (u) => `${import.meta.env.BASE_URL}${u.replace(/^\/+/, '')}`
      );
      await Promise.all(urls.map((u) => cache.add(u)));
      setCacheMsg(`✅ MP3 ${urls.length}개 오프라인 저장 완료! (터널/지하에서도 재생됨)`);
    } catch {
      setCacheMsg('⚠️ 오프라인 캐싱은 HTTPS(Vercel) 또는 localhost 환경에서 지원됩니다.');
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

      {/* 오프라인 캐시 & 백업 */}
      <div className="utility-card">
        <div className="utility-row">
          <div>
            <strong>오프라인 MP3 캐시 (지하주차장 · 터널 대비)</strong>
            <p className="muted-sm">
              현재 생성된 HD MP3: {audioManifest?.availableDays.length ?? 0}개
            </p>
          </div>
          <button className="chip active" onClick={handleCacheAllAudio}>
            <HardDriveDownload size={15} /> 폰에 저장
          </button>
        </div>

        <div className="utility-row" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          <div>
            <strong>진도 백업 · 복원</strong>
            <p className="muted-sm">MVP 2단계에서 Supabase 클라우드 동기화 연결 예정</p>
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
