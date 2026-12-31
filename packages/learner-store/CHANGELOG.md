# @proginone/learner-store

## 0.21.0

### Patch Changes

- Updated dependencies [07083fe]
  - @proginone/learning-engine@0.21.0
  - @proginone/ai@0.21.0
  - @proginone/shared@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [9b89c6b]
  - @proginone/shared@0.20.0
  - @proginone/ai@0.20.0
  - @proginone/learning-engine@0.20.0

## 0.19.0

### Patch Changes

- @proginone/ai@0.19.0
  - @proginone/learning-engine@0.19.0
  - @proginone/shared@0.19.0

## 0.18.0

### Patch Changes

- @proginone/ai@0.18.0
  - @proginone/learning-engine@0.18.0
  - @proginone/shared@0.18.0

## 0.17.0

### Patch Changes

- @proginone/ai@0.17.0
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
  - @proginone/learning-engine@0.16.0

## 0.15.0

### Patch Changes

- Updated dependencies [41a7c90]
  - @proginone/learning-engine@0.15.0
  - @proginone/ai@0.15.0
  - @proginone/shared@0.15.0

## 0.14.0

### Patch Changes

- @proginone/ai@0.14.0
  - @proginone/learning-engine@0.14.0
  - @proginone/shared@0.14.0

## 0.13.0

### Patch Changes

- @proginone/ai@0.13.0
  - @proginone/learning-engine@0.13.0
  - @proginone/shared@0.13.0

## 0.12.0

### Patch Changes

- @proginone/ai@0.12.0
  - @proginone/learning-engine@0.12.0
  - @proginone/shared@0.12.0

## 0.11.0

### Patch Changes

- @proginone/ai@0.11.0
  - @proginone/learning-engine@0.11.0
  - @proginone/shared@0.11.0

## 0.10.0

### Patch Changes

- @proginone/ai@0.10.0
  - @proginone/learning-engine@0.10.0
  - @proginone/shared@0.10.0

## 0.9.0

### Patch Changes

- @proginone/ai@0.9.0
  - @proginone/learning-engine@0.9.0
  - @proginone/shared@0.9.0

## 0.8.0

### Patch Changes

- @proginone/ai@0.8.0
  - @proginone/learning-engine@0.8.0
  - @proginone/shared@0.8.0

## 0.7.0

### Patch Changes

- @proginone/ai@0.7.0
  - @proginone/learning-engine@0.7.0
  - @proginone/shared@0.7.0

## 0.6.0

### Patch Changes

- @proginone/ai@0.6.0
  - @proginone/learning-engine@0.6.0
  - @proginone/shared@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [74ccebe]
  - @proginone/shared@0.5.0
  - @proginone/ai@0.5.0
  - @proginone/learning-engine@0.5.0

## 0.4.0

### Minor Changes

- 718e93f: 새 패키지: 학습 기록 데이터베이스(user.db)의 Drizzle 스키마, 마이그레이션 7개, 마이그레이션 실행기, 저장소 함수를 언어 앱에서 옮겨 왔습니다(3차 분리 1단계). 앱은 `db/user/<모듈>.ts` 대신 `@proginone/learner-store/<모듈>`을 쓰고 자기 `db/user`를 지웁니다. 스키마와 마이그레이션 SQL은 바이트 그대로라 기존 user.db는 그대로 씁니다. 바뀐 점 하나: `submissions.run_result_json`의 `result`는 언어별 러너 계약이라 이 패키지는 JSON 객체인지만 확인하고, 앱이 자기 스키마로 검증합니다.

### Patch Changes

- @proginone/ai@0.4.0
  - @proginone/learning-engine@0.4.0
  - @proginone/shared@0.4.0
