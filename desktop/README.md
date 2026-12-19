# WeCal Desktop

Windows와 macOS에서 사용하는 WeCal 데스크톱 프로그램입니다. Tauri 2의 운영체제
WebView에서 운영 중인 WeCal을 열어 웹과 같은 계정·캘린더·일정 데이터를 사용합니다.

## 개발 실행

[Tauri 사전 준비](https://v2.tauri.app/start/prerequisites/) 후 실행합니다.

```bash
cd desktop
npm install
npm run tauri dev
```

## 설치 파일

Windows에서는 `npm run build:windows`로 `.exe`와 `.msi`를, macOS에서는
`npm run build:macos`로 `.app`과 `.dmg`를 만듭니다.

macOS 빌드는 현재 테스트용 ad-hoc 서명을 사용합니다. 정식 배포에는 Apple
Developer ID 서명과 공증이 필요합니다. Windows SmartScreen 경고를 줄이려면
Windows 코드 서명 인증서가 필요합니다.

GitHub 저장소에 코드가 올라간 뒤
`.github/workflows/desktop-release.yml`을 수동 실행하면 Windows x64, Intel Mac,
Apple Silicon Mac 설치 파일이 Draft Release에 첨부됩니다.
