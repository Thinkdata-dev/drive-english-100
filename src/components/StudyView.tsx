import React, { useMemo, useState } from 'react';
import { Volume2, Star, Plus, Eye, EyeOff, Search } from 'lucide-react';
import type { ExpressionItem, ProgressMap } from '../types/expression';
import { CHAPTERS } from '../data/expressions';
import { speakOneShot } from '../services/audioPlayer';
import { ROUND_LABELS } from '../services/srs';

interface StudyViewProps {
  expressions: ExpressionItem[];
  progress: ProgressMap;
  initialFocusId: string | null;
  onClearFocus: () => void;
  onToggleRound: (id: string, roundIdx: number) => void;
  onToggleStar: (id: string) => void;
  onOpenAddCustom: () => void;
}

export const StudyView: React.FC<StudyViewProps> = ({
  expressions,
  progress,
  initialFocusId,
  onClearFocus,
  onToggleRound,
  onToggleStar,
  onOpenAddCustom,
}) => {
  const [chapter, setChapter] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(initialFocusId);
  const [revealedDrills, setRevealedDrills] = useState<Record<string, boolean>>({});
  const [hidePattern, setHidePattern] = useState(false);

  const activeId = initialFocusId || selectedId;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return expressions.filter((it) => {
      if (chapter === 'custom' && it.source !== 'custom') return false;
      if (chapter !== 'all' && chapter !== 'custom' && String(it.chapter) !== chapter) return false;
      if (onlyStarred && !progress[it.id]?.starred) return false;
      if (!q) return true;
      return (
        `day ${it.day} ${it.pattern} ${it.meaning} ${it.nuance}`
          .toLowerCase()
          .includes(q)
      );
    });
  }, [expressions, chapter, query, onlyStarred, progress]);

  const activeItem =
    expressions.find((x) => x.id === activeId) ?? filtered[0] ?? null;

  const activeProgress = activeItem ? progress[activeItem.id] : undefined;

  return (
    <div className="study-layout">
      <div className="study-toolbar">
        <div className="search-wrap">
          <Search size={16} />
          <input
            type="search"
            placeholder="표현·뜻·Day 검색..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select value={chapter} onChange={(e) => setChapter(e.target.value)}>
          <option value="all">전체 ({expressions.length})</option>
          <option value="custom">✨ 나만의 표현</option>
          {CHAPTERS.map((c) => (
            <option key={c.chapter} value={c.chapter}>
              Ch.{c.chapter} {c.title}
            </option>
          ))}
        </select>
        <button
          className={`chip ${onlyStarred ? 'active' : ''}`}
          onClick={() => setOnlyStarred((v) => !v)}
        >
          ⭐
        </button>
        <button className="chip active" onClick={onOpenAddCustom}>
          <Plus size={15} /> 내 표현
        </button>
      </div>

      {/* 상단 가로 스크롤 Day 선택 바 */}
      <div className="day-strip">
        {filtered.map((it) => {
          const isSelected = activeItem?.id === it.id;
          const p = progress[it.id];
          const done = p?.rounds.some(Boolean);
          return (
            <button
              key={it.id}
              className={`strip-pill ${isSelected ? 'selected' : ''} ${done ? 'done' : ''}`}
              onClick={() => {
                onClearFocus();
                setSelectedId(it.id);
                setRevealedDrills({});
              }}
            >
              {it.source === 'custom' ? 'MY' : `D${it.day}`}
              {p?.starred ? '⭐' : ''}
            </button>
          );
        })}
      </div>

      {!activeItem ? (
        <div className="empty-card">검색 결과가 없습니다.</div>
      ) : (
        <article className="detail-card">
          <div className="detail-top">
            <span className="muted-sm">
              {activeItem.source === 'custom'
                ? '나만의 커스텀 표현'
                : `Ch.${activeItem.chapter} ${activeItem.chapterTitle} · Day ${activeItem.day}`}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                className="icon-pill"
                onClick={() => setHidePattern((v) => !v)}
                title="영어 패턴 가리기 테스트"
              >
                {hidePattern ? <Eye size={16} /> : <EyeOff size={16} />}
              </button>
              <button
                className={`icon-pill ${activeProgress?.starred ? 'starred' : ''}`}
                onClick={() => onToggleStar(activeItem.id)}
              >
                <Star size={16} fill={activeProgress?.starred ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          <div className="detail-hero">
            <div className="detail-meaning">{activeItem.meaning}</div>
            {hidePattern ? (
              <button className="reveal-pill" onClick={() => setHidePattern(false)}>
                탭해서 영어 패턴 확인
              </button>
            ) : (
              <div className="detail-pattern-row">
                <h2>{activeItem.pattern}</h2>
                <button
                  className="speak-btn"
                  onClick={() =>
                    speakOneShot(activeItem.pattern.replace(/~|\.\.\.|p\.p\./g, ''))
                  }
                >
                  <Volume2 size={18} />
                </button>
              </div>
            )}
          </div>

          <div className="nuance-box">
            <strong>💡 뉘앙스:</strong> {activeItem.nuance}
          </div>

          <h3 className="sec-heading">핵심 예문</h3>
          <div className="sentence-list">
            {activeItem.examples.map((ex, idx) => (
              <div key={idx} className="sentence-row">
                <div>
                  <div className="en-txt">{ex.en}</div>
                  <div className="ko-txt">{ex.ko}</div>
                </div>
                <button className="speak-btn" onClick={() => speakOneShot(ex.en)}>
                  <Volume2 size={16} />
                </button>
              </div>
            ))}
          </div>

          {activeItem.dialogue.length > 0 && (
            <>
              <h3 className="sec-heading">실전 미니 대화</h3>
              <div className="sentence-list">
                {activeItem.dialogue.map((t, idx) => (
                  <div key={idx} className="sentence-row">
                    <div>
                      <div className="en-txt">
                        <strong>{t.speaker}:</strong> {t.en}
                      </div>
                      <div className="ko-txt">{t.ko}</div>
                    </div>
                    <button className="speak-btn" onClick={() => speakOneShot(t.en)}>
                      <Volume2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          <h3 className="sec-heading">🎯 한→영 3초 스피킹 드릴</h3>
          <div className="sentence-list">
            {activeItem.drills.map((dr, idx) => {
              const key = `${activeItem.id}-${idx}`;
              const open = Boolean(revealedDrills[key]);
              return (
                <div key={key} className="drill-box">
                  <div className="drill-q-row">
                    <span>
                      <strong>{idx + 1}.</strong> {dr.ko}
                    </span>
                    <button
                      className="chip"
                      onClick={() =>
                        setRevealedDrills((prev) => ({ ...prev, [key]: !open }))
                      }
                    >
                      {open ? '숨기기' : '정답'}
                    </button>
                  </div>
                  {open && (
                    <div className="drill-ans-row">
                      <span>{dr.en}</span>
                      <button className="speak-btn" onClick={() => speakOneShot(dr.en)}>
                        <Volume2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <h3 className="sec-heading">5회독 체크</h3>
          <div className="rounds-wrap">
            {ROUND_LABELS.map((label, idx) => {
              const checked = Boolean(activeProgress?.rounds[idx]);
              return (
                <button
                  key={label}
                  className={`round-pill ${checked ? 'checked' : ''}`}
                  onClick={() => onToggleRound(activeItem.id, idx)}
                >
                  {checked ? '✓ ' : ''}
                  {label}
                </button>
              );
            })}
          </div>
        </article>
      )}
    </div>
  );
};
