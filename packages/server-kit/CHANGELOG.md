# @proginone/server-kit

## 0.21.0

### Patch Changes

- Updated dependencies [07083fe]
  - @proginone/learning-engine@0.21.0
  - @proginone/learner-store@0.21.0
  - @proginone/ai@0.21.0
  - @proginone/content-schema@0.21.0
  - @proginone/exercise-core@0.21.0
  - @proginone/shared@0.21.0

## 0.20.0

### Minor Changes

- 9b89c6b: 단원 평가 결과(`AssessmentResultItem`)에 학습자가 마지막으로 제출한 답 `answer`를
  `SolutionView` 모양으로 더하고(만점·건너뜀·해석할 수 없는 옛 답은 `none`), 평가 종료 화면의
  문항마다 "내 답"을 "정답" 위에 보여 줍니다. 건너뛴 문항은 "답하지 않고 건너뛴 문제예요."로
  표시합니다. 응답 필드 추가만 있고 기존 필드는 그대로입니다.

### Patch Changes

- Updated dependencies [9b89c6b]
  - @proginone/shared@0.20.0
  - @proginone/ai@0.20.0
  - @proginone/learner-store@0.20.0
  - @proginone/content-schema@0.20.0
  - @proginone/exercise-core@0.20.0
  - @proginone/learning-engine@0.20.0

## 0.19.0

### Patch Changes

- @proginone/ai@0.19.0
  - @proginone/content-schema@0.19.0
  - @proginone/exercise-core@0.19.0
  - @proginone/learner-store@0.19.0
  - @proginone/learning-engine@0.19.0
  - @proginone/shared@0.19.0

## 0.18.0

### Minor Changes

- 48c4a61: 서버 실행(`server` RunSource)이 필요한 제출도 항목·세트 검증을 먼저 거칩니다. 종료된 연습 세트나 이미 답한 평가 문항처럼 `submit()`이 거부할 요청은 이제 서버 코드 러너(예: Next.js 컨테이너 빌드)를 시작하지 않고 바로 같은 4xx 오류를 돌려줍니다. 유효한 제출의 채점·기록 동작은 그대로입니다.

### Patch Changes

- @proginone/ai@0.18.0
  - @proginone/content-schema@0.18.0
  - @proginone/exercise-core@0.18.0
  - @proginone/learner-store@0.18.0
  - @proginone/learning-engine@0.18.0
  - @proginone/shared@0.18.0

## 0.17.0

### Minor Changes

- 53fc255: `LanguageKit.generatedVerificationNeedsRun(typeId, spec)`을 더합니다. AI 생성 모의고사(D-104)가
  생성 문제 후보를 실행 검증으로 보낼지 유형·스펙별로 정할 수 있습니다. 없으면 그 유형의
  `requiresRun`(채점에 실행이 필요한지)을 씁니다. 채점에 실행이 필요 없는 유형(예: `find_bug_line`)도
  생성 코드를 실제로 실행해 확인하도록 켤 수 있습니다.

### Patch Changes

- @proginone/ai@0.17.0
  - @proginone/content-schema@0.17.0
  - @proginone/exercise-core@0.17.0
  - @proginone/learner-store@0.17.0
  - @proginone/learning-engine@0.17.0
  - @proginone/shared@0.17.0

## 0.16.0

### Minor Changes

- 64163da: AI 생성 모의고사(D-104, FR-EX-17)의 기반을 더합니다.
  
  - ai: `exercise.generate`(문제 생성, 유형 스펙 JSON Schema 강제·난이도 루브릭)와
    `exercise.critique`(생성 문제 2차 검토).
  - learner-store: 마이그레이션 0007(`generation_jobs`, `generated_exercises`,
    `generated_exercise_concepts`, `mock_exams`, `mock_exam_items`), 저장소 함수,
    완료된 모의고사 시도를 오답 노트 출처(`mock_exam`)로 포함.
  - shared: 모의고사 API 계약과 `MOCK_EXAM_*` 오류 코드.
  - server-kit: `MockExamService`와 `/mock-exams` 라우트(사용 가능 여부, 생성·검증
    핸드셰이크, 시작·재제출·마감·자동 마감·포기, 결과), 진행 중 모의고사 문항의
    힌트·정답·튜터 잠금, 학습자 범위 `gen.<ULID>` 해석기, `practice.mockExam.maxStartUsedPercent`
    설정(기본 50).

### Patch Changes

- Updated dependencies [64163da]
  - @proginone/ai@0.16.0
  - @proginone/shared@0.16.0
  - @proginone/learner-store@0.16.0
  - @proginone/content-schema@0.16.0
  - @proginone/exercise-core@0.16.0
  - @proginone/learning-engine@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [41a7c90]
  - @proginone/learning-engine@0.15.0
  - @proginone/learner-store@0.15.0
  - @proginone/ai@0.15.0
  - @proginone/content-schema@0.15.0
  - @proginone/exercise-core@0.15.0
  - @proginone/shared@0.15.0

## 0.14.0

### Minor Changes

- 40f16b4: 실행 방식이 다른 문제 유형을 한 앱에서 쓸 수 있도록 `LanguageKit.runSource`와 `WebLanguageKit.run`이 유형별 resolver를 받습니다. React는 브라우저(`client`), Next.js는 서버(`server`)에서 실행하는 앱처럼 한 학습 흐름에 두 방식을 섞을 수 있습니다. 기존 단일 `RunSource`/`run` 값은 그대로 동작합니다.
  
  - `RunSourceResolver`/`WebRunResolver`: `resolve(typeId, spec)`이 문제 유형의 실행 방식을 고릅니다. 서버는 검증한 전체 spec을, 웹은 공개 spec을 받습니다.
  - 실행 계획 라우트는 resolver가 있으면 열리고, `server` 유형은 409로 거절합니다.
  - 채점·실행 결과 저장·튜터의 실행 결과·"실행 환경" 안내가 모두 그 문제의 실행 방식을 따릅니다.

### Patch Changes

- @proginone/ai@0.14.0
  - @proginone/content-schema@0.14.0
  - @proginone/exercise-core@0.14.0
  - @proginone/learner-store@0.14.0
  - @proginone/learning-engine@0.14.0
  - @proginone/shared@0.14.0

## 0.13.0

### Patch Changes

- @proginone/ai@0.13.0
  - @proginone/content-schema@0.13.0
  - @proginone/exercise-core@0.13.0
  - @proginone/learner-store@0.13.0
  - @proginone/learning-engine@0.13.0
  - @proginone/shared@0.13.0

## 0.12.0

### Patch Changes

- @proginone/ai@0.12.0
  - @proginone/content-schema@0.12.0
  - @proginone/exercise-core@0.12.0
  - @proginone/learner-store@0.12.0
  - @proginone/learning-engine@0.12.0
  - @proginone/shared@0.12.0

## 0.11.0

### Patch Changes

- @proginone/ai@0.11.0
  - @proginone/content-schema@0.11.0
  - @proginone/exercise-core@0.11.0
  - @proginone/learner-store@0.11.0
  - @proginone/learning-engine@0.11.0
  - @proginone/shared@0.11.0

## 0.10.0

### Patch Changes

- @proginone/ai@0.10.0
  - @proginone/content-schema@0.10.0
  - @proginone/exercise-core@0.10.0
  - @proginone/learner-store@0.10.0
  - @proginone/learning-engine@0.10.0
  - @proginone/shared@0.10.0

## 0.9.0

### Patch Changes

- @proginone/ai@0.9.0
  - @proginone/content-schema@0.9.0
  - @proginone/exercise-core@0.9.0
  - @proginone/learner-store@0.9.0
  - @proginone/learning-engine@0.9.0
  - @proginone/shared@0.9.0

## 0.8.0

### Patch Changes

- @proginone/ai@0.8.0
  - @proginone/content-schema@0.8.0
  - @proginone/exercise-core@0.8.0
  - @proginone/learner-store@0.8.0
  - @proginone/learning-engine@0.8.0
  - @proginone/shared@0.8.0

## 0.7.0

### Patch Changes

- @proginone/ai@0.7.0
  - @proginone/content-schema@0.7.0
  - @proginone/exercise-core@0.7.0
  - @proginone/learner-store@0.7.0
  - @proginone/learning-engine@0.7.0
  - @proginone/shared@0.7.0

## 0.6.0

### Patch Changes

- @proginone/ai@0.6.0
  - @proginone/content-schema@0.6.0
  - @proginone/exercise-core@0.6.0
  - @proginone/learner-store@0.6.0
  - @proginone/learning-engine@0.6.0
  - @proginone/shared@0.6.0

## 0.5.0

### Minor Changes

- 74ccebe: server-kit에 학습층을 더했습니다(3차 분리 2b). content.db 읽기, 학습·연습·복습·튜터 서비스, 템플릿 문제, 코드 초안, 연습 돌아보기, 앱 구성(`createApp`)과 그 라우트를 JavaScript 앱에서 옮겼습니다. 앱은 언어 묶음 `LanguageKit`을 넘깁니다. 여기에는 문제 유형 레지스트리, 실행 방식(`client`: 브라우저 실행 결과를 검증해 저장, `server`: 서버 `CodeRunner`로 실행), 언어 유형의 풀이·답안 보기, 코드 초안 대상이 들어갑니다. 언어별 라우트와 호스트는 `createApp`의 `extensions`로 더합니다. shared: `POST /exercises/:id/try-attempts`의 `runResult`가 선택 항목이 됐습니다(서버에서 실행하는 언어는 보내지 않음).

### Patch Changes

- Updated dependencies [74ccebe]
  - @proginone/shared@0.5.0
  - @proginone/ai@0.5.0
  - @proginone/learner-store@0.5.0
  - @proginone/content-schema@0.5.0
  - @proginone/exercise-core@0.5.0
  - @proginone/learning-engine@0.5.0

## 0.4.0

### Minor Changes

- c7b72a4: 새 패키지: 언어 앱 서버의 공통 기반층(설정 읽기, 로그, 실행 잠금, HTTP 오류·보안·정적 파일, 설정·백업·초기화·AI 제공자 서비스와 라우트)을 JavaScript 앱에서 옮겨 왔습니다(3차 분리 2a). 앱은 `AppIdentity`(표시 이름, 데이터 폴더, 기본 포트, 웹 개발 포트)를 넘기고, 앱 설정은 `loadConfig`의 `extend`로, JavaScript 실행 셸 호스트는 `security`의 `extraHosts`로 더합니다. 동작은 바꾸지 않았고, 하나만 달라졌습니다: `writeConfigValue`는 쓰는 키만 검증하고 나머지 키(앱 확장 키 포함)는 그대로 둡니다.

### Patch Changes

- Updated dependencies [718e93f]
  - @proginone/learner-store@0.4.0
  - @proginone/ai@0.4.0
  - @proginone/exercise-core@0.4.0
  - @proginone/shared@0.4.0
