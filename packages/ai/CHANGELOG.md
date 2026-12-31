# @proginone/ai

## 0.21.0

### Patch Changes

- @proginone/shared@0.21.0

## 0.20.0

### Patch Changes

- Updated dependencies [9b89c6b]
  - @proginone/shared@0.20.0

## 0.19.0

### Patch Changes

- @proginone/shared@0.19.0

## 0.18.0

### Patch Changes

- @proginone/shared@0.18.0

## 0.17.0

### Patch Changes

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
  - @proginone/shared@0.16.0

## 0.15.0

### Patch Changes

- @proginone/shared@0.15.0

## 0.14.0

### Patch Changes

- @proginone/shared@0.14.0

## 0.13.0

### Patch Changes

- @proginone/shared@0.13.0

## 0.12.0

### Patch Changes

- @proginone/shared@0.12.0

## 0.11.0

### Patch Changes

- @proginone/shared@0.11.0

## 0.10.0

### Patch Changes

- @proginone/shared@0.10.0

## 0.9.0

### Patch Changes

- @proginone/shared@0.9.0

## 0.8.0

### Patch Changes

- @proginone/shared@0.8.0

## 0.7.0

### Patch Changes

- @proginone/shared@0.7.0

## 0.6.0

### Patch Changes

- @proginone/shared@0.6.0

## 0.5.0

### Patch Changes

- Updated dependencies [74ccebe]
  - @proginone/shared@0.5.0

## 0.4.0

### Patch Changes

- @proginone/shared@0.4.0

## 0.3.0

### Patch Changes

- Updated dependencies [2b3a63c]
  - @proginone/shared@0.3.0

## 0.2.0

### Minor Changes

- 5d21493: `@proginone/ai`를 `ProgInOne/javascript`에서 옮겨 왔습니다.
  언어마다 다른 튜터 문구(튜터 역할, 배우는 대상, 학습 범위, 용어 표기)는 `TutorProfile`로 주입받습니다.
  `TaskRunner`는 `profile`이 필요하고, 지속 튜터 스레드의 지침 버전에 프로필의 `id`와 `version`이 들어갑니다.

### Patch Changes

- @proginone/shared@0.2.0
