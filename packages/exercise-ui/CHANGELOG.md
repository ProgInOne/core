# @proginone/exercise-ui

## 0.21.0

### Patch Changes

- @proginone/exercise-core@0.21.0
  - @proginone/ui@0.21.0

## 0.20.0

### Patch Changes

- @proginone/exercise-core@0.20.0
  - @proginone/ui@0.20.0

## 0.19.0

### Patch Changes

- @proginone/exercise-core@0.19.0
  - @proginone/ui@0.19.0

## 0.18.0

### Patch Changes

- @proginone/exercise-core@0.18.0
  - @proginone/ui@0.18.0

## 0.17.0

### Patch Changes

- @proginone/exercise-core@0.17.0
  - @proginone/ui@0.17.0

## 0.16.0

### Patch Changes

- @proginone/exercise-core@0.16.0
  - @proginone/ui@0.16.0

## 0.15.0

### Patch Changes

- @proginone/exercise-core@0.15.0
  - @proginone/ui@0.15.0

## 0.14.0

### Patch Changes

- @proginone/exercise-core@0.14.0
  - @proginone/ui@0.14.0

## 0.13.0

### Patch Changes

- @proginone/exercise-core@0.13.0
  - @proginone/ui@0.13.0

## 0.12.0

### Patch Changes

- @proginone/exercise-core@0.12.0
  - @proginone/ui@0.12.0

## 0.11.0

### Patch Changes

- @proginone/exercise-core@0.11.0
  - @proginone/ui@0.11.0

## 0.10.0

### Minor Changes

- 112981d: 선택형 답안 모델(`parseChoicePublicSpec`, `choiceInitialAnswer`, `isChoiceAnswerReady`, `choiceNotReadyReason`, `isChoiceType`, `CHOICE_TYPE_IDS`와 타입)을 렌더러와 다른 모듈로 나누고, React 없이 가져오는 하위 경로 `@proginone/exercise-ui/choice-model`을 더했습니다. 패키지 루트에서 가져오는 이름은 그대로입니다. 언어 앱이 문제 유형 모델을 첫 화면에 두고 렌더러는 지연 로드할 때 씁니다.

### Patch Changes

- @proginone/exercise-core@0.10.0
  - @proginone/ui@0.10.0

## 0.9.0

### Patch Changes

- @proginone/exercise-core@0.9.0
  - @proginone/ui@0.9.0

## 0.8.0

### Patch Changes

- @proginone/exercise-core@0.8.0
  - @proginone/ui@0.8.0

## 0.7.0

### Patch Changes

- @proginone/exercise-core@0.7.0
  - @proginone/ui@0.7.0

## 0.6.0

### Patch Changes

- @proginone/exercise-core@0.6.0
  - @proginone/ui@0.6.0

## 0.5.0

### Patch Changes

- @proginone/exercise-core@0.5.0
  - @proginone/ui@0.5.0

## 0.4.0

### Patch Changes

- @proginone/exercise-core@0.4.0
  - @proginone/ui@0.4.0

## 0.3.0

### Patch Changes

- @proginone/exercise-core@0.3.0
  - @proginone/ui@0.3.0

## 0.2.0

### Minor Changes

- 745f485: `@proginone/exercise-ui`를 `ProgInOne/javascript`의 `exercise-ui`에서 떼어 왔습니다.
  확신도·힌트·피드백 위젯, 선택형 3종 렌더러와 답안 모델(`ChoiceRenderer`, `choiceInitialAnswer` 등), 코드 에디터를 제공합니다.
  에디터는 언어를 모르고 `EditorLanguageSupport`(CodeMirror 확장, 경로 판정, 들여쓰기, 포맷 함수)를 주입받습니다.
  `FeedbackBanner`는 체크 종류·실패 이유 문구를 `checkLabels`로 받습니다.

### Patch Changes

- Updated dependencies [f40bc11]
  - @proginone/exercise-core@0.2.0
  - @proginone/ui@0.2.0
