# 워드락 (wordscroll)

영어 단어(토익·수능·여행·비즈니스·일상 회화)를 맞혀야 인스타·유튜브 같은 앱이 열리는 iOS 앱. 단어 1개를 맞히면 1분(설정에서 10분까지)이 충전되고,
남은 시간을 다 쓰면 앱이 다시 잠겨요. 서버·로그인·광고 없이 기기 안에서만 동작해요.

Expo SDK 58 + Expo Router + TypeScript. 잠금 엔진은 하고봐(hwanify/hagobwa)의 Screen Time 코드를 가져왔어요.

## 실행

```bash
npm install
npm run web          # 브라우저 체험판 (실제 앱 잠금 없이 온보딩·퀴즈·충전·카드 흐름 확인)
npm test             # 핵심 로직 테스트 (vitest) + 돈 관련 단어 검사
npm run typecheck
npm run export:web   # dist/ 에 정적 웹 빌드
```

새 패키지는 `npx expo install <패키지>`로 넣어요 (SDK 58에 맞는 버전을 골라 줘요).

## 구조

```
brand.json              앱 이름, 번들 ID, App Group (이름 바꿀 때 여기만)
src/
  constants.ts          1단어 = 1분, 최대 60분 (기본값, 고르는 규칙은 core/timeRules.ts), 세션 문제 수, 긴급 해제, 결산 시각
  data/words.json       토익 단어 목록 { id, word, meaning, pos, example, level, tags }
  data/decks/*.json     다른 단어장 (수능·여행·비즈니스·일상 회화, exampleKo 포함)
  core/                 화면과 무관한 순수 로직 (테스트 대상)
    decks.ts            단어장 목록 (이름, 아이콘, 레벨 질문)
    words.ts            단어 타입, 검증, 단어장별 목록
    quiz.ts             4지선다 문제 (같은 품사 오답 보기, 영→한 / 한→영 섞기)
    review.ts           오답 복습 간격 (틀림 → 다음 세션 → 3일 → 7일 → 끝)
    charge.ts           남은 시간 충전·차감, 긴급 해제, 연속 기록, 사용량 확인 지점
    summary.ts          결산 문구, 밤 10시 알림 계획
  lock/                 잠금 모듈 (하고봐에서 이식)
    blocker.ts          Screen Time 잠금/해제, Shield 화면, 사용량 모니터
    sync.ts             OS 사용량 → 남은 시간 차감 → 잠금 상태 맞추기
  features/             화면별 작은 ViewModel 훅과 컴포넌트 (feed/useFeed.ts = 단어 피드)
  app/                  화면 (Expo Router)
    index.tsx           단어 피드: 릴스처럼 세로로 넘기는 단어 카드 (메인 화면)
    review.tsx          복습할 단어 (지금 / 3일 / 7일 간격)
    today.tsx           오늘 시트: 남은 시간, 맞힌 단어, 결산 카드, 잠근 앱, 긴급 해제
    onboarding.tsx card.tsx settings.tsx
  store/app-store.ts    zustand + AsyncStorage
modules/locked-apps/    고른 앱 아이콘·이름 표시 (Swift Expo 모듈)
site/                   소개 페이지, 개인정보처리방침 (GitHub Pages)
```

## 화면 구성 (단어 릴스)

앱을 열면 바로 단어 카드 피드가 나와요. 카드에서 4지선다로 답하면 카드가 뒤집혀 정답·예문과 "+1분"을
보여 주고, 위로 넘기면 다음 카드. 답하기 전에는 다음 카드로 넘어갈 수 없어요. 5장(설정값)마다 결산 카드가
끼어 있고, 남은 시간은 상단 막대, 기록은 하단 바의 복습·단어장·오늘·설정에서 봐요. 작동 영상: `docs/design/word-reels-demo.mp4`

## 단어장

단어장은 5가지예요. 온보딩에서 고르고, 단어장 탭에서 언제든 바꿀 수 있어요 (복습 기록은 그대로).

| 단어장 | 파일 | id | 개수 |
|---|---|---|---|
| 토익 | `src/data/words.json` (+ 예문 뜻 `examples-ko.json`) | w0001~ | 1,003 |
| 수능 | `src/data/decks/suneung.json` | s0001~ | 223 |
| 여행 영어 | `src/data/decks/travel.json` | t0001~ | 198 |
| 비즈니스 | `src/data/decks/business.json` | b0001~ | 188 |
| 일상 회화 | `src/data/decks/daily.json` | d0001~ | 183 |

뜻과 예문은 시중 단어장을 베끼지 않고 직접 썼어요. 오답 보기는 같은 단어장·같은 품사에서만 나와요.
단어장마다 레벨별 20개 이상, 품사별 4개 이상이어야 테스트를 통과해요. 비어 있는 단어장은 화면에 안 보여요.

단어를 더 넣거나 고칠 때는 같은 형식으로 추가하면 돼요. id는 한번 정하면 바꾸지 마세요 (복습 기록이 id로 이어져요). `npm test`가 빠진 칸, 잘못된 품사·레벨, 겹치는 id·단어(같은 단어장 안), 예문에 단어가 없는 경우를 잡아줘요.
뜻이 겹치는 단어(postpone · delay 모두 "미루다")는 서로의 오답 보기로 나오지 않아서, 정답이 둘인 문제는 생기지 않아요.
품사별로 4개 이상 있어야 오답 보기 3개를 같은 품사로 채울 수 있어요 (모자라면 다른 품사로 채워요).
돈 관련 단어 검사는 단어 데이터에는 적용하지 않아요 (실제 시험·업무 어휘에는 그런 단어가 있을 수 있어서요).

## 출시

`docs/RELEASE.md` (Family Controls 신청, 시크릿, 1회 설정), `docs/DEVICE_TESTS.md` (실기기 테스트 목록)
