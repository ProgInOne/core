# @proginone/content-kit

## 0.12.0

### Minor Changes

- 454aadd: 콘텐츠 도구의 공통 부분을 `@proginone/content-kit`으로 옮겼습니다. 읽기·검사·`content.db`
  빌드·실행 기대값·별칭·MDX 파싱·다이어그램 검사·실행 검증 순서와 템플릿·분량·보고서 엔진을
  담고, 언어가 정하는 것은 `ContentLanguageKit`으로 받습니다. CLI 진입점과 실행기는 앱에
  남습니다(설계: docs/design/third-extraction.md 4단계).

### Patch Changes

- @proginone/content-schema@0.12.0
