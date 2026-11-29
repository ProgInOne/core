# 3차 분리 설계: 언어 저장소의 서버·웹 공통 부분

JavaScript 앱과 Go 앱의 서버(`apps/server`)와 웹(`apps/web`)에서 실제로 겹치는 부분을 공통 패키지로 옮기는 계획입니다.
[D-090][decisions]의 3차 분리이고, 층별로 나눠 세 번에 옮깁니다.

- 상태: 검토 중(사용자 방향 승인 2026-11-29, 결정 번호는 JavaScript 저장소의 결정 기록에서 매김)
- 작성: Go 저장소 작업 세션(AI 초안)
- 최종 수정: 2026-11-29(2단계를 2a·2b로 나눈 개정)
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
- **content.db 읽기(`db/content/repository.ts`).** 두 앱의 차이가 커서(190줄) 2단계에서 다시 봅니다.

## 설계

### 단계와 패키지

| 단계 | 새 패키지 | 옮기는 것 | 언어 주입 지점 |
|---|---|---|---|
| 1 | `@proginone/learner-store` | user.db Drizzle 스키마, 마이그레이션(SQL과 저널), 마이그레이션 실행기, 연결, JSON 열 스키마, 저장소 함수(`db/user/*`) | 없음 |
| 2a | `@proginone/server-kit` | 서버 기반층: 설정 읽기, 로그, 실행 잠금, HTTP 오류·보안·정적 파일, 설정·백업·초기화·AI 제공자 서비스와 그 라우트 | 앱 이름·포트·데이터 폴더, 설정 확장, 보안의 추가 허용 호스트 |
| 2b | `@proginone/server-kit`(같은 패키지에 추가) | 학습층: content.db 읽기, 학습·복습·연습 서비스, 튜터·평가·메모리 서비스, 앱 구성(`app.ts`)과 그 라우트 | 문제 유형 레지스트리, 실행 방식(클라이언트 결과 또는 서버 `CodeRunner`), 튜터 프로필, 언어별 라우트와 기능 확장 |
| 3 | `@proginone/web-kit` | 앱 셸, 대시보드, 복습, 개념, 목표, 설정, 튜터, 데이터 화면, API 클라이언트 | 문제 렌더러 묶음, 레슨 MDX 컴포넌트, 설정 화면 추가 항목, 언어별 화면 |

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

### 2b: 학습층(개요)

세부는 2a를 옮긴 뒤 이 문서의 개정에서 정합니다. 지금 보이는 방향은 아래와 같습니다.

- 레지스트리를 `ExerciseRegistry<Run, Plan>`로 주입받고, 실행 결과 얻는 방법을 `RunSource`로 주입받습니다. JavaScript는 요청의 `runResult`를 검증해 쓰고, Go는 서버가 `buildRunPlan` → `CodeRunner`로 실행합니다.
- 연습 돌아보기처럼 언어와 무관한 기능은 공통으로 옮겨 Go 앱도 받습니다.
- 프로젝트·코드 초안·템플릿 문제는 JavaScript 앱의 확장으로 남기고, 연습 세트 후보와 라우트에 끼우는 자리를 둡니다.
- content.db 읽기(`db/content/repository.ts`)는 두 앱의 차이를 먼저 줄인 뒤 옮깁니다.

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

- 패키지 이름(`learner-store`)과 하위 경로 구성
- 2b에서 content.db 읽기의 두 앱 차이를 줄이는 방법
- 2b의 JavaScript 전용 기능(프로젝트, 코드 초안, 템플릿 문제)을 끼우는 자리의 모양
- 3단계의 레슨 MDX 컴포넌트 주입 방식(JavaScript의 실행 컴포넌트와 Go의 `RunnableExample`이 다름)
