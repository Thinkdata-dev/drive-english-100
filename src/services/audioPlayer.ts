import type { ExpressionItem } from '../types/expression';

/**
 * CarPlay / iOS 잠금화면 "지금 재생 중(Now Playing)" 화면에 띄울
 * Day 번호 앨범 커버 PNG를 Canvas로 동적 생성합니다.
 */
const artworkCache = new Map<string, string>();

export function buildNowPlayingArtwork(item: ExpressionItem): string {
  const key = `${item.id}-${item.day}`;
  const cached = artworkCache.get(key);
  if (cached) return cached;

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const fallbackIcon = `${import.meta.env.BASE_URL}icons/icon-192.png`;
    if (!ctx) return fallbackIcon;

    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#1d4ed8');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // 상단 챕터 배지
    ctx.fillStyle = 'rgba(147, 197, 253, 0.22)';
    ctx.beginPath();
    ctx.roundRect(146, 72, 220, 52, 26);
    ctx.fill();

    ctx.fillStyle = '#bfdbfe';
    ctx.font = '700 26px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      item.source === 'custom' ? 'MY EXPRESSION' : `CHAPTER ${item.chapter}`,
      256,
      107
    );

    // 중앙 Day 숫자
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 132px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(item.source === 'custom' ? 'MY' : `DAY ${item.day}`, 256, 286);

    // 하단 패턴 미리보기
    ctx.fillStyle = '#93c5fd';
    ctx.font = '700 32px -apple-system, BlinkMacSystemFont, sans-serif';
    const shortPattern =
      item.pattern.length > 24 ? item.pattern.slice(0, 23) + '…' : item.pattern;
    ctx.fillText(shortPattern, 256, 374);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 26px -apple-system, BlinkMacSystemFont, sans-serif';
    const shortMeaning =
      item.meaning.length > 18 ? item.meaning.slice(0, 17) + '…' : item.meaning;
    ctx.fillText(shortMeaning, 256, 428);

    const url = canvas.toDataURL('image/png');
    artworkCache.set(key, url);
    return url;
  } catch {
    return `${import.meta.env.BASE_URL}icons/icon-192.png`;
  }
}

export interface MediaSessionHandlers {
  onPlay: () => void;
  onPause: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeekBackward: () => void;
  onSeekForward: () => void;
}

export function syncMediaSessionMetadata(
  item: ExpressionItem,
  playbackState: 'playing' | 'paused' | 'none'
): void {
  if (!('mediaSession' in navigator)) return;

  const artworkSrc = buildNowPlayingArtwork(item);
  navigator.mediaSession.metadata = new MediaMetadata({
    title: item.source === 'custom' ? `[내 표현] ${item.pattern}` : `Day ${item.day}. ${item.pattern}`,
    artist: `${item.meaning} · Ch.${item.chapter}`,
    album: 'Drive English 100',
    artwork: [
      { src: artworkSrc, sizes: '512x512', type: 'image/png' },
    ],
  });
  navigator.mediaSession.playbackState = playbackState;
}

export function bindMediaSessionHandlers(handlers: MediaSessionHandlers): void {
  if (!('mediaSession' in navigator)) return;
  const safeSet = (
    action: MediaSessionAction,
    fn: MediaSessionActionHandler | null
  ) => {
    try {
      navigator.mediaSession.setActionHandler(action, fn);
    } catch {
      // 일부 브라우저 미지원 액션 무시
    }
  };

  safeSet('play', handlers.onPlay);
  safeSet('pause', handlers.onPause);
  safeSet('previoustrack', handlers.onPrev);
  safeSet('nexttrack', handlers.onNext);
  safeSet('seekbackward', handlers.onSeekBackward);
  safeSet('seekforward', handlers.onSeekForward);
}

export function updateMediaPosition(audio: HTMLAudioElement): void {
  if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
  if (!Number.isFinite(audio.duration) || audio.duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: audio.duration,
      playbackRate: audio.playbackRate || 1,
      position: Math.min(audio.currentTime, audio.duration),
    });
  } catch {
    // ignore invalid position state
  }
}

/**
 * MP3가 아직 생성되지 않은 Day 또는 개별 문장 클릭 듣기용 Web Speech TTS 폴백
 */
export function speakOneShot(text: string, lang = 'en-US', rate = 0.95): Promise<void> {
  return new Promise((resolve) => {
    if (!('speechSynthesis' in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = rate;
    const voices = window.speechSynthesis.getVoices();
    const prefix = lang.slice(0, 2).toLowerCase();
    const candidates = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    const preferred = candidates.find((v) =>
      /samantha|alex|daniel|yuna|sora|google|natural|neural/i.test(v.name)
    );
    if (preferred || candidates[0]) {
      utterance.voice = preferred || candidates[0];
    }
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

export function cancelSpeech(): void {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}
