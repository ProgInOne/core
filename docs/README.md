# 문서 지도

이 저장소의 문서 목록과 읽는 순서입니다.
문서 작성 규칙은 `ProgInOne/javascript`의 [문서 작성 규칙][doc-style]을 그대로 따릅니다.

[doc-style]: https://github.com/ProgInOne/javascript/blob/develop/docs/documentation-style.md

## 처음 읽을 문서

1.  [README](/README.md): 저장소의 목적과 패키지 목록
1.  [기여 가이드](/CONTRIBUTING.md): 작업 흐름과 브랜치 규칙

## 개발 가이드

| 문서 | 내용 |
|---|---|
| [릴리스와 배포](guides/release.md) | 버전 정하기, `next` 사전 배포판, 정식 릴리스, 배포 워크플로 |
| [언어 저장소에서 쓰기](guides/consuming.md) | 레지스트리 설정, 토큰, 버전 고르기, 로컬에서 함께 고치기 |

## 설계

| 문서 | 내용 |
|---|---|
| [3차 분리](design/third-extraction.md) | 언어 저장소의 서버·웹 공통 부분을 층별로 옮기는 계획(user.db → 학습 서비스·라우트 → 웹 화면) |

## 플랫폼 현황

| 문서 | 내용 |
|---|---|
| [플랫폼 변경·기능 현황](platform-changes.md) | JavaScript·Go·React Next 앱의 공통 기능 채택 상태와 core 릴리스별 앱 할 일. 앱 에이전트가 작업 시작 전에 확인하고, 기능을 더하거나 받아들일 때 자기 열을 갱신합니다 |

## 다른 저장소에 있는 문서

공통 패키지의 설계는 처음 만든 `ProgInOne/javascript`의 설계 문서에 있습니다.
패키지를 옮길 때 각 패키지 README에서 해당 설계 문서로 링크합니다.

- [결정 기록][decisions]: D-087(언어 추가 구조), D-090(이 저장소와 배포·브랜치 방식)
- [시스템 아키텍처 설계 > 언어 확장 구조][arch]
- [용어집][glossary]

[decisions]: https://github.com/ProgInOne/javascript/blob/develop/docs/decisions.md
[arch]: https://github.com/ProgInOne/javascript/blob/develop/docs/design/system-architecture.md#언어-확장-구조
[glossary]: https://github.com/ProgInOne/javascript/blob/develop/docs/glossary.md
