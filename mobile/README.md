# WeCal Android

Expo와 React Native로 만든 WeCal Android 앱입니다. 운영 중인 WeCal 웹 앱을 안전한
WebView로 표시하며 다음 모바일 동작을 제공합니다.

- 로그인 쿠키 유지
- Android 뒤로가기
- 네트워크 끊김 및 서버 오류 화면
- 당겨서 새로고침
- 전화·메일·카카오톡 및 외부 웹 링크를 기기의 기본 앱으로 열기
- Google Play 결제가 준비되기 전 웹 결제 화면 차단

## 로컬 실행

```bash
cd mobile
npm install
npm run android
```

기본 서버는 `https://wecal-juhoon-lim.vercel.app`입니다. 다른 서버를 사용하려면
`.env.example`을 `.env.local`로 복사하고 `EXPO_PUBLIC_WECAL_URL`을 변경합니다.

## Android 빌드

Expo 계정으로 로그인하고 프로젝트를 한 번 연결한 뒤 빌드합니다.

```bash
cd mobile
npx eas-cli@latest login
npx eas-cli@latest init
npm run build:android:preview
```

`preview`는 휴대폰에 직접 설치하는 APK를 만듭니다. Google Play Console에 올릴
프로덕션 AAB는 다음 명령으로 만듭니다.

```bash
npm run build:android:production
```

Android 패키지 ID는 `com.hoon1379lab.wecal`입니다. Play Console에 앱을 만든 뒤에는
패키지 ID를 변경할 수 없습니다.

## 결제 정책

현재 앱은 `/billing` 이동을 차단합니다. Google Play에 배포되는 앱에서 디지털
구독을 판매하려면 Google Play Billing을 연결하고 상품·가격·첫 결제 프로모션을
Play Console에서 설정해야 합니다. 토스페이먼츠 웹 결제를 앱 안에 그대로 노출하지
마세요.
