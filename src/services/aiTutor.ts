import {
  INTEREST_THEMES,
  TUTOR_PERSONAS,
  type ExpressionItem,
  type InterestTheme,
  type TutorPersona,
  type UserProfile,
} from '../types/expression';

export interface TutorMessage {
  id: string;
  isUser: boolean;
  enText: string;
  koSubtitle: string;
  correction?: string;
}

export function buildDrivingPrompt(
  items: ExpressionItem[],
  mode: 'drill' | 'speed-review' | 'free-talk' = 'drill'
): string {
  const listText = items
    .map((it) => `Day ${it.day}. ${it.pattern} : ${it.meaning}`)
    .join('\n');

  if (mode === 'speed-review') {
    return `너는 내 영어 스피킹 복습 코치야. 지금 운전 중이라 화면을 못 봐. 오직 음성으로만 빠르게 테스트해 줘.

[진행 규칙]
1. 아래 리스트를 무작위로 섞어서 한국어 문장만 1개씩 불러줘.
2. 내가 영어로 대답하면 정답 여부만 짧게 말하고 자연스러운 영어 문장을 1번 깔끔하게 읽어준 뒤 바로 다음 문제로 넘어가 줘.
3. 내가 "힌트"라고 하면 핵심 영어 패턴만 알려줘.

바로 첫 번째 한국어 문장부터 시작해 줘!

[복습 리스트]
${listText}`;
  }

  if (mode === 'free-talk') {
    return `너는 내 조수석에 탄 친한 원어민 친구야. 운전하면서 영어로 가볍게 수다 떨고 싶어.

[진행 규칙]
1. 아래 표현들을 내가 자연스럽게 써볼 수 있도록 대화 주제를 이끌어 줘.
2. 짧고 쉬운 영어로 질문해 줘 (2문장 이내).
3. 내가 말할 때 어색한 표현은 대화 흐름을 끊지 말고 1줄로 부드럽게 고쳐줘.

[오늘 써먹을 표현]
${listText}`;
  }

  return `너는 지금부터 내 운전 중 1:1 영어 회화 코치야. 나는 운전 중이라 화면을 못 봐. 오직 음성으로만 진행해 줘.

[진행 규칙]
1. 아래 [오늘의 표현 리스트]에서 한 번에 1개씩 순서대로 진행해.
2. 먼저 표현과 핵심 뉘앙스를 한국어 1문장으로 짧게 알려줘.
3. 일상이나 직장 상황의 한국어 문장 1개를 불러주고, 내가 영어로 말할 때까지 기다려 줘.
4. 내가 답하면 맞았을 땐 짧은 칭찬 + 자연스러운 원어민 버전 1개, 틀렸을 땐 부드럽게 교정해 주고 따라 말할 시간을 줘.
5. "다시"라고 하면 천천히 반복, "패스"라고 하면 다음 표현으로 넘어가 줘.

"운전 영어 과외 시작할게요!"라고 말하고 첫 표현부터 바로 시작해 줘.

[오늘의 표현 리스트]
${listText}`;
}

/**
 * 🎥 강사님과 대화하기 응답 생성
 * - 설정에 Gemini API 키가 있으면 실시간 AI 응답 + 교정 피드백
 * - 키가 없어도 내장 롤플레이 코치가 즉시 반응·패턴 체크 제공
 */
export async function generateTutorReply(params: {
  userSpeech: string;
  targetExpression: ExpressionItem;
  persona: TutorPersona;
  theme: InterestTheme;
  profile: UserProfile;
}): Promise<TutorMessage> {
  const { userSpeech, targetExpression, persona, theme, profile } = params;
  const personaMeta = TUTOR_PERSONAS.find((p) => p.id === persona) ?? TUTOR_PERSONAS[0];
  const themeMeta = INTEREST_THEMES.find((t) => t.id === theme) ?? INTEREST_THEMES[0];

  const apiKey = profile.geminiApiKey.trim();
  if (apiKey) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const prompt = `You are ${personaMeta.id}, a ${personaMeta.role}.
The learner (${profile.nickname}) is practicing the English pattern: "${targetExpression.pattern}" (${targetExpression.meaning}).
Theme context: ${themeMeta.promptHint}.
Learner just said: "${userSpeech}"

Respond strictly as JSON with 3 fields:
{"en":"short friendly reply in 1-2 natural English sentences that continues the roleplay","ko":"natural Korean translation of your reply","correction":"brief Korean coaching feedback on grammar/nuance, or empty string if great"}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText) as {
            en?: string;
            ko?: string;
            correction?: string;
          };
          return {
            id: `tutor-${Date.now()}`,
            isUser: false,
            enText: parsed.en || 'Great job! Can you try one more sentence?',
            koSubtitle: parsed.ko || '잘했어요! 한 문장 더 말해 볼까요?',
            correction: parsed.correction || undefined,
          };
        }
      }
    } catch {
      // fall through to offline coach
    }
  }

  // 오프라인 내장 롤플레이 코치 (API 키 없이도 즉시 대화 가능)
  const coreWord = targetExpression.pattern
    .toLowerCase()
    .replace(/~|\.\.\.|p\.p\.|-ed|-er|-ing/g, ' ')
    .trim()
    .split(/\s+/)
    .find((w) => w.length >= 3);

  const usedPattern = coreWord ? userSpeech.toLowerCase().includes(coreWord) : false;
  const sample = targetExpression.examples[0]?.en ?? targetExpression.pattern;

  if (usedPattern) {
    return {
      id: `tutor-${Date.now()}`,
      isUser: false,
      enText: `Awesome, ${profile.nickname}! You used "${targetExpression.pattern}" so naturally. How would you say it in another ${themeMeta.label} situation?`,
      koSubtitle: `좋아요 ${profile.nickname}님! "${targetExpression.pattern}"을 아주 자연스럽게 썼어요. 다른 ${themeMeta.label} 상황으로도 한 문장 더 말해볼까요?`,
      correction: '✅ 핵심 패턴 사용 성공!',
    };
  }

  return {
    id: `tutor-${Date.now()}`,
    isUser: false,
    enText: `I totally get what you mean! Let's try using today's pattern like: "${sample}". Want to try saying that?`,
    koSubtitle: `무슨 뜻인지 잘 알겠어요! 오늘 패턴을 써서 "${sample}"처럼 말해볼까요? 한 번 따라 말해 보세요!`,
    correction: `💡 추천 표현: ${sample}`,
  };
}
