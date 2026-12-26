import type { ExpressionItem } from '../types/expression';

/**
 * MVP 2단계 확장 슬롯: 실시간 AI 음성 교정 (Gemini Live / OpenAI Realtime)
 * MVP 1단계에서는 ChatGPT 음성 모드 / Gemini Live에 바로 붙여넣을 수 있는
 * '원클릭 운전 과외 프롬프트'를 생성해 제공합니다.
 */
export interface AiTutorConfig {
  provider: 'gemini-live' | 'openai-realtime';
  mode: 'drill' | 'speed-review' | 'free-talk';
  apiKey?: string;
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
