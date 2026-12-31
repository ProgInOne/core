# @proginone/web-kit

## 0.21.0

### Patch Changes

- @proginone/exercise-ui@0.21.0
  - @proginone/shared@0.21.0
  - @proginone/ui@0.21.0

## 0.20.0

### Minor Changes

- 9b89c6b: 단원 평가 결과(`AssessmentResultItem`)에 학습자가 마지막으로 제출한 답 `answer`를
  `SolutionView` 모양으로 더하고(만점·건너뜀·해석할 수 없는 옛 답은 `none`), 평가 종료 화면의
  문항마다 "내 답"을 "정답" 위에 보여 줍니다. 건너뛴 문항은 "답하지 않고 건너뛴 문제예요."로
  표시합니다. 응답 필드 추가만 있고 기존 필드는 그대로입니다.

### Patch Changes

- Updated dependencies [9b89c6b]
  - @proginone/shared@0.20.0
  - @proginone/exercise-ui@0.20.0
  - @proginone/ui@0.20.0

## 0.19.0

### Minor Changes

- 135fd3f: `WebKitExtensions.navItems`를 더합니다. 앱에만 있는 상단 메뉴 항목(`{ to, label }`)을 대시보드·과정·복습
  다음에 넣습니다(넓은 화면의 인라인 메뉴와 좁은 화면의 메뉴 둘 다). 항목의 라우트 파일은 앱에 둡니다.

### Patch Changes

- @proginone/exercise-ui@0.19.0
  - @proginone/shared@0.19.0
  - @proginone/ui@0.19.0

## 0.18.0

### Minor Changes

- 2a0cb60: 서버 실행(`server`) 문제에 선택적 `useItemRuntime`을 둘 수 있게 합니다. 서버가 채점하는 문제(예: Next.js)도 미리보기·실행 버튼·튜터용 런타임을 화면에 붙일 수 있고, `PracticeItem`은 `server` 실행에서 `beforeSubmit`을 부르지 않아 브라우저 실행 결과를 보내지 않습니다. 기존 `server` 값과 `client` 동작은 그대로입니다.

### Patch Changes

- @proginone/exercise-ui@0.18.0
  - @proginone/shared@0.18.0
  - @proginone/ui@0.18.0

## 0.17.0

### Patch Changes

- @proginone/exercise-ui@0.17.0
  - @proginone/shared@0.17.0
  - @proginone/ui@0.17.0

## 0.16.0

### Patch Changes

- Updated dependencies [64163da]
  - @proginone/shared@0.16.0
  - @proginone/exercise-ui@0.16.0
  - @proginone/ui@0.16.0

## 0.15.0

### Patch Changes

- @proginone/exercise-ui@0.15.0
  - @proginone/shared@0.15.0
  - @proginone/ui@0.15.0

## 0.14.0

### Minor Changes

- 40f16b4: 실행 방식이 다른 문제 유형을 한 앱에서 쓸 수 있도록 `LanguageKit.runSource`와 `WebLanguageKit.run`이 유형별 resolver를 받습니다. React는 브라우저(`client`), Next.js는 서버(`server`)에서 실행하는 앱처럼 한 학습 흐름에 두 방식을 섞을 수 있습니다. 기존 단일 `RunSource`/`run` 값은 그대로 동작합니다.
  
  - `RunSourceResolver`/`WebRunResolver`: `resolve(typeId, spec)`이 문제 유형의 실행 방식을 고릅니다. 서버는 검증한 전체 spec을, 웹은 공개 spec을 받습니다.
  - 실행 계획 라우트는 resolver가 있으면 열리고, `server` 유형은 409로 거절합니다.
  - 채점·실행 결과 저장·튜터의 실행 결과·"실행 환경" 안내가 모두 그 문제의 실행 방식을 따릅니다.

### Patch Changes

- @proginone/exercise-ui@0.14.0
  - @proginone/shared@0.14.0
  - @proginone/ui@0.14.0

## 0.13.0

### Patch Changes

- @proginone/exercise-ui@0.13.0
  - @proginone/shared@0.13.0
  - @proginone/ui@0.13.0

## 0.12.0

### Patch Changes

- @proginone/exercise-ui@0.12.0
  - @proginone/shared@0.12.0
  - @proginone/ui@0.12.0

## 0.11.0

### Minor Changes

- 2f6e0ee: AI 상태 표시와 AI 설정의 CSS를 `@proginone/web-kit/styles/ai.css`로 내보냅니다. 앱의 `app/ai.css` 사본 대신 `main.tsx`에서 가져오세요.

### Patch Changes

- @proginone/exercise-ui@0.11.0
  - @proginone/shared@0.11.0
  - @proginone/ui@0.11.0

## 0.10.0

### Minor Changes

- 4f8326b: 서버에서 코드를 실행하는 앱(`run.kind: 'server'`)도 코드 문제에서 튜터 질문과 AI 힌트에 학습자 코드(`currentCode`)를 보냅니다. 코드는 `exercises.draftFiles(answer)`에서 만들고, 마지막 실행 결과는 지금처럼 `client`일 때만 보냅니다. AI 설정의 "AI에 보내는 정보"도 이에 맞춰 "코드 문제의 내 코드"를 적습니다. 요청 한도에 맞춰 자르는 `tutorCodeFiles`(`practice/tutor-code`)를 내보냅니다.

### Patch Changes

- Updated dependencies [112981d]
  - @proginone/exercise-ui@0.10.0
  - @proginone/shared@0.10.0
  - @proginone/ui@0.10.0

## 0.9.0

### Minor Changes

- d8dc21c: web-kit에 연습 세트·문제, 레슨 읽기, 학습 화면을 옮겼습니다(3차 분리 3b-3). 라우트 본문은 `LessonScreen`(`validateLearnSearch`)과 `ReviewSessionScreen`(`validateSessionSearch`)입니다. `WebLanguageKit`에 문제 렌더러 묶음과 유형 집합(`exercises.parsePublicSpec`·`initialAnswer`·`isAnswerReady`·`notReadyReason`·`Renderer`·`codeTypes`·`inlineTypes`·`codeInSpec`·`checkLabels`·`draftFiles`·`answerFromDraft`·`loadLegacyDraft`), `client` 실행의 `useItemRuntime`, `CodeItemLayout`, `lessonComponents`, 문구 `texts.stepTry`·`sectionWalkthrough`를 더했고, 확장에 `practiceModeOverride`를 더했습니다. `run: { kind: 'client' }`에는 이제 `useItemRuntime`이 필요합니다. 코드 문제의 확신도는 첫 제출에만 묻고, "실행 환경" 안내 문구는 `client`일 때만 씁니다. 공통 CSS `styles/practice.css`를 더했고, 레슨 다이어그램 때문에 `mermaid`와 `dompurify`가 의존에 들어왔습니다.

### Patch Changes

- @proginone/exercise-ui@0.9.0
  - @proginone/shared@0.9.0
  - @proginone/ui@0.9.0

## 0.8.0

### Minor Changes

- 8231e4f: web-kit에 대시보드·개념·복습·단원 평가·튜터·온보딩·과정 화면을 옮겼습니다(3차 분리 3b-2). 라우트 본문은 `screens/*`의 화면 컴포넌트(`DashboardScreen`과 `dashboardBeforeLoad`, `ConceptScreen`, `CourseListScreen`, `CourseScreen`, `OnboardingScreen`과 `validateOnboardingSearch`, `ReviewTodayScreen`, `ReviewWeakScreen`, `ReviewProgressScreen`, `MistakesScreen`과 `validateMistakeSearch`, `MistakeScreen`)이고, 라우트 값(경로 인자, 검색값)은 props로 받습니다. `WebLanguageKit`에 과정 언어 이름(`codeLanguage.courseLabels`, 필수)과 참고 문서 링크 문구(`texts.referenceDocs`)를 더했습니다. 대시보드의 서버 연결 안내는 앱 이름(`displayName`)을 씁니다. `WEB_KIT_ROUTES`에 이 화면들이 링크하는 경로를 더했습니다.
- 0c0fc6e: 라우트 옵션(`dashboardBeforeLoad`, `validateOnboardingSearch`, `validateMistakeSearch`)을 화면 모듈에서 `screens/route-options`로 옮겼습니다. 라우트 코드 분할은 옵션을 첫 화면 번들에 남기고 화면만 지연 로드하므로, 옵션을 화면 모듈에서 가져오면 그 화면 전체가 첫 화면 번들에 들어갔습니다(Go 앱 첫 화면 JS 224.8 → 192.1 KiB gzip).

### Patch Changes

- @proginone/exercise-ui@0.8.0
  - @proginone/shared@0.8.0
  - @proginone/ui@0.8.0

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
