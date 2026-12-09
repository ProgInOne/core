# @proginone/web-kit

언어 앱 웹(React)의 공통 부분입니다. 3차 분리 3단계의 [설계 문서](/docs/design/third-extraction.md#3단계-웹)대로 두 번에 나눠 옮깁니다.
3a(기반층), 3b-1(언어 묶음과 첫 화면들), 3b-2(대시보드·개념·복습·평가·튜터·온보딩·과정 화면), 3b-3(연습 세트·문제, 레슨 읽기, 학습 화면)이 있습니다.
설치 방법은 [언어 저장소에서 쓰기](/docs/guides/consuming.md)에 있습니다.

## 구성

| 하위 경로 | 내용 |
|---|---|
| `api/client` | 세션 토큰을 붙이는 API 클라이언트, `ApiRequestError`, SSE 스트림 클라이언트 |
| `api/sse` | `text/event-stream` 읽기 |
| `api/queries` | 공통 API의 조회(`queryOptions`)와 변경 훅. 언어별 API(JavaScript 실행 계획·직접 써 보기·프로젝트, Go `/go`)는 앱에 남음 |
| `lib/*` | 시간 형식(`format`), 패널 열림 상태(`panels`), 클라이언트 오류 보고(`client-errors`), 새 빌드 감지(`stale-build`), 테마 적용(`theme`) |
| `drafts` | 코드 초안: 브라우저 사본(localStorage), 서버 저장 훅(`useDraftSaver`), 최신 초안 고르기(`pickDraft`) |
| `shell/*` | `WebKitProvider`·`useAppIdentity`(`identity`), `AppError`, `QueryState`, `RouteAnnouncer`, `Logo`, `ThemeSync`, 레이아웃 클래스(`layout`) |
| `styles/*.css` | 두 앱이 같은 화면 CSS: `shell`, `dashboard`, `learning`, `review`, `tutor`, `lesson`, `practice`, `ai`(AI 상태 표시와 AI 설정) |
| `language` | `WebLanguageProvider`, `WebLanguageKit`, `WebKitExtensions`, `useWebLanguage`, `useTypeLabel` |
| `routes` | `WEB_KIT_ROUTES`: 화면이 링크하는 경로 전부 |
| `practice/*` | 연습 세트(`PracticeSession`, `LessonPractice`), 문제(`PracticeItem`), 진행·요약·돌아보기(`SetProgress`, `SetSummary`, `SetReview`), 재학습(`Relearning`), 공통 조각(`model`, `Markdown`, `parts`, `hooks`) |
| `lesson/*` | 레슨 읽기: 본문(`LessonBody`), 본문 안 이해도 확인(`InlineExerciseSlot`), 다이어그램(`LessonDiagram`, Mermaid는 처음 쓸 때 불러옴), 선수 개념 경고, 단계 묶기(`steps`), 절 이름(`sections`), 읽기 위치·단계 훅 |
| `activity/*`, `mastery/*`, `course-progress/*` | 활동 시간 보내기, 숙련도 아이콘, 과정 진도 |
| `goals/*` | 목표 입력·고리·머리글 목표, 진도 계산 |
| `settings/*`, `screens/settings/*` | 설정 레이아웃(`SettingsLayout`), 학습 목표·학습 방식·화면·데이터 설정 화면, 테마 전환, 설정 저장 훅 |
| `ai/*`, `data/*` | AI 설정·상태 표시·로그인, 백업·복원·초기화 |
| `shortcuts/ShortcutHelp`, `shell/AppHeader` | 단축키 도움말, 앱 머리글 |
| `dashboard/*`, `concepts/*`, `review/*`, `assessment/Assessment` | 대시보드(오늘의 학습, 개념 지도, 최근 활동, 세트 시작 `useStartSet`), 개념 상세·시트, 복습 허브(오답 노트, 약점 집중, 숙련도 변화), 단원 평가 시작·결과 |
| `tutor/*` | 튜터 서랍(`TutorProvider`, `useTutorScope`, `TutorLayout`, `TutorButton`), AI 힌트, 오답 AI 설명, 선택해서 질문하기 |
| `screens/*` | 라우트 본문: 대시보드, 개념, 과정 목록·상세, 온보딩, 학습 화면(`LessonScreen`), 오늘의 복습·약점·진도·오답 노트·오답 상세·복습 세트(`ReviewSessionScreen`). 라우트 옵션(`dashboardBeforeLoad`, `validateOnboardingSearch`, `validateMistakeSearch`, `validateLearnSearch`, `validateSessionSearch`)은 `screens/route-options` |

## 앱이 하는 일

- **앱 정체성**: 루트 레이아웃을 `<WebKitProvider identity={{ displayName: 'ProgInOne Go' }}>`로 감쌉니다. 서버 `AppIdentity`의 `displayName`과 같은 값입니다. `RouteAnnouncer`는 문서 제목 끝에 이 이름을 붙입니다.
- **답안 ↔ 초안 파일**: 초안은 파일 목록(`CodeDraftFile[]`)으로 저장합니다. 답안을 파일로 바꾸고 되돌리는 일은 앱이 `exercises.draftFiles`·`answerFromDraft`로 합니다(JavaScript `{ files }`, Go `{ code }` ↔ `main.go`). 앱의 옛 초안 형식은 `LOCAL_DRAFT_PREFIX` 아래 키로 앱이 직접 읽고, 연습 문제에서는 `exercises.loadLegacyDraft`로 넘깁니다. `clearAllLocalDrafts`는 이 접두사의 키를 모두 지웁니다.
- **언어 묶음**: 루트 레이아웃을 `<WebLanguageProvider kit={…} extensions={…}>`로 감쌉니다. `WebLanguageKit`은 아래와 같습니다.
  - `exercises`: 유형 이름, 문제 렌더러 묶음(`parsePublicSpec`, `initialAnswer`, `isAnswerReady`, `notReadyReason`, `Renderer`), 유형 집합(`codeTypes` 에디터에서 푸는 유형 — 초안을 두고 확신도는 첫 제출에만, `inlineTypes` 본문 안 이해도 확인, `codeInSpec` 렌더러가 코드를 직접 보여 주는 유형), 채점 체크 문구(`checkLabels`), 초안 변환
  - `run`: `server`는 렌더러가 필요한 실행을 스스로 합니다. `client`는 `useItemRuntime`이 실행 버튼·결과(`rendererProps`), 채점 전 실행(`beforeSubmit`), 실행 단축키, 튜터에 보낼 코드와 마지막 실행을 맡습니다.
  - `CodeItemLayout`(코드 문제의 문제 | 작업 배치, 없으면 한 열), `lessonComponents`(레슨 MDX의 언어 컴포넌트: `RunnableExample`, `TryIt`, `MdnLink` 등. MDX props와 레슨 ID·예제 초안·예측 건너뛰기 허용 여부를 받음)
  - `codeLanguage`(코드 언어 표기), `texts`(문구: 자동 완성·작업대 설명, 참고 문서, 레슨 단계 `stepTry`, 해설 절 `sectionWalkthrough`)
- **확장**: 앱에만 있는 설정 화면은 `extensions.settingsMenu`(메뉴에서 "AI" 다음)로, 앱의 단축키는 `extensions.shortcutItems`(같은 제목의 묶음 끝)로, 학습 화면 실습 모드를 앱이 대신 그릴 때(JavaScript 프로젝트 단원)는 `extensions.practiceModeOverride`로 넘깁니다.
- **라우트**: 라우트 파일은 앱에 두고 본문은 이 패키지의 화면을 부릅니다(예: `/settings/learning` → `LearningSettings`, `/settings` → `SettingsLayout`). 경로 인자와 검색값은 라우트가 props로 넘기고, `beforeLoad`·`validateSearch`에는 `screens/route-options`의 함수를 그대로 씁니다. 라우트 옵션은 첫 화면 번들에 남고 화면만 지연 로드되므로, 옵션 함수는 화면 모듈에서 가져오지 않습니다(화면 전체가 첫 화면 번들에 들어감). 앱은 `WEB_KIT_ROUTES`가 모두 자기 라우트 트리에 있는지 테스트합니다.

```tsx
// apps/web/src/routes/review/mistakes/index.tsx
export const Route = createFileRoute('/review/mistakes/')({
  validateSearch: validateMistakeSearch,
  component: function MistakesPage() {
    const navigate = useNavigate();
    return (
      <MistakesScreen
        search={Route.useSearch()}
        onSearchChange={(next) => void navigate({ to: '/review/mistakes', search: next, replace: true })}
      />
    );
  },
});
```
- **CSS**: `styles/*.css`는 지금처럼 층 없이(unlayered) `main.tsx`에서 가져옵니다. 층에 넣으면 Tailwind 유틸리티와의 우선순위가 바뀝니다. `practice.css`와 `ai.css`는 앱에 있던 그대로 파일 안에서 `@layer components`를 엽니다.
- **Tailwind 클래스**: `shell/layout`과 `RouteAnnouncer`는 앱의 Tailwind 유틸리티(`type-h1`, `sr-only` 등)를 씁니다. 앱의 `tailwind.css`에 `@source`로 이 패키지의 `dist`를 더해, 빌드가 이 클래스를 빠뜨리지 않게 합니다.

```css
/* apps/web/src/app/tailwind.css */
@source '../../node_modules/@proginone/web-kit/dist';
```

- **한 벌이어야 하는 의존**: `react`, `react-dom`, `@tanstack/react-query`, `@tanstack/react-router`는 peer 의존입니다. 쿼리 캐시와 라우터 컨텍스트가 앱과 같은 사본이어야 하기 때문입니다.

## 테스트

`src/test`에 시험용 SSE 응답, 시험용 언어(`TEST_LANGUAGE`: 선택형과 가상의 코드 유형 `demo_code`, `TEST_CLIENT_LANGUAGE`: 같은 언어를 브라우저 실행으로)와 픽스처, 앱 루트를 흉내 낸 시험용 라우트 트리(`renderApp`)가 있습니다(배포하지 않음). 튜터 서랍 자체는 `/tutor` 시험 화면에서 테스트합니다. 언어 유형의 렌더러와 언어 컴포넌트(실행 예제 등)는 앱이 테스트합니다. 테마 초기화 스크립트(`public/theme-init.js`)와 `lib/theme`이 같은 규칙인지는 그 스크립트를 가진 앱이 테스트합니다.
