import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { ExpressionItem } from '../types/expression';

interface AddCustomModalProps {
  onClose: () => void;
  onAdd: (item: ExpressionItem) => void;
}

export const AddCustomModal: React.FC<AddCustomModalProps> = ({ onClose, onAdd }) => {
  const [pattern, setPattern] = useState('');
  const [meaning, setMeaning] = useState('');
  const [nuance, setNuance] = useState('');
  const [exEn, setExEn] = useState('');
  const [exKo, setExKo] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pattern.trim() || !meaning.trim()) return;
    const item: ExpressionItem = {
      id: `custom-${Date.now()}`,
      day: 0,
      chapter: 99,
      chapterTitle: '나만의 표현',
      pattern: pattern.trim(),
      meaning: meaning.trim(),
      nuance: nuance.trim() || '직접 추가한 표현입니다.',
      examples: exEn.trim()
        ? [{ en: exEn.trim(), ko: exKo.trim() || meaning.trim() }]
        : [{ en: pattern.trim(), ko: meaning.trim() }],
      dialogue: [],
      drills: [
        {
          ko: exKo.trim() || meaning.trim(),
          en: exEn.trim() || pattern.trim(),
        },
      ],
      source: 'custom',
    };
    onAdd(item);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>✨ 나만의 표현 추가</h3>
          <button className="icon-pill" onClick={onClose} aria-label="닫기">
            <X size={18} />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="modal-form">
          <label>
            영어 패턴 *
            <input
              required
              placeholder="예: That makes sense"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
            />
          </label>
          <label>
            한국어 뜻 *
            <input
              required
              placeholder="예: 그거 말이 되네 / 이해가 돼"
              value={meaning}
              onChange={(e) => setMeaning(e.target.value)}
            />
          </label>
          <label>
            예문 (영어)
            <input
              placeholder="예: Oh, that makes total sense now."
              value={exEn}
              onChange={(e) => setExEn(e.target.value)}
            />
          </label>
          <label>
            예문 (한국어)
            <input
              placeholder="예: 아, 이제 완전히 이해가 되네."
              value={exKo}
              onChange={(e) => setExKo(e.target.value)}
            />
          </label>
          <label>
            뉘앙스 메모
            <input
              placeholder="언제 쓰는지 한 줄 메모"
              value={nuance}
              onChange={(e) => setNuance(e.target.value)}
            />
          </label>
          <button type="submit" className="submit-btn">
            표현 저장하기
          </button>
        </form>
      </div>
    </div>
  );
};
