# 3차 분리 설계: 언어 저장소의 서버·웹 공통 부분

JavaScript 앱과 Go 앱의 서버(`apps/server`)와 웹(`apps/web`)에서 실제로 겹치는 부분을 공통 패키지로 옮기는 계획입니다.
[D-090][decisions]의 3차 분리이고, 층별로 나눠 옮깁니다(서버·웹 세 단계, 웹 뒤에 콘텐츠 도구).

- 상태: 검토 중(사용자 방향 승인 2026-11-29, 결정 번호는 JavaScript 저장소의 결정 기록에서 매김)
- 작성: Go 저장소 작업 세션(AI 초안)
- 최종 수정: 2026-12-10(4단계 실행 검증 순서 공통화)
- 관련 문서: [D-090, D-096, D-097][decisions], Go 저장소 [G-001][go-decisions]

[decisions]: https://github.com/ProgInOne/javascript/blob/develop/docs/decisions.md
[go-decisions]: https://github.com/ProgInOne/go/blob/develop/docs/decisions.md

## 배경과 범위

Go 앱은 JavaScript 앱의 서버와 웹을 복사한 뒤 JavaScript 전용 부분을 걷어 내 시작했습니다(G-001).
겹치는 범위를 추측해 먼저 떼어 내지 않고, 두 앱이 실제로 돌아가는 지금 비교해서 옮기기로 했습니다.

2026-11-29 두 저장소의 `develop`을 파일 단위로 비교한 결과입니다(테스트 제외 전, 같은 경로 기준).

| 위치 | 같은 경로 파일 | 똑같음 | 90% 넘게 같음 | 그 밖 |
|---|---|---|---|---|
| 서버 `apps/server/src` | 150 | 65 | 75 | 10 |
| 웹 `apps/web/src` | 148 | 88 | 52 | 8 |

서버를 층별로 보면 다음과 같습니다(테스트 제외).

| 층 | 파일 | 똑같음 | 차이 |
|---|---|---|---|
| `db/user`(user.db 스키마, 마이그레이션, 저장소 함수) | 36 | 24 | 대부분 주석의 결정 번호 표기(`D-014`/`JS D-014`). 마이그레이션 7개와 스키마는 주석 말고 같음. JavaScript에만 있는 파일은 코드 초안·프로젝트 시도, 새 기능(연습 세트 돌아보기)의 조회 |
| `services` | 45 | 18 | 언어 주입 지점(채점, 실행, 튜터 프로필)과 JavaScript 쪽 새 기능 |
| `http` | 19 | 9 | 앱 구성(`app.ts`), 보안 미들웨어의 러너 셸 허용, 언어별 라우트 |

차이의 대부분은 결정 번호 표기와 Go가 걷어 낸 JavaScript 전용 기능입니다.
그래서 두 앱이 같은 코드를 따로 고치고 있고, JavaScript 쪽 새 기능(예: 연습 세트 돌아보기)이 Go에 들어가려면 다시 복사해야 합니다.

## 목표와 비목표

### 목표

- 언어와 무관한 서버·웹 코드는 한 곳(core)에서 고치고 두 앱이 함께 받습니다.
- 언어마다 다른 부분은 이미 있는 방식(D-096, D-097)처럼 주입 지점으로 둡니다. 문제 유형 레지스트리, 튜터 프로필, 코드 실행기, 에디터 언어, 언어별 라우트와 화면입니다.
- 단계마다 두 앱이 동작을 바꾸지 않고 옮겨 탈 수 있게 합니다. user.db 스키마와 데이터는 그대로입니다.

### 비목표

- **앱 전체를 한 번에 옮기기.** 변경이 너무 크고, 두 저장소가 동시에 작업하는 지금 충돌과 회귀 위험이 큽니다.
- **콘텐츠, 코드 실행, 채점 검사, MDX 실행 컴포넌트.** 언어 저장소에 남깁니다(core의 패키지 규칙).

## 설계

### 단계와 패키지

| 단계 | 새 패키지 | 옮기는 것 | 언어 주입 지점 |
|---|---|---|---|
| 1 | `@proginone/learner-store` | user.db Drizzle 스키마, 마이그레이션(SQL과 저널), 마이그레이션 실행기, 연결, JSON 열 스키마, 저장소 함수(`db/user/*`) | 없음 |
| 2a | `@proginone/server-kit` | 서버 기반층: 설정 읽기, 로그, 실행 잠금, HTTP 오류·보안·정적 파일, 설정·백업·초기화·AI 제공자 서비스와 그 라우트 | 앱 이름·포트·데이터 폴더, 설정 확장, 보안의 추가 허용 호스트 |
| 2b | `@proginone/server-kit`(같은 패키지에 추가) | 학습층: content.db 읽기, 학습·복습·연습 서비스, 튜터·평가·메모리 서비스, 템플릿 문제, 코드 초안, 연습 돌아보기, 앱 구성(`app.ts`)과 그 라우트 | `LanguageKit`(문제 유형 레지스트리, 실행 방식, 풀이 보기의 언어 유형 부분, 코드 초안 대상), 언어별 라우트와 프로젝트 진행률 |
| 3a | `@proginone/web-kit` | 웹 기반층: API 클라이언트와 공통 조회, 공통 lib, 코드 초안 저장, 앱 셸 부품, 공통 CSS | 앱 정체성(이름), 초안 답안↔파일 변환 |
| 3b | `@proginone/web-kit`(같은 패키지에 추가) | 화면: 대시보드, 복습, 개념, 목표, 설정, 데이터, 튜터, 연습, 레슨 읽기, 평가 | `WebLanguageKit`(문제 렌더러 묶음, 실행 방식, 레슨 MDX 컴포넌트, 코드 언어 표기), 언어별 화면·설정 항목 |
| 4 | `@proginone/content-kit` | 콘텐츠 도구(`tools/content-cli`)의 읽기·검사·`content.db` 빌드·기대값·별칭·MDX 파싱, 실행 검증 순서, 템플릿·분량·보고서 엔진 | `ContentLanguageKit`(과정 언어, 개념 참고 문서, MDX 컴포넌트, 용도별 유형, 문제 유형 검증, 실행 검증 훅, 언어 규칙, 템플릿·분량 설정). CLI 진입점과 실행기는 앱 |

1단계가 가장 쉽고 효과가 확실합니다. 언어와 무관하고 거의 똑같기 때문입니다.
2, 3단계는 1단계를 옮겨 본 경험과 그사이 바뀐 차이를 보고 각자 설계 문서(이 문서의 개정)에서 세부를 정합니다.

### 1단계: `@proginone/learner-store`

- 원본은 JavaScript 저장소의 `apps/server/src/db/user`입니다. JavaScript 쪽이 기능이 더 많기 때문입니다(코드 초안, 프로젝트 시도, 돌아보기 조회). 코드 초안과 프로젝트 표는 이미 두 앱의 스키마에 다 있으므로 Go 앱이 쓰지 않아도 함께 옮깁니다.
- 주석의 결정 번호는 JavaScript 저장소 기준(`D-0xx`)으로 씁니다. core의 다른 패키지와 같습니다.
- 공개 API(초안):
  - `UserDb`(연결, `orm`, `sqlite`), `migrateUserDb(userDb, { backup })`, `MIGRATIONS_DIR`
  - 스키마 표(`schema`)와 JSON 열 스키마(`json`)
  - 저장소 함수 모듈(`attempts`, `practiceSets`, `learners`, `progress`, `reviewHistory` 등)을 하위 경로 `exports`로
- 의존: `drizzle-orm`, `better-sqlite3`(peer), `@proginone/shared`, `@proginone/learning-engine`(타입).
- 마이그레이션 SQL과 Drizzle 저널은 패키지의 `migrations/`에 함께 배포하고, `drizzle-kit generate`는 core에서 실행합니다. 앱은 새 마이그레이션을 만들지 않습니다.
- 테스트(`db/user/*.test.ts`)도 함께 옮깁니다. 앱에는 앱 통합 테스트만 남습니다.

### 2단계 개정: 2a와 2b로 나눔

2026-11-29 1단계를 옮긴 뒤 두 서버를 다시 비교했습니다. `db/user`를 뺀 서버 코드는 약 11,000줄입니다.
언어에 따라 실제로 갈리는 곳은 아래뿐입니다.

- 문제 유형 레지스트리: 두 앱 모두 core `exercise-core`의 `ExerciseRegistry<Run, Plan>` 모양입니다.
- 실행 방식: JavaScript는 브라우저가 실행한 결과를 클라이언트가 보내고, Go는 서버가 실행합니다(`attempt-service` 차이의 대부분).
- JavaScript에만 있는 기능: 프로젝트, 코드 초안, 템플릿 문제, 실행 셸(`/sandbox`)
- JavaScript에만 있지만 언어와 무관한 기능: 연습 돌아보기(D-098)
- 앱 이름·포트·데이터 폴더, 튜터 프로필, Go의 `goPath` 설정
- content.db 읽기(190줄 차이)

튜터·평가·메모리 서비스는 처음 계획과 달리 학습층에 묶여 있습니다. 문제 접근(`content-access`), content.db, 풀이 보기(`solution-view`, 132줄 차이), 레지스트리에 기대기 때문입니다.
그래서 이 셋은 2b로 옮기고, 2단계를 위험이 낮은 기반층(2a)과 학습층(2b)으로 나눕니다.
두 번 모두 같은 패키지 `@proginone/server-kit`에 하위 경로로 더합니다.

### 2a: 서버 기반층

원본은 JavaScript 저장소의 `apps/server/src`입니다. 아래 파일은 두 앱에서 똑같거나, 결정 번호 표기·앱 이름 문구만 다릅니다(테스트 제외 약 1,900줄).

| 하위 경로 | 옮기는 파일 | 두 앱의 차이 |
|---|---|---|
| `config` | `config/schema.ts`, `config/file.ts`, `config/load.ts` | 앱 이름·포트·데이터 폴더, Go의 `goPath` |
| `logger` | `observability/logger.ts` | 없음 |
| `lifecycle` | `lifecycle/instance-lock.ts`, `dev-session.ts`, `open-browser.ts` | 없음 |
| `http` | `http/errors.ts`, `env.ts`, `web.ts`, `security.ts`, `routes/input.ts`, `routes/client-errors.ts` | 보안: JavaScript만 실행 셸 하위 도메인을 `/sandbox/`에 허용. 입력 검사의 `hasProtoKey`·`withinDepth` 출처(이미 `exercise-core`에 있음) |
| `settings` | `services/settings/service.ts`, `http/routes/settings.ts` | 없음 |
| `backup` | `services/backup/*`, `services/data/reset-service.ts`, `http/routes/backups.ts` | 앱 이름 문구 |
| `ai` | `services/ai/ai-service.ts`, `model-selection.ts`, `ai/provider.ts`, `http/routes/ai.ts` | 없음 |
| `clock` | `services/clock.ts` | 없음 |

주입 지점은 아래와 같습니다.

- **앱 정보** `AppIdentity`: 표시 이름(`ProgInOne`, `ProgInOne Go`), 데이터 폴더 이름, 기본 포트, 웹 개발 서버 포트. 설정 읽기, 실행 잠금 문구, 백업 폴더 오류 문구, 개발용 Origin이 이 값을 씁니다.
- **설정 확장**: `loadConfig(identity, { extend })`. 앱이 기본 설정 스키마에 키와 환경 변수를 더합니다(Go의 `goPath`/`PROGINONE_GO_PATH`). 타입은 기본 `Config`와 확장의 교집합입니다.
- **보안의 추가 허용 호스트**: `security({ port, token, extraOrigins, extraHosts })`. `extraHosts`는 `{ pattern, pathPrefix }` 목록입니다. JavaScript는 실행 셸 `<id>.localhost`를 `/sandbox/`에만 허용하고, Go는 넘기지 않습니다.

앱에 남는 것:

- `main.ts`(시작 순서, 언어별 서비스 생성), `http/app.ts`(2b에서 옮김)
- 튜터 프로필(`ai/tutor-profile.ts`), 언어별 라우트와 서비스(JavaScript `runner.ts`, Go `go-service.ts` 등)

패키지 규칙은 아래와 같습니다.

- 의존: `hono`, `pino`, `env-paths`, `zod`, `@proginone/learner-store`, `@proginone/ai`, `@proginone/shared`, `@proginone/exercise-core`(입력 검사 함수). `@hono/node-server`와 `better-sqlite3`는 앱이 이미 가지므로 peer로 둡니다.
- 테스트(`*.test.ts`)도 함께 옮깁니다. HTTP 라우트 테스트는 패키지 안의 작은 Hono 앱으로 돌립니다.
- 공개 API는 하위 경로 `exports`로만 내보냅니다(`@proginone/server-kit/config` 등). 루트 진입점은 두지 않습니다.
- 첫 릴리스는 minor입니다. 1단계와 함께 나가면 `0.4.0`, 1단계가 먼저 나가면 `0.5.0`입니다.

### 2b: 학습층

2026-11-29 2a를 두 앱에 적용한 뒤(JavaScript `develop`, Go 전환 브랜치) 남은 서버 코드를 다시 비교했습니다.
테스트를 빼면 JavaScript는 약 11,500줄, Go는 약 10,100줄이고, 같은 경로 파일 대부분이 똑같거나 결정 번호 표기만 다릅니다.

학습·연습·복습 서비스는 서로 import합니다(예: 복습이 연습의 `engine`·`kit`·`solution-view`를, 연습이 복습의 `mistake-service`를 씀).
튜터·평가·메모리 서비스도 연습의 문제 접근과 풀이 보기에 기댑니다.
그래서 2b는 아래를 한 번에 옮깁니다. 나눠 옮기면 옮긴 쪽이 앱 코드를 import해야 해서 순환이 생깁니다.

| 하위 경로 | 옮기는 파일 | 두 앱의 차이 |
|---|---|---|
| `content` | `db/content/repository.ts`, `services/curriculum/content-access.ts` | 템플릿 문제 읽기(JavaScript만), 편집 가능한 레슨 예제 찾기(JavaScript만, `lang` 판정), `leakFingerprints` 출처 |
| `learning` | `services/learning/*` 12개 | 프로젝트 진행률(JavaScript만, `planning-input`·`daily-plan-service`) |
| `practice` | `services/practice/*`(`engine`, `kit`, `exercise-service`, `attempt-service`, `practice-set-service`, `signals`, `views`, `weakness`, `solution-view`, `templates`, `code-draft-service`, `index`) | 실행 결과 얻는 방식(`attempt-service` 차이의 대부분), 템플릿 후보, 풀이 보기의 언어 유형 부분, 실행 계획 라우트와 "직접 써 보기"(JavaScript만) |
| `review` | `services/review/*`(`review-service`, `mistake-service`, `mastery-change-service`, `practice-review-service`) | 연습 돌아보기(JavaScript만, D-098), 템플릿 후보 |
| `tutor` | `ai/context-source.ts`, `ai/leak-guard.ts`, `services/tutor/*` 3개 | 없음 |
| `app` | `http/app.ts`, `http/routes/{curriculum,learning,exercises,practice,tutor,drafts}.ts`와 나머지 학습층 라우트 | 언어별 라우트(JavaScript `project`·`/sandbox`, Go `/go`), 보안의 추가 허용 호스트 |
| `test-clock` | `services/test-clock.ts`(E2E용 시계) | 없음 |

앱에 남는 것:

- `main.ts`, `config/app.ts`, `version.ts`
- 튜터 프로필(`ai/tutor-profile.ts`). 이미 `@proginone/ai`의 `AiRunner`에 넘기는 값이라 2b에서 따로 주입할 것이 없습니다.
- 언어 묶음(아래 `LanguageKit`)을 만드는 코드와 언어별 서비스·라우트: JavaScript `project-service`·`runner.ts`, Go `go-service`·`routes/go.ts`
- 언어 유형을 쓰는 앱 통합 테스트(콘텐츠 픽스처, 답안 도우미)

#### 언어 주입: `LanguageKit`

학습층의 서비스와 앱 구성은 언어 묶음 하나를 받습니다.

```ts
interface LanguageKit<Run, Plan> {
  /** 언어 저장소의 `createExerciseRegistry` 결과(D-096). */
  registry: ExerciseRegistry<Plan>;
  /** 코드 문제의 실행 결과를 얻는 방식. 유형별로 고를 수도 있습니다. */
  runSource: RunSources<Run, Plan>;
  /** 공통 3종(선택형) 밖의 유형에 대한 풀이·답안 보기. 모르는 유형은 `undefined`. */
  solutionView?: (typeId: string, spec: unknown) => SolutionView | undefined;
  answerView?: (typeId: string, spec: unknown, answer: unknown) => AnswerView | undefined;
  /** 코드 초안을 저장하는 문제 유형과 레슨 예제. */
  drafts: {
    exerciseTypes: readonly string[];
    isEditableExample: (props: Readonly<Record<string, unknown>>) => boolean;
  };
}

type RunSource<Run, Plan> =
  // JavaScript: 브라우저 샌드박스가 실행하고 클라이언트가 결과를 보냄. 서버는 검증만 함.
  | { kind: 'client'; store: (run: Run) => RunResultJson; statusOf: (run: Run) => string }
  // Go: 서버가 채점할 때 실행함(G-003). 결과는 저장하지 않음.
  | { kind: 'server'; runner?: CodeRunner<Plan, Run> };

// 한 앱이 유형마다 다르게 실행할 때(React는 브라우저, Next.js는 서버).
type RunSources<Run, Plan> =
  | RunSource<Run, Plan>
  | { resolve(typeId: string, spec: unknown): RunSource<Run, Plan> };

interface CodeRunner<Plan, Run> {
  runPlan(plan: Plan): Promise<Run>;
}
```

- **레지스트리**: 학습층이 쓰는 문제 함수(`getExerciseType`, `parseSpec`, `parseAnswer`, `redactSpec`, `gradeSubmission`, `buildRunPlan`, `isWritingExercise`, `leakFingerprints`)는 모두 `ExerciseRegistry`에 이미 있습니다. 언어와 무관한 함수(`exerciseOriginOf`, `variantGroupKey`, `parseVariantId`, `seedFromString`, `normalizeLeakText`, `instantiateVariant`, `ExerciseKitError`)는 `@proginone/exercise-core`에서 직접 가져옵니다.
- **실행 방식**: `POST /attempts`는 한 경로로 합칩니다(`submitGraded`).
  - `client`: 요청의 `runResult`를 레지스트리의 `parseRun`으로 검증해 채점하고, `store`로 줄여 저장합니다. 실행 계획 라우트(`POST /exercises/:id/run-plan`)를 엽니다.
  - `server`: 요청에 `runResult`가 있으면 400입니다. 실행이 필요한 문제면 `buildRunPlan` → `runner.runPlan` 결과로 채점하고, `runner`가 없으면 409 `EXERCISE_NOT_RUNNABLE`(`go-unavailable`)입니다. 실행 결과는 저장하지 않습니다.
  - **유형별 실행**: 앱이 한 방식만 쓰면 `RunSource`를, 브라우저와 서버 실행을 섞으면 `{ resolve(typeId, spec) }`을 `runSource`에 둡니다. 서버는 검증한 전체 spec을, 웹은 공개 spec을 넘깁니다. 고른 값이 채점·저장·실행 계획 라우트에 모두 적용되고, resolver가 있으면 실행 계획 라우트를 열되 `server` 유형은 409입니다.
  - "직접 써 보기"(`POST /exercises/:id/try-attempts`, D-091)도 같은 방식으로 실행 결과를 얻습니다. 그래서 요청의 `runResult`는 선택 항목이 됩니다(`server`는 보내지 않음). 지금은 JavaScript만 콘텐츠가 있습니다.
- **풀이 보기**: `solution-view.ts`의 선택형 3종(`mcq_single`, `mcq_multi`, `true_false`)은 공통으로 두고, 나머지 유형은 `solutionView`·`answerView`로 앱이 줍니다. 지금 Go 앱은 코드 유형의 풀이 보기가 비어 있어 "정답 보기"에 아무것도 나오지 않습니다. Go 전환 뒤 Go 저장소의 별도 PR에서 Go 유형의 풀이 보기를 넣습니다.
- **코드 초안**: 서비스·라우트·저장 함수는 공통입니다. 어떤 문제와 예제가 초안을 갖는지만 `drafts`로 받습니다. JavaScript는 `implement_function`·`fix_bug`·`web_task`와 `lang`이 `js`·`html`·`web`인 예제, Go는 `implement_function`·`fix_bug`와 `lang: go` 예제입니다.

#### 언어와 무관한 JavaScript 기능은 공통으로

- **템플릿 문제**(D-057): 엔진은 `exercise-core`에, content.db 표는 `content-schema`에 이미 있습니다. 읽기(`listTemplates`, 변형 풀기)와 연습 세트 후보(`templates.ts`)를 공통으로 옮깁니다. Go content.db에는 템플릿이 없으므로 후보가 비어 있고, 동작은 지금과 같습니다.
- **코드 초안**: 위와 같습니다. Go 앱은 서버 쪽을 바로 받고, 웹의 예제 초안 저장은 2b 전환 뒤 Go 저장소에서 따로 붙입니다.
- **연습 돌아보기**(D-098): 서비스와 `GET /practice-sets/:id/review`를 공통으로 옮깁니다. Go 웹 화면은 3단계(web-kit) 또는 그 전에 Go 저장소에서 붙입니다.

#### 언어별 확장

```ts
interface AppExtensions {
  /** `/api/v1` 아래에 더할 라우트(JavaScript `project`, Go `/go`). */
  apiRoutes?: (api: Hono<AppEnv>) => void;
  /** API 밖의 라우트(JavaScript `/sandbox`). */
  rootRoutes?: (app: Hono<AppEnv>) => void;
  /** 보안 미들웨어의 추가 허용 호스트(2a의 `extraHosts`). */
  extraHosts?: readonly ExtraHost[];
}
```

- 프로젝트(D-048)는 JavaScript의 웹 과제와 묶여 있어 프로젝트 서비스와 라우트는 JavaScript 앱에 남깁니다. 프로젝트 레슨을 연습 세트에서 빼는 규칙과 일일 계획의 진행률 계산은 공통 표(content.db의 프로젝트 문제, user.db의 프로젝트 시도)만 읽으므로 공통으로 옮깁니다.
- 학습층 서비스 묶음(`createPracticeServices`)은 앱이 만들어 `createApp`에 넘깁니다. 앱은 같은 묶음을 언어별 서비스(예: JavaScript `ProjectService`)에 넘길 수 있습니다.

#### 테스트

- 패키지 테스트는 언어 유형 없이 돌립니다. 공통 3종과 가짜 코드 유형 하나를 등록한 시험용 레지스트리, 그리고 두 `RunSource`를 모두 쓰는 시험용 콘텐츠 픽스처를 패키지의 `src/test`에 둡니다(배포하지 않음). 앱은 자기 언어의 픽스처로 앱 통합 테스트용 도우미를 따로 둡니다.
- 언어 유형을 쓰는 테스트(풀이 보기, 실행 결과 저장, 코드 채점 흐름)는 각 앱에 남깁니다.

#### 패키지 규칙

- 2a와 같은 패키지 `@proginone/server-kit`에 하위 경로로 더합니다. 의존에 `drizzle-orm`(content.db 읽기), `@proginone/content-schema`, `@proginone/learning-engine`이 더해집니다.
- 릴리스는 minor `0.5.0`입니다.
- 2b 작업 중에는 두 앱이 위 표의 파일을 바꾸지 않습니다. 바꿔야 하면 core PR에 함께 넣습니다.

### 3단계: 웹

2026-11-30 두 앱의 `apps/web/src`를 다시 비교했습니다(JavaScript `develop`, Go `develop`).
두 앱 모두 약 28,000줄이고, 같은 경로 파일 중 91개(약 10,200줄)가 바이트까지 같습니다.
나머지 63개 중 약 45개는 12줄 이하가 다릅니다. 차이는 대부분 다음 네 가지입니다.

- 주석의 결정 번호 표기(`D-063`/`JS D-063`)
- 앱 이름("ProgInOne"/"ProgInOne Go"): 머리글, 문서 제목, 서버 꺼짐 안내, 백업 안내
- 문제 렌더러를 가져오는 곳: JavaScript는 저장소 패키지 `@proginone/exercise-kit-ui`, Go는 앱 안의 `features/practice/exercise.tsx`
- 과정 언어 표기(`html`·`css`·`javascript`/`go`)

한쪽에만 있는 것은 이렇습니다.

- JavaScript: 프로젝트 화면, 러너(샌드박스 iframe), 직접 써 보기(`TryIt`), 웹 과제 미리보기
- Go: `features/go/`(툴체인·실행·gofmt API, Go 에디터 언어, 실행 결과 표시), 설정 > Go 실행 환경

크게 갈라진 파일은 `PracticeItem.tsx`(757/613줄)와 `RunnableExampleBlock.tsx`(311/289줄)입니다.
앞의 것은 실행 방식(브라우저 실행 결과를 함께 보냄 / 서버가 실행) 때문이고, 뒤의 것은 실행기 자체가 다르기 때문입니다.

#### 3a와 3b로 나눔

2단계처럼 기반층과 화면을 나눠 옮깁니다. 화면은 기반층(API 조회, 초안 저장, lib)을 import하므로 기반층을 먼저 옮겨야 순환이 생기지 않습니다.

| 하위 경로 | 3a에 옮기는 것 | 두 앱의 차이 |
|---|---|---|
| `api` | `api/client.ts`, `api/sse.ts`, `api/queries.ts`의 공통 조회·변경 | JavaScript의 실행 계획·직접 써 보기·프로젝트 조회, Go의 `/go` API는 앱에 남김 |
| `lib` | `lib/*`(형식, 패널 상태, 클라이언트 오류 보고 등) | 없음 |
| `drafts` | `features/drafts/*`(브라우저·서버 초안, 저장 훅) | 답안↔파일 변환(JavaScript `{files}`, Go `{code}`↔`main.go`), JavaScript v0.3 옛 초안 읽기 |
| `shell` | 앱 정체성(`WebKitProvider`), 오류 화면(`AppError`), 조회 상태(`QueryState`), 경로 알림(`RouteAnnouncer`), 로고, 테마 동기화, 레이아웃 클래스 | 앱 이름 |
| `styles` | `app/*.css` 중 두 앱이 같은 파일(`shell`, `dashboard`, `learning`, `review`, `tutor`, `lesson`) | `practice.css`의 JavaScript 전용 블록(작업대 나누기, `.lesson-try*`, `.project-*`)은 JavaScript에 남김 |

2026-11-30 3a를 구현하며 아래를 고쳤습니다.

- 앱 머리글(`AppHeader`)과 단축키 도움말은 3b로 미룹니다. 머리글이 AI 상태 표시·오늘 목표·테마 전환 같은 화면 조각을 가져오고, 단축키 도움말은 앱의 단축키 항목을 받아야 하기 때문입니다. 서버 꺼짐 안내는 따로 된 컴포넌트가 아니라 화면 문구라서 3b 화면과 함께 옮깁니다.
- 공통 CSS는 components 층이 아니라 지금처럼 층 없이 가져옵니다(아래 "스타일").
- `@tanstack/react-query`는 peer 의존입니다(아래 "패키지 규칙").

3b는 화면입니다. 대시보드, 복습(오답 노트·돌아보기), 개념, 목표, 설정, 데이터, AI 설정, 튜터, 연습, 레슨 읽기, 단원 평가를 옮깁니다.
3a를 옮긴 뒤 두 앱의 화면 차이를 다시 비교해 아래 "3b 개정"에서 세부를 정했습니다.

#### 3b 개정: 다시 비교한 결과와 나누는 방식

2026-11-30 3a를 옮긴 두 앱(JavaScript `develop`, Go `develop`)의 `apps/web/src`를 다시 비교했습니다.
화면 쪽(`features/*`, `routes/*`, `app/AppHeader.tsx`)은 테스트를 빼고 약 14,000줄이고, 테스트가 아닌 같은 파일이 61개(약 6,700줄)입니다.
나머지 차이는 다섯 갈래입니다.

| 갈래 | 예 | 받는 곳 |
|---|---|---|
| 앱 이름이 든 문구 | 머리글 로고 라벨, 서버에 연결할 수 없다는 대시보드 안내, 백업 폴더 안내 | `useAppIdentity().displayName` |
| 언어 표기 | 코드 블록 강조 언어(`Markdown`, `parts`), 과정 목록 언어 이름, 참고 문서 이름("MDN 문서"/"참고 문서") | `WebLanguageKit.codeLanguage`, `texts` |
| 문제 유형 | 유형 이름, 코드 유형, 본문 안 이해도 확인 유형, 렌더러가 코드를 직접 보여 주는 유형 | `WebLanguageKit.exercises` |
| 실행 방식 | JavaScript `PracticeItem`의 실행 계획 → 러너 실행 → 결과 보내기, 웹 과제 미리보기, 튜터에 보내는 실행 결과 | `WebLanguageKit.run`(단일 값 또는 유형별 resolver, `client`와 서버 미리보기 런타임에서 `useItemRuntime`) |
| 언어별 문구·항목 | 레슨 단계 이름("직접 해 보기"/"예제 따라가기"), 해설 절 이름, 자동 완성·작업대 테마 설명, 단축키 항목, 설정 메뉴 항목 | `texts`, 확장 지점 |

`practice`는 개념·복습·평가·튜터가 모두 가져오는 허브입니다(유형 이름, `Markdown`, 채점 결과 표시).
그래서 화면을 아래에서 위로 세 번에 나눠 옮깁니다. 각 단계는 앞 단계만 가져옵니다.

| 단계 | 옮기는 것 | 대략 |
|---|---|---|
| 3b-1 | `WebLanguageProvider`와 `WebLanguageKit`, 연습 공통 조각(`model`의 유형 이름 조회, `Markdown`, `parts`, `useActiveTime`), 숙련도·과정 진도·활동 시간, 목표, 설정(테마 전환 포함), 단축키 도움말, AI 설정·상태 표시, 데이터, 앱 머리글 | 4,000줄 |
| 3b-2 | 대시보드, 개념, 복습(오답 노트·약점·진도), 단원 평가, 튜터, 온보딩, 과정 화면 | 6,100줄 |
| 3b-3 | 연습 세트와 문제(`PracticeSession`, `PracticeItem`, 돌아보기), 레슨 읽기(`LessonBody`, 이해도 확인 슬롯), `learn/$lessonId` 본문 | 3,800줄 |

각 단계는 3a처럼 core PR → `next` → 두 앱 전환 → 정식 minor 릴리스(`0.7.0`, `0.8.0`, `0.9.0`)로 끝냅니다. 한 단계 동안만 그 단계의 파일을 앱에서 고치지 않으면 됩니다.

정해야 할 동작 차이는 두 가지입니다.

- **코드 문제의 확신도**: JavaScript는 테스트로 채점하는 코드 문제에서 첫 제출에만 확신도를 묻고, Go는 매번 묻습니다. JavaScript의 규칙(코드 유형은 첫 제출만)을 공통으로 씁니다. 다시 제출할 때마다 묻는 것은 같은 문제를 고쳐 가는 중이라 의미가 약하기 때문입니다. Go에는 동작 변경입니다.
- **실패 안내 문구**: "실행 환경 문제로 이번 제출은 기록하지 않았어요"(JavaScript)와 "이번 제출은 기록하지 않았어요"(Go)는 실행 방식에서 갈립니다. 그 문제의 `run.kind`가 `client`일 때만 "실행 환경" 문구를 씁니다(유형별 resolver면 문제마다 다름).

"작성형" 배지(`view.writing`)는 공통 API 값이라 공통으로 둡니다. Go 콘텐츠에는 아직 없습니다.

2026-11-30 3b-1을 구현하며 아래를 정했습니다.

- `WebLanguageKit`은 단계마다 그 단계 화면이 쓰는 항목만 더합니다. 3b-1은 `exercises.typeLabels`, `run.kind`, `codeLanguage.keyOf`·`fenceKey`, `texts`입니다. 아래 인터페이스는 3b-3까지 모은 모양입니다.
- Markdown 코드 울타리는 집합(`fenceLangs`) 대신 `fenceKey(lang)`로 받습니다. `javascript`→`js`, `golang`→`go`처럼 별칭을 언어가 정하기 때문입니다.
- 단축키 도움말의 "코드 에디터" 묶음(⇧⌥F 포맷, Esc 다음 Tab)은 공통 `CodeEditor`의 기능이라 공통입니다. 앱 항목은 `shortcutItems`로 같은 제목의 묶음 끝에 붙습니다.
- 앱 설정 메뉴 항목(`settingsMenu`)은 "AI" 다음에 놓입니다.

2026-12-04 3b-2를 구현하며 아래를 정했습니다(사용자 승인).

- 라우트 값(경로 인자, 검색값)은 라우트 파일이 화면에 props로 넘깁니다. 화면이 라우터 훅을 `strict: false`로 직접 읽으면 타입이 느슨해지고 경로 이름이 바뀌어도 잡히지 않기 때문입니다. 검색값 검사(`validateMistakeSearch`, `validateOnboardingSearch`)와 첫 실행 온보딩으로 보내기(`dashboardBeforeLoad`)는 web-kit이 `screens/route-options`로 내보내고 라우트가 그대로 씁니다. 라우트 코드 분할은 라우트 옵션을 첫 화면 번들에 남기고 화면만 지연 로드하므로, 옵션 함수는 화면 모듈과 따로 둡니다(같이 두면 화면 전체가 첫 화면 번들에 들어감).
- 튜터는 계획대로 3b-2에서 옮깁니다. 튜터를 쓰는 화면은 모두 3b-3이라, web-kit은 튜터 범위만 정해 두는 시험 화면(`/tutor`)에서 서랍 자체를 테스트합니다. 연습 화면을 거쳐야 하는 테스트(AI 힌트, 오답 AI 설명, 단원 평가 진행)는 3b-3까지 앱에 둡니다.
- 과정 목록의 언어 이름은 `codeLanguage.courseLabels`, 개념 상세의 참고 문서 링크 문구는 `texts.referenceDocs`, 대시보드의 서버 연결 안내는 `displayName`에서 옵니다. 두 앱 모두 화면에서 달라지는 것은 없습니다.
- `review/session/$setId`는 연습 세트 화면을 쓰므로 3b-3까지 앱에 둡니다.

2026-12-07 3b-3을 구현하며 아래를 정했습니다(사용자 승인: core PR 하나, minor 하나).

- 학습 화면은 `LessonScreen({ lessonId, search })`, 복습 세트는 `ReviewSessionScreen({ setId, search })`이고, 검색값 검사는 `validateLearnSearch`·`validateSessionSearch`(`screens/route-options`)입니다. 화면 안의 이동(세트 열기, 문제 번호)은 3b-2의 화면들처럼 화면이 직접 합니다.
- `useItemRuntime`은 매 렌더에 문제·현재 답·채점 여부·제출 중 여부와 오류 표시 함수(`onError`, `clearError`)를 받습니다. 실행 방식은 앱이 도는 동안 바뀌지 않으므로 훅을 늘 부르거나 늘 부르지 않습니다. 렌더러 밑 실행 문구(`note`)와 "채점 없이 실행" 단축키(`onRunShortcut`)도 런타임이 줍니다.
- 튜터에 코드를 보내는 것은 계획대로 `client`일 때만이었습니다. Go 코드 문제가 튜터 대화에 코드를 보내지 못하는 문제는 3b-3 뒤에 따로 고쳤습니다(2026-12-07, 사용자 승인): 코드 유형이면 실행 방식과 상관없이 `currentCode`를 보냅니다. `server`는 `exercises.draftFiles(answer)`에서 만들고, 마지막 실행(`lastRunResult`)은 지금처럼 `client`만 보냅니다. AI 설정의 "AI에 보내는 정보"도 `server`에서는 "코드 문제의 내 코드"를 적습니다.
- 연습 오류 문구도 실행 방식에서 갈립니다: `client`는 "실행 환경을 준비하지 못했어요", `server`는 "요청을 처리하지 못했어요".
- 레슨 다이어그램(`LessonDiagram`, Mermaid → DOMPurify)은 두 앱이 같아 공통입니다. 그래서 web-kit 의존에 `mermaid`와 `dompurify`가 들어왔고, Mermaid는 처음 쓸 때 불러옵니다.
- 레슨 단계 "직접 해 보기"/"예제 따라가기"와 해설 절 "실행 결과 해설"/"단계별 해설"은 `texts.stepTry`·`sectionWalkthrough`입니다(기본값은 Go 문구).
- 실습 모드 대체는 `practiceModeOverride(lesson, setId)`입니다. 머리글과 튜터는 web-kit이 그대로 그리고, 앱은 본문만 줍니다.
- 앱의 `practice.css` 중 두 앱이 같은 부분(연습 세트·요약·돌아보기·재학습·단원 평가·본문 확인 문제)은 `styles/practice.css`로 옮깁니다. JavaScript의 작업대 나누기·직접 써 보기·프로젝트 CSS는 앱에 남습니다.
- 패키지 테스트에는 가상의 코드 유형(`demo_code`)과 브라우저 실행 시험 언어를 두어, 초안·확신도 규칙·`client` 실행을 언어 없이 테스트합니다.

2026-12-09 웹 분리 뒤 두 앱을 다시 비교하다가, 3b-1에서 AI 상태 표시·AI 설정과 함께 옮겼어야 할 `app/ai.css`가 두 앱에 복사본으로 남은 것을 찾았습니다. web-kit `styles/ai.css`로 옮겼습니다. 두 앱 모두 쓰지 않던 `.ai-usage__notes`(JavaScript 사본에만 있음)는 옮기지 않았습니다.

#### 라우트는 앱에 남김

두 앱은 TanStack Router의 파일 라우트를 씁니다. Vite 플러그인이 앱의 `src/routes`만 읽어 `routeTree.gen.ts`를 만들므로, 라우트 파일은 패키지로 옮길 수 없습니다.

- 라우트 파일은 앱에 두고, 본문은 web-kit의 화면 컴포넌트를 부르는 얇은 파일로 줄입니다(예: `routes/review/index.tsx` → `<ReviewHub />`).
- 화면 안의 `<Link to="…">`는 앱의 `Register` 선언을 볼 수 없어 경로 타입 검사가 느슨해집니다. 그래서 web-kit은 자기가 쓰는 경로 목록(`WEB_KIT_ROUTES`)을 내보내고, 각 앱은 그 경로가 모두 자기 라우트 트리에 있는지 테스트로 확인합니다.
- 큰 라우트 본문(`learn/$lessonId.tsx`, `onboarding.tsx`, `courses/$courseId.tsx`)은 화면 컴포넌트로 옮기고, 언어별 부분(JavaScript의 프로젝트 모드)은 주입 지점으로 받습니다.

#### 언어 주입: `WebLanguageKit`

화면은 언어 묶음 하나를 React 컨텍스트(`<WebLanguageProvider kit={…}>`)로 받습니다. 서버의 `LanguageKit`과 짝을 이룹니다.

```ts
interface WebLanguageKit {
  /** 문제 렌더러 묶음(D-096·D-097의 언어 저장소 렌더러). */
  exercises: {
    parsePublicSpec(typeId: string, spec: unknown): RenderableExercise | null;
    initialAnswer(exercise: RenderableExercise): unknown;
    isAnswerReady(exercise: RenderableExercise, answer: unknown): boolean;
    notReadyReason(exercise: RenderableExercise): string;
    /** 공통 props(문제, 답, onChange, disabled, 채점 결과, 저장 상태)에 `useItemRuntime`의 props를 더해 받음. */
    Renderer: ComponentType<KitRendererProps>;
    /** 유형 이름(오답 노트, 돌아보기, 문제 머리, 평가 결과). */
    typeLabels: Readonly<Record<string, string>>;
    /** 에디터에서 푸는 유형: 초안 저장, 확신도 규칙(첫 제출만). */
    codeTypes: ReadonlySet<string>;
    /** 레슨 본문 안 이해도 확인에 쓰는 유형. */
    inlineTypes: ReadonlySet<string>;
    /** 렌더러가 문제 코드를 직접 보여 주는 유형(공통 코드 블록을 그리지 않음). */
    codeInSpec: ReadonlySet<string>;
    /** 채점 체크 문구(`FeedbackBanner`의 `checkLabels`). */
    checkLabels?: CheckLabels;
    /** 초안 파일 ↔ 답안. */
    draftFiles(answer: unknown): CodeDraftFile[] | null;
    answerFromDraft(files: readonly CodeDraftFile[]): unknown;
    /** 앱이 옛 형식으로 저장한 초안(가장 오래된 후보). */
    loadLegacyDraft?(key: { setId: string; itemId: string }): DraftSnapshot | null;
  };
  /** 코드 문제의 실행 방식. 서버 `RunSources`와 같은 값(또는 유형별 resolver)이어야 합니다. */
  run: WebRunSources;
  // type WebRun =
  //   | { kind: 'client'; useItemRuntime: (item: ItemRuntimeInput) => ItemRuntime }
  //   | { kind: 'server'; useItemRuntime?: (item: ItemRuntimeInput) => ItemRuntime };
  // type WebRunSources = WebRun | { resolve(typeId: string, spec: unknown): WebRun };
  /** 코드 문제의 배치(JavaScript 작업대 나누기). 없으면 한 열. */
  CodeItemLayout?: ComponentType<{ typeId: string; problem: ReactNode; work: ReactNode }>;
  /** 레슨 MDX의 언어별 컴포넌트(`RunnableExample`, `TryIt`, `MdnLink`). */
  lessonComponents: Readonly<Record<string, ComponentType<LessonComponentProps>>>;
  /** 코드 블록·과정 목록의 언어 표기. */
  codeLanguage: {
    keyOf(courseLang: string | null, code: string): string | null;
    fenceKey(lang: string): string | null;
    courseLabels: Readonly<Record<string, string>>;
  };
  /** 언어에 따라 다른 문구. 빠진 항목은 web-kit 기본 문구. */
  texts?: Partial<WebKitTexts>;
}

/** `client` 실행: 문제 하나의 러너 상태. */
interface ItemRuntime {
  /** 렌더러에 그대로 넘길 props(실행·멈춤 버튼, 실행 결과, 미리보기). */
  rendererProps: Readonly<Record<string, unknown>>;
  /** 채점 요청 직전: 답안을 실행해 시도 본문에 더할 값(`runResult`). */
  beforeSubmit(answer: unknown): Promise<{ runResult?: unknown }>;
  afterGraded?(): void;
  reset(): void;
  /** 렌더러 아래의 실행 상태 문구. */
  note: string | null;
  /** "채점 없이 실행" 단축키. 실행할 수 없는 문제는 없음. */
  onRunShortcut?: () => void;
  /** 튜터에 보낼 내 코드·마지막 실행 결과(채점한 뒤면 실패한 공개 체크 포함). */
  tutor: {
    code(): TutorCodeFiles | null;
    run(checks: readonly RuntimeCheck[] | null): TutorRunSummary | null;
    hasRun: boolean;
  };
}
```

- **렌더러 묶음**: JavaScript는 `@proginone/exercise-kit-ui`에서, Go는 앱 안의 렌더러에서 묶음을 만듭니다. 묶음이 앱에서 오므로 Go 렌더러를 패키지로 옮길 필요는 없습니다.
- **실행 방식**: `client`는 지금 JavaScript `PracticeItem`의 실행 계획 받기 → 러너 실행 → 실행 결과를 답과 함께 보내기를 `useItemRuntime`으로 넘깁니다. 웹 과제 미리보기와 예측 문제의 "실제로 실행해 보기"도 `rendererProps`로 갑니다. `server`는 런타임 훅이 없고, 렌더러가 필요한 실행(Go "실행" 버튼)을 스스로 합니다. 튜터에 보내는 실행 결과와 AI 설정의 "내 코드와 마지막 실행 결과" 안내는 `client`일 때만 있습니다. 코드 문제의 코드는 두 방식 모두 보냅니다(위 3b-3 구현 메모).
- **레슨 MDX**: 공통 컴포넌트(`Section`, `Pitfall`, `CompareTable`, `InlineExercise` 등)는 web-kit이 그리고, 이름이 `lessonComponents`에 있으면 그 컴포넌트를 씁니다. 언어 컴포넌트는 MDX props와 레슨 컨텍스트(레슨 ID, 예제 초안, 예측 건너뛰기 허용 여부)를 받습니다. 예측 후 실행 설정(`lesson.predictFirst`)은 web-kit이 읽어 컨텍스트로 넘깁니다.
- **앱 정체성**: 앱 이름은 `<WebKitProvider identity={{ displayName: 'ProgInOne Go' }}>`로 받습니다. 서버 `AppIdentity`의 `displayName`과 같은 값입니다.

#### 언어별 확장

확장은 `WebLanguageKit`과 함께 `<WebLanguageProvider extensions={…}>`로 받습니다.

- **설정**: 설정 메뉴의 추가 항목(Go "Go 실행 환경")은 `settingsMenu`로 넘기고, 그 화면의 라우트 파일은 앱에 둡니다. "자동 완성"은 두 앱 모두 있으므로 공통이고, 설명 문구만 `texts`입니다.
- **단축키 도움말**: 공통 항목에 앱의 `shortcutGroups`(JavaScript 예제 실행·코드 실행·포맷·Parsons 키)를 더합니다.
- **연습 모드 대체**: `learn/$lessonId`의 연습 모드를 앱이 대신 그릴 수 있게 `practiceModeOverride(lesson)`를 둡니다(JavaScript 프로젝트 단원). `null`이면 공통 연습 세트입니다.
- **언어별 화면**: 프로젝트(JavaScript), 설정 > Go 실행 환경(Go), 직접 써 보기(JavaScript `TryItSlot`), 실행 예제(두 앱의 `RunnableExampleBlock`)는 앱에 남깁니다.

#### 스타일

- 공통 화면의 CSS는 web-kit의 CSS 파일(`styles/*.css`)로 내보내고, 앱의 `main.tsx`가 지금처럼 층 없이 가져옵니다. 이 파일들은 처음부터 층 밖에 두어 Tailwind 유틸리티보다 우선했으므로, components 층에 넣으면 우선순위가 바뀝니다(`ui`·`exercise-ui` CSS는 처음부터 components 층).
- 앱 화면은 Tailwind 유틸리티 클래스를 많이 씁니다. 지금 core 패키지는 유틸리티 없이 자기 CSS만 써서 문제가 없었지만, web-kit의 컴포넌트는 유틸리티를 그대로 옮깁니다. 그래서 앱의 `tailwind.css`에 `@source`로 web-kit의 배포 파일을 읽게 합니다. 3a에서 실제로 클래스가 빠지지 않는지 빌드 결과로 확인합니다.

#### 테스트

- 패키지 테스트는 언어 유형 없이 돌립니다. 선택형 3종만 그리는 시험용 `WebLanguageKit`과 시험용 라우트 트리를 `src/test`에 둡니다(배포하지 않음).
- 앱은 자기 `render-app.tsx`(자기 라우트 트리)와 픽스처를 유지하고, 언어 유형과 언어별 화면 테스트를 둡니다.
- 화면 테스트는 언어와 무관한 것을 web-kit으로 옮깁니다. 두 앱의 픽스처(`practice-fixtures`, `learning-fixtures`)는 문제 유형과 과정 이름만 다르므로, web-kit은 선택형만 쓰는 픽스처를 두고 앱은 언어 유형이 들어간 경우만 테스트합니다.

#### 패키지 규칙

- 새 패키지 `@proginone/web-kit`, 하위 경로 `exports`만 둡니다(`@proginone/web-kit/api` 등).
- 의존: `@proginone/ui`, `@proginone/shared`, `zod`(3b에서 `@proginone/exercise-ui`를 더함). `react`, `react-dom`, `@tanstack/react-query`, `@tanstack/react-router`는 앱과 한 벌이어야 하므로 peer로 둡니다. 쿼리 캐시와 라우터 컨텍스트는 사본이 둘이면 서로 보이지 않습니다.
- 릴리스는 3a가 minor `0.6.0`, 3b-1·3b-2·3b-3이 각각 그다음 minor입니다.
- 각 단계 작업 중에는 두 앱이 옮기는 파일을 바꾸지 않습니다. 바꿔야 하면 core PR에 함께 넣습니다.

#### 검토한 대안

- **라우트 트리를 패키지가 코드로 만들기**(코드 기반 라우트 함수 내보내기): 경로 타입이 정확해지지만, 두 앱 모두 파일 라우트와 자동 코드 분할을 버려야 하고 앱별 라우트를 끼우는 방식이 복잡해집니다. 고르지 않습니다.
- **Go 렌더러를 Go 저장소 패키지로 옮겨 JavaScript와 모양 맞추기**: 묶음을 앱에서 넘기는 한 위치는 상관없으므로 3단계의 조건으로 두지 않습니다. 필요해지면 Go 저장소에서 따로 정합니다.
- **화면 하나씩 옮기기**: PR은 작아지지만, 화면이 공유하는 조회·초안·lib를 옮길 때마다 앱 import가 얽힙니다. 기반층을 먼저(3a) 옮깁니다.

### 4단계: 콘텐츠 도구

2026-12-09 웹 분리(3b)를 마친 뒤 두 저장소(JavaScript `develop`, Go `develop`)를 다시 비교했습니다.
웹과 서버에 남은 같은 파일은 앱에 있어야 하는 라우트 파일과 몇 줄짜리 차이뿐이었습니다(그때 찾은 `ai.css` 사본은 web-kit으로 옮김).
가장 큰 중복은 콘텐츠 도구 `tools/content-cli`입니다. 테스트를 빼면 JavaScript 4,600줄, Go 2,900줄이고, 같은 경로 파일이 20개입니다.

| 갈래 | 파일 | 두 앱의 차이 |
|---|---|---|
| 거의 같음 | `load`, `aliases`, `diagram`(+`diagram-worker`), `hash`, `naming`, `diagnostics`, `expectations`, `mdx` | 결정 번호 표기, 언어 스키마 이름, MDX 컴포넌트 목록, 예측 기대값 해시에 넣는 필드 |
| 뼈대는 같고 규칙이 다름 | `check`, `build` | JavaScript만 CSS 과정 유형 제한, 직접 써 보기(`TryIt`), 프로젝트 단원 규칙, 템플릿·분량 검사가 있음. Go는 그 자리에서 "아직 지원하지 않음" 오류 |
| JavaScript에만 있음 | `templates`, `quantity`, `report`, `verify/*` | 템플릿은 지금 `javascript` 과정만, 분량 규칙은 JavaScript·HTML/CSS 기준 |
| 언어마다 다름 | `schema`, `kit`, `run-check`, `cli` | 과정 언어, 개념 참고 문서(MDN/go.dev), 실행 검증(브라우저 러너/Go 툴체인) |

`content.db`의 테이블 정의는 이미 `content-schema/db`에 있지만, 그 테이블을 채우는 코드(`build.ts`)는 두 벌입니다.
서버(`server-kit`)가 읽는 DB를 두 도구가 따로 만들고 있어 어긋날 위험이 가장 큰 곳입니다.
그리고 JavaScript에 생긴 템플릿·분량·보고서 기능이 Go에 들어가려면 다시 복사해야 합니다.

2026-12-09 사용자가 아래 방향을 승인했고, 2026-12-10 실행 검증 순서 공통화를 더했습니다.

#### 새 패키지 `@proginone/content-kit`

- Node 전용 라이브러리입니다. 읽기(`load`), 검사(`check`), `content.db` 빌드(`build`), 실행 기대값 저장소(`expectations`), 공개 slug 별칭(`aliases`), MDX 파싱(`mdx`), 다이어그램 검사(`diagram`), 진단(`diagnostics`), 해시·이름 규칙, 실행 검증 순서(항목 수집 → 동시 실행 → 기대값 쓰기 → 재검사, `--frozen`), 템플릿·분량·보고서 엔진을 둡니다.
- 각 앱의 `tools/content-cli`는 CLI 진입점(`cli.ts`), 언어 묶음, 실행기(JavaScript의 헤드리스 Chromium 러너와 `verify/*`, Go 툴체인 실행)만 남는 얇은 도구가 됩니다. 명령과 옵션, `pnpm content:*` 스크립트는 그대로입니다.
- `content-schema`에 넣지 않습니다. 서버도 `content-schema`를 쓰므로 unified·mermaid·jsdom·better-sqlite3가 서버 의존에 딸려 갑니다.
- CLI 실행 파일까지 core에 두고 설정 파일로 언어를 끼우는 방식도 고르지 않습니다. 실행기(브라우저/Go)가 앱의 패키지에 묶여 있어서 끼우는 방식이 복잡해집니다.

#### 언어 주입: `ContentLanguageKit`

2b의 `LanguageKit`, 3단계의 `WebLanguageKit`처럼 언어가 정하는 것만 받습니다.

| 항목 | 내용 | JavaScript | Go |
|---|---|---|---|
| `courseLanguages` | 과정 `language` 값 | `html`, `css`, `javascript` | `go` |
| `concept` | 개념 스키마 확장과 참고 문서 주소(`docUrlOf`) | `mdn` 경로 → MDN | `doc` 주소(go.dev, pkg.go.dev) |
| `mdxComponents` | 공통 컴포넌트(`InlineExercise`, `Diagram`, 절 컴포넌트 등)에 더하는 것, `RunnableExample` 속성, 컴포넌트별 참조 훅(컴파일된 MDX에서 무엇을 모아 검사할지) | `TryIt`(참조 문제), `ValueTrace`, `MdnLink`, `RunnableExample`(js·html·css·web; `src`·`concepts`·중복 id) | `RunnableExample`(go; `code`·`expectError`) |
| `usageAllows(usage, exercise)` | `usage: check`·`try`에 그 문제를 쓸 수 있는지 판정하는 함수(유형만이 아니라 spec도 봄) | check: 선택형, `fill_blank`(텍스트 모드만), `predict_output` / try: `web_task`·`implement_function`·`fix_bug` | check: 선택형 / try: 없음 |
| `exercises` | 문제 유형 검증·정답 가리기·유출 지문(지금의 `kit.ts`, 앱의 exercise-kit 레지스트리) | 같음 | 같음 |
| `expectationInput(spec)` | 예측 기대값 해시에 넣을 객체를 만드는 함수(기본값 포함). 템플릿 변형의 해시도 이것을 씀 | `{ v, lang: spec.lang ?? 'js', code, answerKind, expression, choices }` | `{ v, code, stdin, answerKind, choices }` |
| `verify` | 실행 검증 훅: 검증할 항목(문제·레슨 예제·템플릿 변형)을 받아 실행해 결과를 내는 함수. 실행기와 검증 사례는 앱이 가짐 | 헤드리스 Chromium 러너와 `verify/*` 검증 사례 | Go 툴체인 실행(빌드·실행·출력 비교) |
| `rules` | 언어 추가 검사(레슨·문제 단위 훅). 훅은 문제와 그 과정 언어, 단원과 컴파일된 MDX의 참조를 받음 | CSS 과정 유형 제한(문제·과정 언어), 직접 써 보기 규칙(단원·`TryIt` 참조), 프로젝트 단원 규칙(`web_task`·`milestones`·`focus`) | 없음 |
| `projectExerciseOf` | 프로젝트 단원의 프로젝트 문제(빌드 때 `usage: project`로 씀) | `web_task` 마일스톤 | 없음 |
| `templates` | 템플릿을 받는 과정 언어와 템플릿 엔진: 템플릿 읽기·변형 만들기·매개변수 공간 크기·표본 seed·엔진 오류(`parseTemplate`, `instantiateTemplate`, `paramSpaceSize`, `sampleSeeds`, `ExerciseKitError`)와 템플릿 유형 | `javascript`, JavaScript `@proginone/exercise-kit`의 엔진과 템플릿 유형 9개 | 없음 |
| `quantity` | 분량 규칙의 유형 분류, 과정 묶음, 묶음별 기준 범위와 위반 등급, 묶음별 예외, 평가 문항 범위, 보고서의 묶음 이름 | JavaScript·HTML/CSS 기준, markup의 `depth: core` 예외, JavaScript 평가 범위 | 없음 |

- 언어 묶음이 주지 않은 기능은 지금 Go처럼 그 콘텐츠를 오류로 막습니다. 예를 들어 `templates`가 없으면 `templates/` 폴더가 오류이고, `usageAllows`가 `usage: try`를 허용하지 않으면 그 문제가 오류입니다. 그래서 두 앱 모두 전환으로 검사 결과가 바뀌지 않습니다.
- "개념을 소개하는 단원에는 직접 써 보기가 하나 이상" 같은 직접 써 보기·프로젝트 규칙은 JavaScript 언어 묶음의 `rules`입니다. 공통으로 두면 Go 콘텐츠가 전환과 함께 오류를 냅니다.
- Go의 분량 기준과 Go 템플릿은 Go 저장소에서 따로 정하고, 정해지면 Go 언어 묶음에 `quantity`·`templates`를 더합니다.
- 프로젝트 단원의 공통 규칙(모듈마다 프로젝트 단원 하나)은 공통 검사에 둡니다. 프로젝트 문제가 무엇인지(`projectExerciseOf`)와 그 문제의 규칙은 언어 묶음이 정합니다.
- 템플릿 엔진과 템플릿 유형은 언어 저장소의 exercise-kit에 남습니다. content-kit은 템플릿의 개념·오개념 참조 검사, 빌드 때 표본 seed의 변형 풀 만들기, 변형 기대값 대조, `content.db`에 쓰기만 하고, 엔진은 `templates`로 받습니다.
- 표본 seed는 64비트입니다(exercise-core의 `seedFromString`). `TemplateEngine`의 `sampleSeeds`·`instantiateTemplate`은 seed를 `bigint`으로 주고받아, 변형 ID와 `template-expected.json`이 그대로 유지됩니다.
- 실행 검증 순서는 content-kit이 맡습니다. 첫 검사에 오류가 없으면 실행할 항목(문제·레슨 예제·템플릿 변형)을 모아 언어 묶음의 `verify`로 동시에 확인하고, 예측·템플릿 기대값 파일을 쓴 뒤 기대값을 넣어 다시 검사합니다. `--frozen`이면 파일이 달라질 때 쓰지 않고 실패합니다. 동시 실행 수는 앱이 넘깁니다(JavaScript 4, Go 1로 지금의 순차 실행 유지). Go의 `run-check`는 유형별 순차 함수에서 항목별 `verify` 훅을 만드는 모양으로 바꿉니다.
- 2026-12-09 JavaScript 작업 세션이 JavaScript `content-cli`와 대조해 위 표의 훅 모양(판정 함수, 해시 객체 함수, 참조 훅, 템플릿 엔진 주입, 분량 세부)을 보탰습니다. 같은 세션이 실행 검증 순서 공통화를 제안했고, 2026-12-10 사용자가 승인했습니다.

#### 앱에 남기는 것

- CLI 진입점: 명령 해석, 실행 검증 준비(브라우저 설치 안내, Go 툴체인 찾기), 종료 코드.
- 실행기: JavaScript의 헤드리스 Chromium 러너와 검증 사례(`verify/*`), Go의 Go 툴체인 실행. 검증 순서는 content-kit이 맡고, 앱은 항목별 결과(`verify`)만 냅니다.
- 앱의 실행 검증 훅이 쓰도록 content-kit은 컴파일된 레슨(`LessonNode`), 문제 원본 형식(`ExerciseSource`), 템플릿 변형을 문제로 바꾸기(`variantAsExercise`)와 그 입력 해시(`variantInputHash`), 기대값 저장소(읽기·쓰기·해시)를 내보냅니다.
- 언어 묶음(`schema.ts`, `kit.ts`를 합친 것)과 그 테스트, 실제 콘텐츠를 쓰는 테스트(Go `code-grading.test.ts` 등).

#### 테스트

- 패키지 테스트는 선택형만 쓰는 시험 언어 묶음과 시험 콘텐츠(`src/test`, 배포하지 않음)로 언어 없이 돌립니다. 두 앱의 `check.test.ts`·`build.test.ts`·`mdx.test.ts`·`aliases.test.ts` 중 언어와 무관한 사례를 옮깁니다.
- 템플릿·분량 엔진은 시험 언어 묶음에 가상의 템플릿 언어와 분량 기준을 주어 테스트합니다.
- 실행 검증 순서는 시험 언어 묶음의 가짜 `verify` 훅으로 테스트합니다(기대값 쓰기, `--frozen`, 재검사, 동시 실행 수, 오류 시 중단).
- 앱에는 언어 규칙, 실행기와 검증 사례 테스트가 남습니다.

#### 나누는 방식과 확인

- core 코드 PR 하나, minor 하나(`0.12.0`)로 옮깁니다. 두 앱 모두 `content-cli` 전체를 한 번에 바꿔 타야 해서, 둘로 나누면 중간 상태의 주입 지점을 한 번 더 만들어야 합니다. 대신 PR 안의 커밋을 층별로 나눕니다(기반 → 검사 → 실행 검증 순서 → 빌드 → 템플릿·분량·보고서).
- 두 앱은 전환 전후의 `content:build` 결과를 비교합니다. `content.db`의 모든 테이블 내용(정렬한 덤프)이 같아야 하고, `content:check`·`content:check:run`의 진단도 같아야 합니다.
- 작업 중에는 두 앱이 `tools/content-cli`를 바꾸지 않습니다. 바꿔야 하면 core PR에 함께 넣습니다(JavaScript 작업 세션 확인: 2026-11-29 이후 버전 올리기 말고는 변경 없음, 예정된 큰 변경 없음).

### 진행 방식

1. 이 문서를 core에 PR로 올리고, 결정은 JavaScript 저장소의 결정 기록에 번호를 매겨 남깁니다.
1. 단계마다 Go 저장소 작업 세션이 core 코드 PR을 엽니다. 병합하면 `next` 사전 배포판이 나옵니다.
1. JavaScript 앱이 `next`로 옮겨 탄 PR을 확인한 뒤 JavaScript 작업 세션이 정식 릴리스합니다. JavaScript 저장소의 변경은 JavaScript 작업 세션이 합니다. 두 세션이 같은 저장소를 동시에 고치지 않기 위해서입니다.
1. Go 앱이 정식 버전으로 옮겨 탑니다.
1. 옮긴 코드는 두 앱에서 지웁니다. 지운 뒤에도 남는 차이는 그 앱의 주입 코드입니다.

## 검토한 대안

### 서버·웹 전체를 한 번에 `server-kit`·`web-kit`으로

- 장점: 중복이 한 번에 사라집니다.
- 단점: PR이 수만 줄이 되고, 주입 지점을 한꺼번에 설계해야 하며, 두 저장소의 진행 중인 작업과 충돌합니다. 회귀가 나면 원인을 좁히기 어렵습니다.
- 결정: 층별로 나눕니다.

### 복사본을 유지하고 차이 검사 도구만 두기

- 장점: 비용이 가장 적고, 앱마다 자유롭게 바꿀 수 있습니다.
- 단점: 같은 수정을 두 번 하는 일은 그대로이고, 새 기능을 옮기려면 계속 복사해야 합니다.
- 결정: 고르지 않습니다. 다만 2, 3단계 전에는 남은 중복 파일을 확인하는 데 이 방식의 비교 스크립트를 씁니다.

## 교차 관심사

- **데이터 호환**: 1단계는 스키마와 마이그레이션 내용을 바꾸지 않습니다. 이미 적용된 마이그레이션의 해시가 같아야 하므로 SQL 파일은 바이트 그대로 옮깁니다.
- **배포 순서**: 1단계 릴리스는 minor(`0.4.0`)로 올립니다. 앱은 같은 PR에서 자기 `db/user`를 지우고 패키지를 씁니다.
- **동시 작업**: 단계마다 core 작업 중에는 두 앱이 옮기는 층을 바꾸지 않도록 서로 알립니다. 1단계는 `db/user`, 2a는 위 표의 파일입니다. 바꿔야 하면 core PR에 함께 넣습니다.
- **테스트**: 옮긴 패키지의 단위 테스트는 core CI에서, 앱 통합·E2E 테스트는 각 앱 CI에서 돌립니다.

## 미결 사항

- jsdom 테스트 준비 파일(`jsdom-setup.ts`)을 어디서 한 벌로 줄지(지금 `ui`·JavaScript `exercise-kit-ui`·Go 앱에 세 벌)
