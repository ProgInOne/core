---
'@proginone/exercise-ui': minor
---

선택형 답안 모델(`parseChoicePublicSpec`, `choiceInitialAnswer`, `isChoiceAnswerReady`, `choiceNotReadyReason`, `isChoiceType`, `CHOICE_TYPE_IDS`와 타입)을 렌더러와 다른 모듈로 나누고, React 없이 가져오는 하위 경로 `@proginone/exercise-ui/choice-model`을 더했습니다. 패키지 루트에서 가져오는 이름은 그대로입니다. 언어 앱이 문제 유형 모델을 첫 화면에 두고 렌더러는 지연 로드할 때 씁니다.
