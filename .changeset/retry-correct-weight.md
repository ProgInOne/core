---
'@proginone/learning-engine': minor
---

같은 문제를 다시 맞혔을 때(`attemptInItem ≥ 2`)의 숙련도 증거 가중치 `w`에만
`retryCorrectWeight`(기본 0.7)를 곱합니다. `W_try`는 그대로라 `credit`, 세트 통과 기준,
숙련 단계 게이트는 바뀌지 않습니다. `breakdown.factors.retry`에 값을 남깁니다.
`ENGINE_VERSION` 1.5.0.
