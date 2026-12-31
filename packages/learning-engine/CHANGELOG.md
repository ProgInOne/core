# @proginone/learning-engine

## 0.21.0

### Minor Changes

- 07083fe: 복습 세트가 같은 문제만 반복하지 않도록 변형 그룹을 돌려 씁니다(D-009, D-105).
  `review.repeatBlockDays`(기본 30) 안에 낸 변형 그룹은 다른 후보가 있으면 피하고, 후보는
  난이도 적합보다 미출제(한 번도 안 낸)·가장 오래된 변형 그룹을 먼저 고릅니다. 개념의 문제가
  모두 최근 것이면 가장 오래된 것부터 다시 쓰고, 후보가 하나뿐일 때만 같은 문제를 반복합니다.
  후보 선택 규칙이 바뀌어 `ENGINE_VERSION`을 1.6.0으로 올립니다.

## 0.20.0

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

No changes in this release.

## 0.15.0

### Minor Changes

- 41a7c90: 같은 문제를 다시 맞혔을 때(`attemptInItem ≥ 2`)의 숙련도 증거 가중치 `w`에만
  `retryCorrectWeight`(기본 0.7)를 곱합니다. `W_try`는 그대로라 `credit`, 세트 통과 기준,
  숙련 단계 게이트는 바뀌지 않습니다. `breakdown.factors.retry`에 값을 남깁니다.
  `ENGINE_VERSION` 1.5.0.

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

No changes in this release.

## 0.4.0

No changes in this release.

## 0.3.0

No changes in this release.

## 0.2.0

No changes in this release.

## 0.1.0

### Minor Changes

- b362ba0: `ProgInOne/javascript`의 `packages/learning-engine`(develop `a0a00fbc`)을 공통 패키지로 옮겨 처음 배포합니다. 공개 API와 동작은 그대로이고, `dist/`의 빌드한 JS를 내보냅니다.
