---
'@proginone/ai': minor
'@proginone/shared': minor
'@proginone/learner-store': minor
'@proginone/server-kit': minor
---

AI 생성 모의고사(D-104, FR-EX-17)의 기반을 더합니다.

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
