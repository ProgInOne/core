# @proginone/learner-store

학습 기록 데이터베이스(`user.db`)의 Drizzle 스키마, 마이그레이션, 저장소 함수입니다.
언어와 무관해서 JavaScript 앱과 Go 앱이 함께 씁니다([3차 분리 설계 1단계](/docs/design/third-extraction.md#1단계-proginonelearner-store)).
원본은 `ProgInOne/javascript`의 `apps/server/src/db/user`이고, 데이터 모델 설계는 그 저장소의 [데이터 모델 설계][data-model]에 있습니다.

[data-model]: https://github.com/ProgInOne/javascript/blob/develop/docs/design/data-model.md

## 쓰는 법

모듈마다 하위 경로로 가져옵니다. 앱의 `db/user/<모듈>.ts`가 `@proginone/learner-store/<모듈>`이 됩니다.

```ts
import { UserDb } from '@proginone/learner-store/connection';
import { migrateUserDb } from '@proginone/learner-store/migrate';
import { attempts, learners } from '@proginone/learner-store/schema';

const userDb = new UserDb(path).open();
await migrateUserDb(userDb, { backup: () => backups.create('pre-migration').then((b) => b.path) });
```

| 하위 경로 | 내용 |
|---|---|
| `connection` | `UserDb`: better-sqlite3 연결과 Drizzle(`orm`) |
| `migrate` | `migrateUserDb`(적용 전 백업, 실패하면 백업으로 되돌림), `schemaState`, `MIGRATIONS_DIR` |
| `schema` | 표 정의 |
| `json`, `json-io` | `*_json` 열의 zod 스키마와 읽기·쓰기 검증 |
| `attempts`, `practice-sets`, `progress`, `learning-state`, `review-history`, … | 표별 저장소 함수 |

## 언어 앱이 맡는 것

- **마이그레이션은 이 패키지에서만 만듭니다.** `pnpm --filter @proginone/learner-store db:generate`로 SQL과 저널(`migrations/`)을 만들고, 이미 배포한 SQL 파일은 바꾸지 않습니다. 앱은 자기 마이그레이션을 만들지 않습니다.
- **실행 결과 열(`submissions.run_result_json`)의 내용 검증.** 이 패키지는 `result`를 JSON 객체로만 확인합니다. 결과의 모양은 언어마다 다른 러너 계약이라, 앱이 자기 스키마로 쓰기 전과 읽은 뒤에 검증합니다.
- 백업 만들기(`migrateUserDb`의 `backup`), content.db 읽기, 서비스와 API는 앱에 있습니다(3차 분리 2단계에서 다시 봄).

먼저 읽을 파일: `src/schema.ts`, `src/migrate.ts`.
