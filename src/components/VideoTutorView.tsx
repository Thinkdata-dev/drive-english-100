import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Volume2, ShieldAlert, Sparkles } from 'lucide-react';
import {
  INTEREST_THEMES,
  TUTOR_PERSONAS,
  type ExpressionItem,
  type TutorPersona,
  type UserProfile,
} from '../types/expression';
import { generateTutorReply, type TutorMessage } from '../services/aiTutor';
import { cancelSpeech, speakOneShot } from '../services/audioPlayer';

interface VideoTutorViewProps {
  expressions: ExpressionItem[];
  profile: UserProfile;
  onRecordMinutes: (minutes: number) => void;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

function createSpeechRecognition(): SpeechRecognitionLike | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export const VideoTutorView: React.FC<VideoTutorViewProps> = ({
  expressions,
  profile,
  onRecordMinutes,
}) => {
  const [persona, setPersona] = useState<TutorPersona>(profile.preferredPersona);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [sttSupported] = useState(() => createSpeechRecognition() !== null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const targetExpression =
    expressions.find((x) => x.source === 'core' && x.day === selectedDay) ?? expressions[0];
  const personaMeta = TUTOR_PERSONAS.find((p) => p.id === persona) ?? TUTOR_PERSONAS[0];
  const themeMeta = INTEREST_THEMES.find((t) => t.id === profile.theme) ?? INTEREST_THEMES[0];

  const speakTutor = async (text: string) => {
    setIsSpeaking(true);
    await speakOneShot(text, 'en-US', 0.96);
    setIsSpeaking(false);
  };

  useEffect(() => {
    if (!targetExpression) return;
    const greetingEn = `Hi ${profile.nickname}! I'm ${personaMeta.id}. Let's practice "${targetExpression.pattern}" in a ${themeMeta.label} situation. Try making a sentence!`;
    const greetingKo = `안녕하세요 ${profile.nickname}님! ${personaMeta.id}입니다. 오늘은 "${targetExpression.pattern}"(${targetExpression.meaning}) 표현을 ${themeMeta.label} 상황에서 써볼까요? 한 문장 말해 보세요!`;
    setMessages([
      {
        id: `greet-${Date.now()}`,
        isUser: false,
        enText: greetingEn,
        koSubtitle: greetingKo,
      },
    ]);
    return () => {
      cancelSpeech();
      recRef.current?.stop();
    };
  }, [selectedDay, persona, profile.nickname, profile.theme, personaMeta.id, themeMeta.label, targetExpression]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isThinking]);

  const submitSpeech = async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || !targetExpression) return;
    setInputText('');
    setInterimText('');

    const userMsg: TutorMessage = {
      id: `user-${Date.now()}`,
      isUser: true,
      enText: trimmed,
      koSubtitle: '',
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsThinking(true);
    onRecordMinutes(1);

    const reply = await generateTutorReply({
      userSpeech: trimmed,
      targetExpression,
      persona,
      theme: profile.theme,
      profile,
    });

    setIsThinking(false);
    setMessages((prev) => [...prev, reply]);
    void speakTutor(reply.enText);
  };

  const toggleMic = () => {
    if (isListening) {
      recRef.current?.stop();
      setIsListening(false);
      if (interimText.trim()) {
        void submitSpeech(interimText);
      }
      return;
    }

    const rec = createSpeechRecognition();
    if (!rec) return;
    cancelSpeech();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;

    let finalCapture = '';
    rec.onresult = (e) => {
      let combined = '';
      for (let i = 0; i < e.results.length; i++) {
        combined += e.results[i][0].transcript;
        if (e.results[i].isFinal) {
          finalCapture = combined;
        }
      }
      setInterimText(combined);
    };
    rec.onerror = () => {
      setIsListening(false);
    };
    rec.onend = () => {
      setIsListening(false);
      const spoken = finalCapture.trim();
      if (spoken) {
        void submitSpeech(spoken);
      }
    };

    recRef.current = rec;
    setInterimText('');
    setIsListening(true);
    rec.start();
  };

  const statusText = isListening
    ? '🎙️ 내 영어 발화를 듣고 있어요...'
    : isThinking
      ? '💭 강사님이 답변과 교정을 준비 중...'
      : isSpeaking
        ? '🔊 강사님이 말하는 중...'
        : `목표: "${targetExpression?.pattern ?? ''}" (${targetExpression?.meaning ?? ''})`;

  return (
    <div className="tutor-layout">
      <div className="safety-banner">
        <ShieldAlert size={14} />
        <span>정차·집 전용 모드입니다. 운전 중에는 ‘운전 홈’ 오디오 모드를 이용하세요.</span>
      </div>

      {/* 🎥 라이브 강사 비디오 스테이지 */}
      <div className="tutor-stage" style={{ borderColor: personaMeta.accent }}>
        <div className="stage-badges">
          <span className="stage-pill">
            <Sparkles size={12} /> {profile.geminiApiKey ? 'Gemini AI 코치' : '오프라인 코치'}
          </span>
          <span className="stage-pill">{themeMeta.label}</span>
        </div>

        <div className={`avatar-ring ${isSpeaking || isListening ? 'active' : ''}`} style={{ borderColor: personaMeta.accent }}>
          <div className="avatar-circle" style={{ background: `${personaMeta.accent}28` }}>
            <span>{personaMeta.emoji}</span>
          </div>
        </div>

        <h3 className="tutor-name">
          {personaMeta.id} · <small>{personaMeta.role}</small>
        </h3>
        <p className="tutor-status">{statusText}</p>
      </div>

      {/* 페르소나 & 오늘 연습 표현 선택 */}
      <div className="tutor-selectors">
        <select
          value={persona}
          onChange={(e) => setPersona(e.target.value as TutorPersona)}
          aria-label="강사 선택"
        >
          {TUTOR_PERSONAS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.emoji} {p.id} ({p.role})
            </option>
          ))}
        </select>

        <select
          value={selectedDay}
          onChange={(e) => setSelectedDay(Number(e.target.value))}
          aria-label="연습 표현 선택"
        >
          {expressions
            .filter((x) => x.source === 'core')
            .map((x) => (
              <option key={x.id} value={x.day}>
                Day {x.day}. {x.pattern} ({x.meaning})
              </option>
            ))}
        </select>
      </div>

      {/* 대화 자막 피드 */}
      <div className="chat-feed">
        {messages.map((msg) => (
          <div key={msg.id} className={`chat-item ${msg.isUser ? 'user' : 'tutor'}`}>
            <div className="chat-bubble">
              <div className="chat-en-row">
                <span>{msg.enText}</span>
                {!msg.isUser && (
                  <button
                    className="mini-speak"
                    onClick={() => void speakTutor(msg.enText)}
                    aria-label="다시 듣기"
                  >
                    <Volume2 size={14} />
                  </button>
                )}
              </div>
              {msg.koSubtitle && <div className="chat-ko">{msg.koSubtitle}</div>}
            </div>
            {msg.correction && <div className="correction-chip">{msg.correction}</div>}
          </div>
        ))}
        <div ref={feedEndRef} />
      </div>

      {/* 입력 & 마이크 바 */}
      {interimText && isListening && (
        <div className="interim-bar">🎙️ {interimText}</div>
      )}
      <form
        className="chat-input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          void submitSpeech(inputText);
        }}
      >
        <input
          type="text"
          placeholder="영어로 입력하거나 마이크를 눌러 말해 보세요..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
        />
        {inputText.trim() && (
          <button type="submit" className="send-btn" aria-label="전송">
            <Send size={18} />
          </button>
        )}
        <button
          type="button"
          className={`mic-btn ${isListening ? 'listening' : ''}`}
          onClick={toggleMic}
          disabled={!sttSupported}
          title={sttSupported ? '영어로 말하기' : '이 브라우저는 음성 인식을 지원하지 않습니다'}
          aria-label="마이크"
        >
          {isListening ? <MicOff size={20} /> : <Mic size={20} />}
        </button>
      </form>
    </div>
  );
};
