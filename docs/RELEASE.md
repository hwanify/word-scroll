# 출시 준비 체크리스트 (새 번들 ID + Family Controls)

빌드는 GitHub Actions(맥 러너)와 Expo EAS로 해요. Mac은 없어도 돼요. 하고봐와 같은 방식이에요.

| 항목 | 값 |
|---|---|
| 앱 이름 | `brand.json`의 `name` (지금 "워드락") |
| 번들 ID | `com.hwanify.wordscroll` (출시 후에는 바꿀 수 없어요) |
| 확장 3개 | `com.hwanify.wordscroll.ActivityMonitorExtension`, `com.hwanify.wordscroll.ShieldAction`, `com.hwanify.wordscroll.ShieldConfiguration` |
| App Group | `group.com.hwanify.wordscroll` |
| 최소 iOS | 18.0 |

## 잠금 없이 먼저 TestFlight로 테스트하기

Family Controls 승인 전에도 TestFlight로 폰에서 테스트할 수 있어요. GitHub 변수 `WORDSCROLL_SCREEN_TIME`이
없으면 스크린타임 확장·권한을 빼고 빌드해요 (퀴즈·충전·복습·결산·알림은 그대로, 실제 잠금만 꺼짐).
이때는 번들 ID가 `com.hwanify.wordscroll` 하나뿐이라 아래 1·2·3·4단계만 하면 돼요 (0단계와 확장 3개는 승인 후).
승인이 나면 GitHub → Settings → Secrets and variables → Actions → Variables에 `WORDSCROLL_SCREEN_TIME` = `on`을
추가하고 다시 빌드하면 잠금이 들어가요 (새 빌드가 필요해요, OTA로는 안 돼요).

## 0. 가장 먼저: Family Controls (Distribution) 신청

승인까지 몇 주 걸릴 수 있어요. 승인 전에는 TestFlight와 App Store에 올릴 수 없어요.

1. 아래 1~3단계로 번들 ID 4개를 먼저 만들어요 (신청서에 번들 ID를 적어야 해요).
2. https://developer.apple.com/contact/request/family-controls-distribution 에서 **번들 ID마다** 신청해요.
   본 앱 1개 + 확장 3개 = 4번. (확장도 스크린타임 API를 쓰기 때문에 각각 권한이 필요해요.)
3. 신청서 문구 (영어, 그대로 붙여 넣기). 앱 이름·번들 ID만 확인하세요.
   - App name: 워드락 (Wordlock)
   - Bundle IDs: com.hwanify.wordscroll (app), com.hwanify.wordscroll.ActivityMonitorExtension,
     com.hwanify.wordscroll.ShieldAction, com.hwanify.wordscroll.ShieldConfiguration
   - How the app uses Family Controls:
     > Wordlock helps people spend less time on short-form video. The user chooses apps to lock (for example
     > Instagram or YouTube) in Apple's FamilyActivityPicker. The apps are shielded with ManagedSettings until the user
     > answers English vocabulary quiz questions; each correct answer opens the chosen apps for one minute, tracked
     > with a DeviceActivity monitor extension that shields them again when the time is used. We request
     > authorization with AuthorizationCenter.requestAuthorization(for: .individual), for the user's own device.
     > The app has no server or account; it only keeps opaque application tokens on the device and never reads
     > or sends app names or usage data.
4. 승인 메일이 오면 developer.apple.com → Identifiers → 4개 ID 각각 → **Family Controls (Distribution)** 체크 → 저장.
   (eas-cli는 이 항목을 켜지 못해서 워크플로가 이 항목만 건너뛰어요. 손으로 켜야 해요.)

## 1. GitHub 시크릿 (word-scroll 저장소)

Settings → Secrets and variables → Actions. 하고봐와 **같은 값**을 그대로 써도 돼요.

| Secrets | |
|---|---|
| `EXPO_TOKEN` | expo.dev → Access tokens |
| `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` | App Store Connect API 키 (App Manager 권한) |
| `APPLE_TEAM_ID` | 10자리 Team ID |

| Variables | |
|---|---|
| `APPLE_TEAM_TYPE` | 개인이면 `INDIVIDUAL` (없으면 INDIVIDUAL) |
| `ASC_APP_ID` | (선택) 앱 Apple ID. 지금은 eas.json의 ascAppId(6840571239)에 들어 있어서 안 넣어도 돼요 |

## 2. 1회 설정 워크플로

1. 이 브랜치를 `main`에 합쳐요 (워크플로 버튼은 기본 브랜치에 있어야 보여요).
2. Actions → **iOS 1회 설정 (EAS)** → Run workflow
   - 새 Expo 프로젝트를 만들고 `app.json`에 프로젝트 ID를 커밋해요 (OTA 주소는 `app.config.ts`가 알아서 붙여요).
   - 번들 ID 4개 등록, App Group 연결, 배포 인증서와 프로비저닝 프로필 생성.

## 3. App Store Connect에 앱 만들기

- 앱 → `+` → 신규 앱: iOS, 이름 "워드락"(이미 있으면 다른 이름), 한국어, 번들 ID `com.hwanify.wordscroll`, SKU `wordscroll`
- 앱 정보 → Apple ID 숫자를 GitHub Variables `ASC_APP_ID`에 넣기
- 개인정보처리방침 URL: `https://hwanify.github.io/word-scroll/privacy/`
  (저장소 Settings → Pages → Source: GitHub Actions 로 한 번 켜 두면 `site/`가 자동 배포돼요. 문의 이메일은 하고봐와 같은 주소로 넣어 뒀어요. 다르면 `site/privacy/index.html`에서 바꿔 주세요.)
- 앱 개인정보 보호 → 데이터 수집 **안 함**
- 가격: 무료 / 인앱 구입 없음

## 4. 배포

- 빠르게: Actions → **iOS 빌드 (EAS 서버) → TestFlight** (EAS 빌드 사용량을 씀, 무료 플랜 월 30회)
- 사용량이 없을 때: Actions → **iOS 배포 (자동 빌드/OTA)** → `build` (GitHub Mac에서 빌드, 느리지만 무료)


`main`에 앱 코드가 올라가면 **iOS 배포 (자동 빌드/OTA)** 가 돌아요.
네이티브가 바뀌었으면 새 빌드 → TestFlight, JS만 바뀌었으면 OTA 업데이트.

## 심사 메모 (영어, 그대로 붙여넣기)

> This app uses the Family Controls (Distribution) entitlement for individual use
> (AuthorizationCenter.requestAuthorization(for: .individual)). The user picks apps to lock; they open for
> 1 minute per correctly answered English vocabulary question. When the time runs out, the apps are shielded
> again by the DeviceActivity monitor extension. The shield's button sends a local notification that opens the
> quiz. An emergency unlock (wait 30 seconds, 5 minutes, once a day) is in Settings. No account, no server,
> no data collection, no ads or in-app purchases.

## 알아 둘 것

- **확장 빌드 번호**: 하고봐에서 나던 "CFBundleVersion of an app extension must match" 경고를 미리 막아 뒀어요.
  배포 워크플로가 다음 빌드 번호를 `WORDSCROLL_BUILD_NUMBER`로 넘기고 `app.config.ts`가 확장에도 같은 번호를 줘요.
  이 번호는 OTA 지문에 들어가지 않아요 (`fingerprint.config.js`, 번호를 바꿔도 지문이 같은 것 확인함).
  첫 TestFlight 업로드 뒤 경고 메일이 오면 알려 주세요.
- **승인 전 실기기 테스트**: Family Controls 개발용 권한은 Xcode로 직접 설치한 빌드에서만 동작해요.
  Mac이 없으면 승인 후 TestFlight로 테스트해요. 승인 전에는 웹 체험판(`npm run web`)으로 퀴즈·충전 흐름을 확인해요.
- **네이티브 컴파일 확인**: `iOS 컴파일 확인 (서명 없이)` 워크플로가 네이티브 파일이 바뀔 때마다 시뮬레이터용으로 빌드해요.
  Apple 계정 없이도 Swift 코드(확장 포함)가 컴파일되는지 볼 수 있어요.
