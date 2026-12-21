# ProgInOne core

ProgInOne의 학습 언어 저장소들이 함께 쓰는 공통 패키지(`@proginone/*`)를 모아 둔 저장소입니다.
언어와 무관한 학습 엔진, API 계약, 디자인 시스템, 콘텐츠 스키마를 여기서 만들고 GitHub Packages로 배포합니다.

- 언어 저장소: [`ProgInOne/javascript`][js-repo] (HTML·CSS·JavaScript), [`ProgInOne/go`][go-repo] (Go)
- 이 저장소를 만든 결정: `ProgInOne/javascript`의 [D-087, D-090][decisions]

[js-repo]: https://github.com/ProgInOne/javascript
[go-repo]: https://github.com/ProgInOne/go
[decisions]: https://github.com/ProgInOne/javascript/blob/develop/docs/decisions.md

## 패키지

공통 패키지는 세 번에 나눠 언어 저장소에서 옮겨 옵니다([D-090][decisions]). 3차 분리는 [설계 문서](docs/design/third-extraction.md)대로 층별로 나눠 옮깁니다.
아직 옮기지 않은 패키지는 "예정"으로 표시합니다.

| 패키지 | 내용 | 상태 |
|---|---|---|
| `@proginone/learning-engine` | 숙련도·FSRS·연습 세트 구성을 계산하는 순수 함수 | [옮김](packages/learning-engine/README.md) |
| `@proginone/ui` | 디자인 토큰과 기본 React 컴포넌트 | [옮김](packages/ui/README.md) |
| `@proginone/content-schema` | 콘텐츠 원본의 zod 스키마와 content.db 스키마 | [옮김](packages/content-schema/README.md) |
| `@proginone/shared` | 서버와 웹이 공유하는 타입, zod 스키마, API 계약 | [옮김](packages/shared/README.md) |
| `@proginone/exercise-core` | 문제 유형 레지스트리 팩토리, 템플릿, 선택형 문제 채점 | [옮김](packages/exercise-core/README.md) |
| `@proginone/exercise-ui` | 공통 문제 위젯, 선택형 렌더러, 언어를 주입받는 코드 에디터 | [옮김](packages/exercise-ui/README.md) |
| `@proginone/ai` | AI 작업 실행과 안전 장치(언어별 튜터 문구는 `TutorProfile`로 주입) | [옮김](packages/ai/README.md) |
| `@proginone/learner-store` | 학습 기록 데이터베이스(user.db)의 스키마, 마이그레이션, 저장소 함수 | [옮김](packages/learner-store/README.md) (3차 분리 1단계) |
| `@proginone/server-kit` | 언어 앱 서버의 공통 기반층(설정, 로그, HTTP 보안·오류, 설정·백업·AI 제공자 서비스와 라우트) | [옮김](packages/server-kit/README.md) (3차 분리 2a) |
| `@proginone/web-kit` | 언어 앱 웹의 공통 기반층(API 조회, 코드 초안, lib, 앱 셸 조각, 공통 CSS). 화면은 3b | [옮김](packages/web-kit/README.md) (3차 분리 3a) |
| `@proginone/content-kit` | 언어 앱 콘텐츠 도구의 공통 부분(읽기·검사·content.db 빌드·기대값·실행 검증 순서·템플릿·분량·보고서) | [옮김](packages/content-kit/README.md) (3차 분리 4단계) |

언어마다 다른 부분(콘텐츠, 코드 실행 샌드박스, 채점 검사, 에디터 언어 설정)은 언어 저장소에 둡니다.

## 빠른 시작

Node.js 24와 Corepack이 필요합니다.

```shell
corepack enable
pnpm install
pnpm check   # lint, 포맷, 타입, 테스트, 문서 링크, 빌드, 패키지 설치 점검
```

## 문서

- [문서 지도](/docs/README.md)
- [플랫폼 변경·기능 현황](/docs/platform-changes.md): 앱 에이전트가 작업 시작 전에 확인하는 공통 기능 채택 상태
- [기여 가이드](/CONTRIBUTING.md): 브랜치, 커밋, 변경 파일(changeset), 언어 저장소와 함께 고치기
- [릴리스와 배포](/docs/guides/release.md)
- [언어 저장소에서 쓰기](/docs/guides/consuming.md)
