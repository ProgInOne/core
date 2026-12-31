# @proginone/content-kit

## 0.21.0

### Patch Changes

- @proginone/content-schema@0.21.0

## 0.20.0

### Patch Changes

- @proginone/content-schema@0.20.0

## 0.19.0

### Patch Changes

- @proginone/content-schema@0.19.0

## 0.18.0

### Patch Changes

- @proginone/content-schema@0.18.0

## 0.17.0

### Patch Changes

- @proginone/content-schema@0.17.0

## 0.16.0

### Patch Changes

- @proginone/content-schema@0.16.0

## 0.15.0

### Patch Changes

- @proginone/content-schema@0.15.0

## 0.14.0

### Patch Changes

- @proginone/content-schema@0.14.0

## 0.13.0

### Minor Changes

- 6b174bc: 템플릿 엔진의 표본 seed를 `bigint`으로 주고받습니다. exercise-core의 seed(`seedFromString`)는
  64비트라 `number`로 넘기면 하위 비트가 사라져 변형 ID와 `template-expected.json`이 달라집니다.
  JavaScript 앱의 16진 문자열 어댑터는 이제 필요 없습니다.

### Patch Changes

- @proginone/content-schema@0.13.0

## 0.12.0

### Minor Changes

- 454aadd: 콘텐츠 도구의 공통 부분을 `@proginone/content-kit`으로 옮겼습니다. 읽기·검사·`content.db`
  빌드·실행 기대값·별칭·MDX 파싱·다이어그램 검사·실행 검증 순서와 템플릿·분량·보고서 엔진을
  담고, 언어가 정하는 것은 `ContentLanguageKit`으로 받습니다. CLI 진입점과 실행기는 앱에
  남습니다(설계: docs/design/third-extraction.md 4단계).

### Patch Changes

- @proginone/content-schema@0.12.0
