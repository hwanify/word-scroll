# App Store 제출 자료 (워드락)

아래 문구를 App Store Connect에 그대로 붙여 넣으면 돼요. 돈을 떠올리게 하는 말은 쓰지 않았어요.

## 앱 정보
| 항목 | 값 |
|---|---|
| 이름 (30자) | 워드락 |
| 부제 (30자) | 영어 단어 맞히면 릴스가 열려요 |
| 카테고리 | 기본: 교육 · 보조: 생산성 |
| 번들 ID | com.hwanify.wordscroll |
| 가격 | 무료 (인앱 구입 없음) |
| 저작권 | 2026 (본인 이름) |
| 지원 URL | https://hwanify.github.io/word-scroll/ |
| 개인정보처리방침 URL | https://hwanify.github.io/word-scroll/privacy/ |

## 프로모션 텍스트 (170자, 심사 없이 수정 가능)
릴스 대신 단어를 넘겨 보세요. 토익·수능·여행·비즈니스·일상 회화 단어 1개를 맞히면 잠가 둔 앱이 1분 열려요. 틀린 단어는 3일·7일 뒤에 다시 나와서, 스크롤하던 시간이 그대로 단어 공부가 돼요.

## 설명
손이 먼저 가는 인스타·유튜브, 워드락으로 잠가 두세요.
영어 단어를 맞힌 만큼만 열려요.

■ 단어 1개 = 1분
· 릴스처럼 위로 넘기는 단어 카드
· 4지선다로 뜻 고르기 / 영어 고르기를 섞어서
· 맞히면 바로 +1분 충전, 최대 60분까지 모아 둘 수 있어요
· 내게 맞게 단어 1개에 10분까지, 최대 24시간까지 바꿀 수 있어요

■ 틀린 단어는 알아서 복습
· 정답과 예문을 바로 보여 줘요
· 틀린 단어는 바로 다음 묶음 → 3일 뒤 → 7일 뒤에 다시 나와요
· 처음 맞힌 단어도 3일 뒤 한 번 더 물어봐요. 찍어서 맞힌 건 외운 걸로 안 쳐요

■ 중요한 단어부터
· 많이 쓰이는 단어부터 차례대로 나와요. 어려운 전문 용어는 맨 뒤에
· 지금 단계에서 몇 개 외웠는지, 다음 목표까지 몇 개 남았는지 보여 줘요

■ 오늘의 결산
· 밤 10시에 "단어 N개로 릴스 N분 · 연속 N일" 알림
· 연속 기록으로 매일 조금씩

■ 목적에 맞는 단어장 5가지
· 수능 10,000개 · 토익 6,000개 · 비즈니스 3,500개 · 일상 회화 4,500개 · 여행 영어 2,800개 (모두 26,800개)
· 단어장마다 기본·핵심·고급 3단계, 내 실력에 맞춰 시작
· 모든 단어에 직접 쓴 예문과 한국어 뜻
· 단어장 탭에서 언제든 단어장을 바꿀 수 있고, 기록은 그대로

■ 정말 급할 때는
· 한 번 누르면 바로 5분 열리는 긴급 해제 (쓰면 다음 날 다시 생겨요)

광고 없는 무료 앱이에요. 계정이 필요 없고, 모든 기록은 내 폰에만 저장돼요.

## 키워드 (100자, 쉼표로 구분, 띄어쓰기 없이)
토익,수능,영단어,단어장,여행영어,영어회화,비즈니스영어,스크린타임,앱잠금,릴스,인스타,유튜브,집중,공부,디지털디톡스

## 스크린샷 (6.9인치, 1320×2868)
`docs/store-screenshots/store-1.png` ~ `store-5.png` 순서대로 올려요.
1. 단어 1개 맞히면 릴스 1분이 열려요
2. 맞히면 바로 +1분 충전
3. 틀린 단어는 예문과 함께 다시
4. 3일 뒤, 7일 뒤 알아서 복습
5. 오늘 릴스 4분 = 영어 단어 4개 (지금 이미지에는 "토익 단어"로 적혀 있어요. 다음에 다시 만들 때 바꾸기)

다시 만들 때: 웹 체험판을 390×844, 배율 3으로 캡처한 뒤 헤드라인을 얹었어요 (이번에는 작업용 스크립트로 만듦).
6.9인치 세트만 있으면 작은 화면용은 App Store Connect가 자동으로 줄여 써요.

## 앱 개인정보 보호 (App Privacy)
- 데이터 수집: **"아니요, 이 앱에서 데이터를 수집하지 않습니다"**
- 근거: 서버·계정·분석 도구·광고 SDK 없음. 기록은 기기 안(AsyncStorage)에만 저장. 스크린타임 선택은 Apple이 암호화 토큰으로만 제공.
- 앱 업데이트 확인을 위해 Expo(EAS Update) 서버에 접속하지만, 개인정보를 보내지 않아요 (개인정보처리방침에 명시).
- 사진으로 단어장 만들기: 카메라·사진은 기기 안에서 글자를 읽는 데만 써요(Apple Vision). 사진을 저장하거나 보내지 않아서 "수집 안 함" 그대로예요. 카메라 권한 문구는 app.json의 `NSCameraUsageDescription`. 이 기능이 들어간 빌드를 심사에 낼 때 개인정보처리방침 시행일도 그날로 바꾸기.

## 연령 등급 질문
모든 항목 **"없음/아니요"** → 4+
(폭력, 성적 콘텐츠, 비속어, 도박, 공포, 의료 정보, 무제한 웹 접근, 사용자 생성 콘텐츠, 메시지, 위치 공유 모두 없음)

## 수출 규정 (암호화)
"아니요" — `ITSAppUsesNonExemptEncryption=false`가 앱 설정에 들어 있어요.

## 심사 메모 (영어, 그대로 붙여 넣기)

> Wordlock (워드락) helps users cut down on short-form video by locking apps they choose (for example Instagram,
> YouTube) with the Screen Time API. Answering an English vocabulary quiz question correctly opens the locked apps for
> one minute; when the time is used up, the apps are shielded again by a DeviceActivity monitor extension.
>
> - Family Controls is requested with AuthorizationCenter.requestAuthorization(for: .individual), for the user's own
>   device only. The user picks the apps in Apple's FamilyActivityPicker; the app only stores opaque tokens.
> - The shield's button sends a local notification that opens the word feed.
> - An emergency unlock (one tap, 5 minutes, once a day) is in the 오늘 (Today) and 설정 (Settings) tabs while the apps are locked, so the user is never stuck.
> - No account, no server, no analytics, no ads, no in-app purchases. All data stays on the device.
>
> To review: open the app, complete the 3 onboarding pages (allow Screen Time and pick any app), then answer
> questions in the 단어 (Words) tab. Each correct answer adds 1 minute (top-left bar).
>
> If this build was made before the Family Controls (Distribution) entitlement was approved, app locking is turned off
> and Settings says so ("테스트 빌드라 아직 실제 앱 잠금은 꺼져 있어요"); the quiz, charging, review and summary work.

## 제출 전 확인
- [ ] Family Controls (Distribution) 승인 후 `WORDSCROLL_SCREEN_TIME=on`으로 만든 빌드를 제출 (잠금이 꺼진 빌드는 TestFlight 테스트용)
- [ ] TestFlight에서 `docs/DEVICE_TESTS.md` 항목 확인
- [ ] 개인정보처리방침 페이지의 문의 이메일 확인
