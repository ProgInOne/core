# @proginone/shared

## 0.21.0

No changes in this release.

## 0.20.0

### Minor Changes

- 9b89c6b: 단원 평가 결과(`AssessmentResultItem`)에 학습자가 마지막으로 제출한 답 `answer`를
  `SolutionView` 모양으로 더하고(만점·건너뜀·해석할 수 없는 옛 답은 `none`), 평가 종료 화면의
  문항마다 "내 답"을 "정답" 위에 보여 줍니다. 건너뛴 문항은 "답하지 않고 건너뛴 문제예요."로
  표시합니다. 응답 필드 추가만 있고 기존 필드는 그대로입니다.

## 0.19.0

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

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

## 0.15.0

No changes in this release.

## 0.14.0

No changes in this release.

## 0.13.0

No changes in this release.

## 0.12.0

No changes in this release.

## 0.11.0

No changes in this release.

## 0.10.0

No changes in this release.

## 0.9.0

No changes in this release.

## 0.8.0

No changes in this release.

## 0.7.0

No changes in this release.

## 0.6.0

No changes in this release.

## 0.5.0

### Minor Changes

- 74ccebe: server-kit에 학습층을 더했습니다(3차 분리 2b). content.db 읽기, 학습·연습·복습·튜터 서비스, 템플릿 문제, 코드 초안, 연습 돌아보기, 앱 구성(`createApp`)과 그 라우트를 JavaScript 앱에서 옮겼습니다. 앱은 언어 묶음 `LanguageKit`을 넘깁니다. 여기에는 문제 유형 레지스트리, 실행 방식(`client`: 브라우저 실행 결과를 검증해 저장, `server`: 서버 `CodeRunner`로 실행), 언어 유형의 풀이·답안 보기, 코드 초안 대상이 들어갑니다. 언어별 라우트와 호스트는 `createApp`의 `extensions`로 더합니다. shared: `POST /exercises/:id/try-attempts`의 `runResult`가 선택 항목이 됐습니다(서버에서 실행하는 언어는 보내지 않음).

## 0.4.0

No changes in this release.

## 0.3.0

### Minor Changes

- 2b3a63c: 연습 세트를 마친 뒤 푼 문제를 돌아보는 `GET /practice-sets/:id/review`의 응답 형식 `practiceSetReviewSchema`(`PracticeReviewItem`, `PracticeReviewAttempt`)를 추가했습니다.
  문제마다 마지막 시도의 내 답, 피드백, 오개념과 함께, 학습자가 이미 본 것만 담습니다(해설은 채점된 시도가 있을 때, 정답은 "정답 보기"로 연 적이 있을 때).

## 0.2.0

No changes in this release.

## 0.1.0

### Minor Changes

- 7e8bfec: `ProgInOne/javascript`의 `packages/shared`(develop `2aa2ad80`)를 공통 패키지로 옮겨 처음 배포합니다. 언어별 부분을 덜어 냈습니다(D-092).
  
  - JavaScript 러너 계약(`run-protocol`, `console-format`)은 옮기지 않았습니다. JavaScript 저장소에 남습니다.
  - 과정 언어(`language`, `codeLanguage`)는 어떤 slug든 받습니다(`courseLanguageSchema`).
  - 개념 상세의 `mdnUrl`을 `docUrl`로 바꿨습니다.
  - 코드 초안 파일 경로 규칙은 `codeDraftPathSchema`로 내보냅니다(규칙은 그대로).
