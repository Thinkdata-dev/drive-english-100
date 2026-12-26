import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Repeat1,
  Star,
  Volume2,
  Copy,
  Check,
  Car,
} from 'lucide-react';
import type {
  AudioManifest,
  ExpressionItem,
  PlaylistMode,
  ProgressMap,
} from '../types/expression';
import { CHAPTERS } from '../data/expressions';
import {
  bindMediaSessionHandlers,
  cancelSpeech,
  speakOneShot,
  syncMediaSessionMetadata,
  updateMediaPosition,
} from '../services/audioPlayer';
import { buildDrivingPrompt } from '../services/aiTutor';
import { completedRoundsCount } from '../services/srs';

interface DrivePlayerProps {
  playlist: ExpressionItem[];
  playlistMode: PlaylistMode;
  selectedChapter: number;
  onChangeMode: (mode: PlaylistMode) => void;
  onChangeChapter: (ch: number) => void;
  progress: ProgressMap;
  audioManifest: AudioManifest | null;
  onToggleStar: (id: string) => void;
  onAutoCompleteRound: (id: string) => void;
  onOpenStudy: (id: string) => void;
}

function resolveAssetUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, '')}`;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const DrivePlayer: React.FC<DrivePlayerProps> = ({
  playlist,
  playlistMode,
  selectedChapter,
  onChangeMode,
  onChangeChapter,
  progress,
  audioManifest,
  onToggleStar,
  onAutoCompleteRound,
  onOpenStudy,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [repeatOne, setRepeatOne] = useState(false);
  const [autoCheckRound, setAutoCheckRound] = useState(true);
  const [ttsStatus, setTtsStatus] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const ttsAbortRef = useRef<{ aborted: boolean }>({ aborted: false });
  const safeIdx = playlist.length > 0 ? Math.min(currentIdx, playlist.length - 1) : 0;
  const currentItem = playlist[safeIdx] ?? null;

  const mp3Url =
    currentItem && currentItem.source === 'core' && audioManifest?.files[String(currentItem.day)]
      ? resolveAssetUrl(audioManifest.files[String(currentItem.day)])
      : null;

  // 플레이리스트 바뀌면 인덱스 리셋
  useEffect(() => {
    setCurrentIdx(0);
    setCurrentTime(0);
    setDuration(0);
  }, [playlistMode, selectedChapter]);

  const stopAll = useCallback(() => {
    ttsAbortRef.current.aborted = true;
    cancelSpeech();
    setTtsStatus(null);
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsPlaying(false);
  }, []);

  // MP3 미생성 트랙용 브라우저 TTS 드릴 폴백
  const playTtsFallback = useCallback(
    async (item: ExpressionItem, onFinished: () => void) => {
      ttsAbortRef.current = { aborted: false };
      const token = ttsAbortRef.current;
      setIsPlaying(true);
      syncMediaSessionMetadata(item, 'playing');

      const wait = (ms: number) =>
        new Promise<void>((resolve) => {
          const t = setTimeout(resolve, ms);
          const check = setInterval(() => {
            if (token.aborted) {
              clearTimeout(t);
              clearInterval(check);
              resolve();
            }
          }, 120);
        });

      setTtsStatus(`안내: Day ${item.day} ${item.meaning}`);
      await speakOneShot(`데이 ${item.day}. ${item.meaning}`, 'ko-KR', 1.0);
      if (token.aborted) return;

      await speakOneShot(item.pattern.replace(/~|\.\.\.|p\.p\./g, ''), 'en-US', playbackRate * 0.95);
      if (token.aborted) return;

      for (let i = 0; i < item.drills.length; i++) {
        if (token.aborted) return;
        const dr = item.drills[i];
        setTtsStatus(`드릴 ${i + 1}/3: "${dr.ko}" (4초 생각)`);
        await speakOneShot(dr.ko, 'ko-KR', 1.0);
        if (token.aborted) return;
        await wait(4000);
        if (token.aborted) return;

        setTtsStatus(`정답: ${dr.en}`);
        await speakOneShot(dr.en, 'en-US', playbackRate * 0.95);
        if (token.aborted) return;
        await wait(1600);
        if (token.aborted) return;
        await speakOneShot(dr.en, 'en-US', playbackRate);
        if (token.aborted) return;
        await wait(1600);
      }

      if (!token.aborted) {
        setTtsStatus(null);
        onFinished();
      }
    },
    [playbackRate]
  );

  const playTrackAt = useCallback(
    (idx: number) => {
      if (playlist.length === 0) return;
      const targetIdx = ((idx % playlist.length) + playlist.length) % playlist.length;
      const item = playlist[targetIdx];
      setCurrentIdx(targetIdx);

      ttsAbortRef.current.aborted = true;
      cancelSpeech();
      setTtsStatus(null);

      const url =
        item.source === 'core' && audioManifest?.files[String(item.day)]
          ? resolveAssetUrl(audioManifest.files[String(item.day)])
          : null;

      if (url && audioRef.current) {
        const audio = audioRef.current;
        if (audio.getAttribute('data-src') !== url) {
          audio.src = url;
          audio.setAttribute('data-src', url);
        }
        audio.playbackRate = playbackRate;
        audio
          .play()
          .then(() => {
            setIsPlaying(true);
            syncMediaSessionMetadata(item, 'playing');
          })
          .catch(() => {
            setIsPlaying(false);
          });
      } else {
        if (audioRef.current) audioRef.current.pause();
        void playTtsFallback(item, () => {
          if (autoCheckRound) onAutoCompleteRound(item.id);
          if (repeatOne) {
            playTrackAt(targetIdx);
          } else if (targetIdx + 1 < playlist.length) {
            playTrackAt(targetIdx + 1);
          } else {
            setIsPlaying(false);
          }
        });
      }
    },
    [playlist, audioManifest, playbackRate, playTtsFallback, autoCheckRound, onAutoCompleteRound, repeatOne]
  );

  const handleTogglePlay = useCallback(() => {
    if (!currentItem) return;
    if (isPlaying) {
      stopAll();
      syncMediaSessionMetadata(currentItem, 'paused');
      return;
    }
    if (mp3Url && audioRef.current && audioRef.current.getAttribute('data-src') === mp3Url) {
      audioRef.current.playbackRate = playbackRate;
      audioRef.current
        .play()
        .then(() => {
          setIsPlaying(true);
          syncMediaSessionMetadata(currentItem, 'playing');
        })
        .catch(() => setIsPlaying(false));
    } else {
      playTrackAt(safeIdx);
    }
  }, [currentItem, isPlaying, mp3Url, playbackRate, playTrackAt, safeIdx, stopAll]);

  const handlePrev = useCallback(() => {
    if (audioRef.current && mp3Url && audioRef.current.currentTime > 4) {
      audioRef.current.currentTime = 0;
      return;
    }
    playTrackAt(safeIdx - 1);
  }, [mp3Url, playTrackAt, safeIdx]);

  const handleNext = useCallback(() => {
    playTrackAt(safeIdx + 1);
  }, [playTrackAt, safeIdx]);

  const handleSeek = useCallback((deltaSec: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + deltaSec));
    setCurrentTime(audio.currentTime);
    updateMediaPosition(audio);
  }, []);

  // CarPlay / 잠금화면 핸들 리모컨 바인딩
  useEffect(() => {
    bindMediaSessionHandlers({
      onPlay: () => {
        if (!isPlaying) handleTogglePlay();
      },
      onPause: () => {
        if (isPlaying) handleTogglePlay();
      },
      onPrev: handlePrev,
      onNext: handleNext,
      onSeekBackward: () => handleSeek(-10),
      onSeekForward: () => handleSeek(10),
    });
  }, [handleTogglePlay, handlePrev, handleNext, handleSeek, isPlaying]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    return () => {
      ttsAbortRef.current.aborted = true;
      cancelSpeech();
    };
  }, []);

  const handleAudioEnded = () => {
    if (currentItem && autoCheckRound) {
      onAutoCompleteRound(currentItem.id);
    }
    if (repeatOne) {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play();
      }
      return;
    }
    if (safeIdx + 1 < playlist.length) {
      playTrackAt(safeIdx + 1);
    } else {
      setIsPlaying(false);
      if (currentItem) syncMediaSessionMetadata(currentItem, 'paused');
    }
  };

  const handleCopyPrompt = async () => {
    const targetItems = playlist.slice(0, 10);
    const prompt = buildDrivingPrompt(targetItems, 'drill');
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const itemProgress = currentItem ? progress[currentItem.id] : undefined;
  const doneRounds = completedRoundsCount(itemProgress);

  return (
    <div className="drive-layout">
      <audio
        ref={audioRef}
        preload="auto"
        playsInline
        onTimeUpdate={() => {
          const a = audioRef.current;
          if (!a) return;
          setCurrentTime(a.currentTime);
          updateMediaPosition(a);
        }}
        onLoadedMetadata={() => {
          if (audioRef.current) setDuration(audioRef.current.duration);
        }}
        onEnded={handleAudioEnded}
      />

      {/* 플레이리스트 모드 선택 */}
      <div className="mode-chips" role="group" aria-label="플레이리스트 선택">
        <button
          className={`chip ${playlistMode === 'hd-only' ? 'active' : ''}`}
          onClick={() => {
            stopAll();
            onChangeMode('hd-only');
          }}
        >
          🎧 HD MP3 ({audioManifest?.availableDays.length ?? 0})
        </button>
        <button
          className={`chip ${playlistMode === 'chapter' ? 'active' : ''}`}
          onClick={() => {
            stopAll();
            onChangeMode('chapter');
          }}
        >
          📚 챕터별
        </button>
        <button
          className={`chip ${playlistMode === 'starred' ? 'active' : ''}`}
          onClick={() => {
            stopAll();
            onChangeMode('starred');
          }}
        >
          ⭐ 취약 표현
        </button>
        <button
          className={`chip ${playlistMode === 'due' ? 'active' : ''}`}
          onClick={() => {
            stopAll();
            onChangeMode('due');
          }}
        >
          🔄 오늘 복습
        </button>
        <button
          className={`chip ${playlistMode === 'all' ? 'active' : ''}`}
          onClick={() => {
            stopAll();
            onChangeMode('all');
          }}
        >
          전체 100
        </button>
      </div>

      {playlistMode === 'chapter' && (
        <select
          className="chapter-select"
          value={selectedChapter}
          onChange={(e) => {
            stopAll();
            onChangeChapter(Number(e.target.value));
          }}
          aria-label="챕터 선택"
        >
          {CHAPTERS.map((c) => (
            <option key={c.chapter} value={c.chapter}>
              Ch.{c.chapter} {c.title} (Day {c.dayStart}~{c.dayEnd})
            </option>
          ))}
        </select>
      )}

      {/* 메인 Now Playing 카드 */}
      {!currentItem ? (
        <div className="empty-card">
          <Car size={36} />
          <p>선택한 조건에 해당하는 표현이 아직 없습니다.</p>
          <p className="muted-sm">
            학습 탭에서 ⭐ 복습 표시를 누르거나 다른 플레이리스트를 선택해 주세요.
          </p>
        </div>
      ) : (
        <div className="player-card">
          <div className="player-meta-row">
            <span className={`audio-badge ${mp3Url ? 'hd' : 'tts'}`}>
              {mp3Url ? '🎧 HD 원어민 MP3' : '🔊 TTS 프리뷰'}
            </span>
            <span className="track-index">
              {safeIdx + 1} / {playlist.length}
            </span>
            <button
              className={`icon-pill ${itemProgress?.starred ? 'starred' : ''}`}
              onClick={() => onToggleStar(currentItem.id)}
              aria-label="복습 별표 토글"
            >
              <Star size={16} fill={itemProgress?.starred ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="now-playing-body" onClick={() => onOpenStudy(currentItem.id)}>
            <div className="day-tag">
              {currentItem.source === 'custom'
                ? 'MY EXPRESSION'
                : `DAY ${currentItem.day} · CH.${currentItem.chapter}`}
            </div>
            <h2 className="hero-pattern">{currentItem.pattern}</h2>
            <p className="hero-meaning">{currentItem.meaning}</p>
            <div className="round-dots" title="5회독 진행">
              {[0, 1, 2, 3, 4].map((r) => (
                <span key={r} className={`dot ${r < doneRounds ? 'filled' : ''}`} />
              ))}
              <span className="dot-label">{doneRounds}/5회독</span>
            </div>
          </div>

          {ttsStatus && <div className="tts-banner">{ttsStatus}</div>}

          {/* 시크바 (MP3 모드일 때) */}
          <div className="seek-area">
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={currentTime}
              disabled={!mp3Url}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (audioRef.current) audioRef.current.currentTime = v;
                setCurrentTime(v);
              }}
              aria-label="재생 위치"
            />
            <div className="time-row">
              <span>{mp3Url ? formatTime(currentTime) : '--:--'}</span>
              <span>{mp3Url ? formatTime(duration) : 'TTS 모드'}</span>
            </div>
          </div>

          {/* 운전용 대형 원터치 컨트롤 */}
          <div className="transport-row">
            <button className="ctrl-btn" onClick={() => handleSeek(-10)} aria-label="10초 뒤로" disabled={!mp3Url}>
              <RotateCcw size={22} />
              <span>10s</span>
            </button>
            <button className="ctrl-btn" onClick={handlePrev} aria-label="이전 표현">
              <SkipBack size={26} />
            </button>
            <button
              className="play-big-btn"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? '일시정지' : '재생'}
            >
              {isPlaying ? <Pause size={34} /> : <Play size={34} style={{ marginLeft: 3 }} />}
            </button>
            <button className="ctrl-btn" onClick={handleNext} aria-label="다음 표현">
              <SkipForward size={26} />
            </button>
            <button className="ctrl-btn" onClick={() => handleSeek(10)} aria-label="10초 앞으로" disabled={!mp3Url}>
              <RotateCw size={22} />
              <span>10s</span>
            </button>
          </div>

          {/* 보조 컨트롤 */}
          <div className="sub-controls">
            <button
              className="sub-btn"
              onClick={() =>
                setPlaybackRate((r) => (r === 1.0 ? 1.15 : r === 1.15 ? 0.85 : 1.0))
              }
            >
              <Volume2 size={15} /> {playbackRate.toFixed(2).replace(/\.00$/, '')}x
            </button>
            <button
              className={`sub-btn ${repeatOne ? 'active' : ''}`}
              onClick={() => setRepeatOne((v) => !v)}
            >
              <Repeat1 size={15} /> 1트랙 반복
            </button>
            <label className="auto-check-label">
              <input
                type="checkbox"
                checked={autoCheckRound}
                onChange={(e) => setAutoCheckRound(e.target.checked)}
              />
              완주 시 회독 체크
            </label>
          </div>
        </div>
      )}

      {/* 2단계 연동 브릿지: 오늘의 리스트 AI 운전 과외 프롬프트 복사 */}
      <div className="bridge-card">
        <div>
          <strong>🤖 AI 음성 과외 바로 연결 (2단계 프리뷰)</strong>
          <p className="muted-sm">
            현재 플레이리스트로 ChatGPT·Gemini Live 운전 과외 프롬프트를 복사합니다.
          </p>
        </div>
        <button className="copy-prompt-btn" onClick={handleCopyPrompt} disabled={playlist.length === 0}>
          {copiedPrompt ? <Check size={16} /> : <Copy size={16} />}
          {copiedPrompt ? '복사됨!' : '프롬프트 복사'}
        </button>
      </div>

      {/* 현재 큐 미리보기 */}
      <div className="queue-section">
        <div className="queue-header">
          <span>재생 목록 ({playlist.length}개)</span>
          <span className="muted-sm">CarPlay · 핸들 버튼 자동 연동</span>
        </div>
        <div className="queue-list">
          {playlist.map((item, idx) => {
            const hasMp3 = Boolean(
              item.source === 'core' && audioManifest?.files[String(item.day)]
            );
            const active = idx === safeIdx;
            return (
              <button
                key={item.id}
                className={`queue-row ${active ? 'active' : ''}`}
                onClick={() => playTrackAt(idx)}
              >
                <span className="q-day">
                  {item.source === 'custom' ? 'MY' : `D${item.day}`}
                </span>
                <span className="q-main">
                  <strong>{item.pattern}</strong>
                  <small>{item.meaning}</small>
                </span>
                <span className={`q-tag ${hasMp3 ? 'hd' : ''}`}>
                  {hasMp3 ? 'MP3' : 'TTS'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
