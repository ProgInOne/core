# @proginone/server-kit

언어 앱 서버(`apps/server`)의 공통 부분입니다. JavaScript 앱과 Go 앱이 함께 씁니다.

- 기반층([3차 분리 설계 2a](/docs/design/third-extraction.md#2a-서버-기반층)): 설정 읽기, 로그, 실행 잠금, HTTP 오류·보안·정적 파일, 설정·백업·초기화·AI 제공자 서비스와 그 라우트
- 학습층([2b](/docs/design/third-extraction.md#2b-학습층)): content.db 읽기, 학습·연습·복습·튜터 서비스, 템플릿 문제, 코드 초안, 연습 돌아보기, 앱 구성(`createApp`)과 그 라우트

원본은 `ProgInOne/javascript`의 `apps/server/src`입니다.

## 쓰는 법

모듈마다 하위 경로로 가져옵니다. 루트 진입점은 없습니다.

```ts
import { loadConfig } from '@proginone/server-kit/config';
import { devOrigins, type AppIdentity } from '@proginone/server-kit/identity';
import { security } from '@proginone/server-kit/http/security';
import { z } from 'zod';

const identity: AppIdentity = {
  displayName: 'ProgInOne Go',
  dataFolderName: 'ProgInOne Go',
  defaultPort: 4311,
  webDevPort: 5174,
};
const config = loadConfig(identity, {
  extend: { shape: { goPath: z.string().min(1).optional() }, env: { goPath: 'PROGINONE_GO_PATH' } },
});
app.use('*', security({ port: config.port, token, extraOrigins: config.mode === 'development' ? devOrigins(identity) : [] }));
```

| 하위 경로 | 원래 앱 파일 | 내용 |
|---|---|---|
| `identity` | (새로 만듦) | `AppIdentity`, `devOrigins` |
| `config`, `config/schema`, `config/file` | `config/*` | `loadConfig(identity, { env, repoRoot, extend })`, 설정 스키마, `config.json` 한 키 쓰기 |
| `logger` | `observability/logger.ts` | `createLogger(config, { app })` |
| `lifecycle/instance-lock`, `lifecycle/dev-session`, `lifecycle/open-browser` | `lifecycle/*` | 단일 실행 잠금, 개발 세션, 브라우저 열기 |
| `http/errors`, `http/web`, `http/security` | `http/*` | 오류 모델(Hono 환경 타입 `AppEnv`도 여기서), 정적 파일, 보안·점검 미들웨어 |
| `http/input`, `http/client-errors` | `http/routes/input.ts`, `client-errors.ts` | 요청 본문 검사, 클라이언트 오류 기록 라우트 |
| `settings`, `settings/routes` | `services/settings/service.ts`, `http/routes/settings.ts` | 설정 서비스와 라우트 |
| `backup`, `backup/location`, `backup/scheduler`, `backup/retention`, `backup/local-date`, `backup/reset`, `backup/routes` | `services/backup/*`, `services/data/reset-service.ts`, `http/routes/backups.ts` | 백업·복원·위치 변경·자동 백업·초기화와 라우트 |
| `ai`, `ai/model-selection`, `ai/provider`, `ai/routes` | `services/ai/*`, `ai/provider.ts`, `http/routes/ai.ts` | AI 제공자 상태·모델 선택과 라우트 |
| `clock` | `services/clock.ts` | 시계 주입 |
| `language` | (새로 만듦) | 언어 묶음 `LanguageKit`, `RunSource`, `CodeRunner`, `defineLanguageKit` |
| `content`, `content/access` | `db/content/repository.ts`, `services/curriculum/content-access.ts` | content.db 읽기(템플릿 변형 포함), 콘텐츠 없음 처리 |
| `practice`, `practice/engine`, `practice/attempt-service`, `practice/kit`, `practice/signals` | `services/practice/*` | `createPracticeServices`(학습·연습·복습 서비스 묶음), 엔진 생성, 채점(`gradingOf`, `writeSignals`), 레지스트리 오류 변환 |
| `tutor/evaluator`, `tutor/memory`, `tutor/tutor` | `services/tutor/*`, `ai/context-source.ts`, `ai/leak-guard.ts` | 평가·기억·튜터 서비스 |
| `app` | `http/app.ts`, `http/routes/*`(학습층) | `createApp({ identity, …, extensions })` |
| `test-clock` | `services/test-clock.ts` | E2E용 파일 시계 |

## 앱이 넘기는 것

- **앱 정보(`AppIdentity`)**: 표시 이름, 데이터 폴더 이름, 기본 포트, 웹 개발 서버 포트. `loadConfig`(데이터 폴더·기본 포트), `BackupLocationService`의 `appName`(폴더 안내 문구), `devOrigins`가 씁니다.
- **설정 확장**: `loadConfig`의 `extend: { shape, env }`. 키는 공통 키처럼 환경 변수 > `config.json` > 기본값 순으로 읽고, 결과 타입에 들어갑니다. 선언하지 않은 키가 `config.json`에 있으면 지금처럼 거부합니다.
- **보안의 추가 허용 호스트**: `security`의 `extraHosts: { pattern, pathPrefix }[]`. JavaScript 앱은 실행 셸 `<id>.localhost`를 `/sandbox/`에만 허용하고(D-018), Go 앱은 넘기지 않습니다.
- 로그의 앱 이름: `createLogger(config, { app: 'proginone-go' })`.

- **언어 묶음(`LanguageKit`)**: `ContentAccess.open(path, language)`로 넘깁니다. 문제 유형 레지스트리(`createExerciseRegistry`의 결과), 실행 방식(`client`: 브라우저 실행 결과를 `parse`로 검증하고 `store`로 줄여 저장, 실행 계획 라우트를 엶 / `server`: 채점할 때 `runner.runPlan`으로 실행, 결과는 저장하지 않음), 선택형 3종 밖 유형의 `solutionView`·`answerView`, 코드 초안 대상(`drafts.exerciseTypes`, `drafts.isEditableExample`).
- **앱 확장**: `createApp`의 `extensions: { apiRoutes, rootRoutes, extraHosts }`. JavaScript 앱은 프로젝트 라우트와 `/sandbox`를, Go 앱은 `/go`를 더합니다.

앱에 남는 것: `main.ts`, 앱 정보와 설정 확장, 언어 묶음, 튜터 프로필, 언어별 라우트와 서비스(JavaScript 프로젝트·러너 셸, Go 실행), 앱 통합 테스트.

## 의존

`hono`, `pino`, `env-paths`, `zod`, `drizzle-orm`, `@proginone/learner-store`, `@proginone/content-schema`, `@proginone/learning-engine`, `@proginone/ai`, `@proginone/shared`, `@proginone/exercise-core`. `@hono/node-server`(정적 파일)와 `better-sqlite3`(백업)은 앱이 가진 것을 쓰는 peer입니다. 개발 모드의 예쁜 로그(`pino-pretty`)는 앱이 개발 의존으로 둡니다.

먼저 읽을 파일: `src/identity.ts`, `src/config/load.ts`, `src/http/security.ts`, `src/language.ts`, `src/practice/attempt-service.ts`, `src/app/app.ts`. 테스트용 언어와 픽스처는 `src/test/`(배포하지 않음)에 있습니다.
