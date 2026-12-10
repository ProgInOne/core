---
'@proginone/content-kit': minor
---

템플릿 엔진의 표본 seed를 `bigint`으로 주고받습니다. exercise-core의 seed(`seedFromString`)는
64비트라 `number`로 넘기면 하위 비트가 사라져 변형 ID와 `template-expected.json`이 달라집니다.
JavaScript 앱의 16진 문자열 어댑터는 이제 필요 없습니다.
