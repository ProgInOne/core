# @proginone/web-kit

## 0.7.0

### Minor Changes

- 69c6ca0: web-kit에 첫 화면들을 옮겼습니다(3차 분리 3b-1). 언어 묶음 `WebLanguageProvider`(`WebLanguageKit`: 유형 이름, 실행 방식, 코드 언어 표기, 문구 / `WebKitExtensions`: 설정 메뉴, 단축키 항목), 연습 공통 조각(`practice/*`), 목표, 설정 화면(`screens/settings/*`), 단축키 도움말, AI 설정·상태 표시, 데이터, 앱 머리글, 화면이 링크하는 경로 목록 `WEB_KIT_ROUTES`. 단축키 도움말에 공통 코드 에디터 단축키(⇧⌥F, Esc 다음 Tab)를 넣었습니다.

### Patch Changes

- @proginone/exercise-ui@0.7.0
  - @proginone/shared@0.7.0
  - @proginone/ui@0.7.0

## 0.6.0

### Minor Changes

- f06e2f6: 새 패키지 `@proginone/web-kit`(3차 분리 3a). 두 언어 앱 웹의 기반층을 옮겼습니다: API 클라이언트·SSE·공통 조회와 변경(`api/*`), 형식·패널·오류 보고·새 빌드 감지·테마(`lib/*`), 코드 초안 저장(`drafts`), 앱 셸 조각(`shell/*`: `AppError`, `QueryState`, `RouteAnnouncer`, `Logo`, `ThemeSync`, 레이아웃 클래스), 공통 화면 CSS(`styles/*.css`). 앱 이름은 `WebKitProvider`로 받습니다.

### Patch Changes

- @proginone/shared@0.6.0
  - @proginone/ui@0.6.0
