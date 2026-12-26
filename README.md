# 🚗 Drive English 100 — 아이폰 운전 전용 영어 회화 PWA

운전 중 화면을 보지 않고 **CarPlay / 차량 블루투스 핸들 리모컨**으로 영어 기초표현 100가지를 반복 훈련하는 개인 전용 PWA 앱입니다.

## 주요 기능 (MVP 1단계)
- **🎧 고품질 원어민 MP3 드릴**: 한국어 문제 → 4초 침묵(직접 영작) → 부드러운 안내음 → 미국 여성/남성 원어민 2회 정답 → 2턴 실전 대화
- **🚗 CarPlay · 잠금화면 · 핸들 버튼 연동**: `Media Session API` + 동적 Day 앨범 커버, 이전/다음 표현, ±10초 탐색
- **📚 5가지 플레이리스트**: HD MP3 / 챕터별(Ch.1~17) / ⭐ 취약 표현 / 🔄 오늘 복습(망각곡선) / 전체 100
- **🃏 카드 학습 + ✨ 나만의 표현 추가**: 정차/책상에서 예문·뉘앙스·스피킹 드릴 학습 및 5회독 체크
- **📶 오프라인 캐시**: Service Worker로 생성된 MP3를 폰에 저장해 지하주차장·터널에서도 재생
- **🤖 2단계 확장 준비**: `src/services/storage.ts` (Supabase 동기화 교체 가능), `src/services/aiTutor.ts` (AI 운전 과외 프롬프트 원클릭 복사 + 실시간 음성 API 확장 슬롯)

## 실행 방법
```bash
pnpm install
pnpm dev
```

## 원어민 MP3 음원 생성
```bash
# 1) Chapter 1 (Day 1~6) 테스트 생성
pnpm run audio:ch1

# 2) 침묵 시간/속도 커스텀 테스트 (예: 침묵 3.5초)
.venv/bin/python scripts/generate-audio.py --days 1-6 --pause 3.5

# 3) 마음에 들면 100개 전체 일괄 생성
pnpm run audio:all
```

## 아이폰에서 앱처럼 쓰기 (권장: Vercel 무료 배포)
1. 이 폴더를 GitHub에 올린 뒤 [Vercel](https://vercel.com)에 연결해 배포합니다 (HTTPS 자동 적용).
2. 아이폰 Safari에서 배포된 주소 접속 → 하단 공유 버튼 → **‘홈 화면에 추가’**.
3. 앱 실행 → **진도·저장 탭 → [폰에 저장]** 을 눌러 MP3를 오프라인 캐싱합니다.
4. 출발 전 정차 상태에서 재생 버튼을 누르고 화면을 끈 채 운전하시면 됩니다.
