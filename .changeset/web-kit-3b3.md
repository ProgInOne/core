---
'@proginone/web-kit': minor
---

web-kit에 연습 세트·문제, 레슨 읽기, 학습 화면을 옮겼습니다(3차 분리 3b-3). 라우트 본문은 `LessonScreen`(`validateLearnSearch`)과 `ReviewSessionScreen`(`validateSessionSearch`)입니다. `WebLanguageKit`에 문제 렌더러 묶음과 유형 집합(`exercises.parsePublicSpec`·`initialAnswer`·`isAnswerReady`·`notReadyReason`·`Renderer`·`codeTypes`·`inlineTypes`·`codeInSpec`·`checkLabels`·`draftFiles`·`answerFromDraft`·`loadLegacyDraft`), `client` 실행의 `useItemRuntime`, `CodeItemLayout`, `lessonComponents`, 문구 `texts.stepTry`·`sectionWalkthrough`를 더했고, 확장에 `practiceModeOverride`를 더했습니다. `run: { kind: 'client' }`에는 이제 `useItemRuntime`이 필요합니다. 코드 문제의 확신도는 첫 제출에만 묻고, "실행 환경" 안내 문구는 `client`일 때만 씁니다. 공통 CSS `styles/practice.css`를 더했고, 레슨 다이어그램 때문에 `mermaid`와 `dompurify`가 의존에 들어왔습니다.
