# 단어 충전 (wordscroll)

토익 영단어를 맞혀야 인스타·유튜브 같은 앱이 열리는 iOS 앱. 단어 1개를 맞히면 1분이 충전되고,
남은 시간을 다 쓰면 앱이 다시 잠겨요. 이름은 `brand.json`에서 바꿔요.

Expo SDK 58 + Expo Router + TypeScript. 잠금 엔진은 하고봐(hwanify/hagobwa)의 Screen Time 코드를 가져왔어요.

## 실행

```bash
npm install
npm run web          # 브라우저 체험판 (실제 앱 잠금 없이 퀴즈·충전·카드 흐름 확인)
npm test             # 핵심 로직 테스트 (vitest)
npm run typecheck
npm run export:web   # dist/ 에 정적 웹 빌드
```

새 패키지는 `npx expo install <패키지>`로 넣어요 (SDK 58에 맞는 버전을 골라 줘요).
