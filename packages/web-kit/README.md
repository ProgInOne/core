# @proginone/web-kit

언어 앱 웹(React)의 공통 부분입니다. 3차 분리 3단계의 [설계 문서](/docs/design/third-extraction.md#3단계-웹)대로 두 번에 나눠 옮깁니다.
지금은 3a(기반층)만 있습니다. 화면(대시보드, 복습, 설정, 연습, 레슨 읽기 등)은 3b에서 옮깁니다.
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
| `styles/*.css` | 두 앱이 같은 화면 CSS: `shell`, `dashboard`, `learning`, `review`, `tutor`, `lesson` |

## 앱이 하는 일

- **앱 정체성**: 루트 레이아웃을 `<WebKitProvider identity={{ displayName: 'ProgInOne Go' }}>`로 감쌉니다. 서버 `AppIdentity`의 `displayName`과 같은 값입니다. `RouteAnnouncer`는 문서 제목 끝에 이 이름을 붙입니다.
- **답안 ↔ 초안 파일**: 초안은 파일 목록(`CodeDraftFile[]`)으로 저장합니다. 답안을 파일로 바꾸고 되돌리는 일은 앱이 합니다(JavaScript `{ files }`, Go `{ code }` ↔ `main.go`). 앱의 옛 초안 형식은 `LOCAL_DRAFT_PREFIX` 아래 키로 앱이 직접 읽습니다. `clearAllLocalDrafts`는 이 접두사의 키를 모두 지웁니다.
- **CSS**: `styles/*.css`는 지금처럼 층 없이(unlayered) `main.tsx`에서 가져옵니다. 층에 넣으면 Tailwind 유틸리티와의 우선순위가 바뀝니다.
- **Tailwind 클래스**: `shell/layout`과 `RouteAnnouncer`는 앱의 Tailwind 유틸리티(`type-h1`, `sr-only` 등)를 씁니다. 앱의 `tailwind.css`에 `@source`로 이 패키지의 `dist`를 더해, 빌드가 이 클래스를 빠뜨리지 않게 합니다.

```css
/* apps/web/src/app/tailwind.css */
@source '../../node_modules/@proginone/web-kit/dist';
```

- **한 벌이어야 하는 의존**: `react`, `react-dom`, `@tanstack/react-query`, `@tanstack/react-router`는 peer 의존입니다. 쿼리 캐시와 라우터 컨텍스트가 앱과 같은 사본이어야 하기 때문입니다.

## 테스트

`src/test`에 시험용 SSE 응답이 있습니다(배포하지 않음). 테마 초기화 스크립트(`public/theme-init.js`)와 `lib/theme`이 같은 규칙인지는 그 스크립트를 가진 앱이 테스트합니다.
