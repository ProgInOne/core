# @proginone/content-kit

언어 앱의 콘텐츠 도구(`tools/content-cli`)가 함께 쓰는 Node 전용 라이브러리입니다.
콘텐츠 읽기·검사, `content.db` 빌드, 실행 기대값 저장소, slug 별칭, MDX 파싱, 다이어그램
검사, 실행 검증 순서, 템플릿·분량·보고서 엔진을 두고, 언어가 정하는 것(과정 언어, 개념
참고 문서, MDX 컴포넌트, 용도별 유형, 실행 검증 훅, 언어 규칙, 템플릿·분량 설정)은
`ContentLanguageKit`으로 받습니다. CLI 진입점과 실행기(브라우저/Go)는 앱에 남습니다.

설계: core 저장소 `docs/design/third-extraction.md`의 4단계.
