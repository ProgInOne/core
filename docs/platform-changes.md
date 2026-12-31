# 플랫폼 변경·기능 현황

JavaScript·Go·React Next 앱이 공통 패키지(`@proginone/*`) 변화와 다른 앱의 기능을 스스로 확인하기 위한 한 장짜리 현황표입니다.
어떤 기능이 있어야 하는지, 어느 앱에 반영됐는지, 공통 패키지 버전을 올릴 때 앱이 무엇을 해야 하는지만 적습니다.
결정의 이유와 세부 설계는 각 저장소의 결정 기록·설계 문서·변경 이력을 링크합니다.

- 최종 수정: 2026-12-31 (core `v0.21.0` 기준)
- 작성 규칙: [문서 작성 규칙](https://github.com/ProgInOne/javascript/blob/develop/docs/documentation-style.md)

## 읽는 법

- **작업 시작 전**: 내 앱의 `미적용` 항목과 아래 [core 릴리스별 앱 할 일](#core-릴리스별-앱-할-일)을 확인합니다.
- **공통 기능을 더하거나 바꿀 때**: core PR에서 [공통 기능 현황](#공통-기능-현황)에 행을 더하거나 고치고, 릴리스 때 [릴리스별 할 일](#core-릴리스별-앱-할-일)에 한 줄을 더합니다.
- **다른 앱의 기능을 받아들일 때**: 그 앱 PR에서 자기 앱 열만 `미적용` → `적용 (#PR)`으로 바꿉니다. 다른 앱 열은 건드리지 않습니다.
- **모르면 `확인 필요`**: 소스나 PR을 확인하지 않은 상태를 추측으로 `적용`이라고 적지 않습니다.
- 이 문서에는 changeset이 필요 없습니다.

상태 표기:

| 표기 | 뜻 |
|---|---|
| `적용 (#PR)` | 앱에 반영됨. 괄호는 그 앱 저장소의 PR·커밋 번호 |
| `미적용` | 앱에 아직 없음. 필요하면 작업 목록에 올림 |
| `해당 없음` | 그 앱의 실행 방식·구성에 필요하지 않음(사유를 함께 적음) |
| `확인 필요` | 반영 여부를 아직 확인하지 않음 |
| `예정` | core에 아직 없어 모든 앱이 기다리는 중 |

## 앱과 공통 패키지

| 앱 | 저장소 | 표시 이름 · 포트 | 쓰는 공통 패키지 (2026-12-31) |
|---|---|---|---|
| JavaScript | [`ProgInOne/javascript`](https://github.com/ProgInOne/javascript) | ProgInOne · 4310 | `^0.21.0` |
| Go | [`ProgInOne/go`](https://github.com/ProgInOne/go) | ProgInOne Go · 4311 | `^0.21.0` |
| React Next | [`ProgInOne/react-next`](https://github.com/ProgInOne/react-next) | ProgInOne React Next · 4320 | `^0.21.0` |
| 공통 | [`ProgInOne/core`](https://github.com/ProgInOne/core) | — | 최신 정식 `v0.21.0` |

- 버전은 각 앱의 `apps/web/package.json`·`apps/server/package.json`·`tools/content-cli/package.json` 중 대표 값을 적습니다.
- 공통 패키지 버전을 올린 앱은 이 표의 자기 행과 위 기능 표의 해당 상태를 함께 갱신합니다.
- 앱을 새로 만들면 이 표와 [공통 기능 현황](#공통-기능-현황)에 열을 더합니다.

## 공통 기능 현황

| ID | 기능 | 필요 core | JavaScript | Go | React Next | 설명·근거 |
|---|---|---|---|---|---|---|
| F-01 | 콘텐츠 도구를 `@proginone/content-kit`으로 전환 | 0.12.0 | 적용 ([#75](https://github.com/ProgInOne/javascript/pull/75)) | 적용 ([#63](https://github.com/ProgInOne/go/pull/63)) | 적용 (처음부터 `content-kit` 사용) | `content-cli`에 남기는 것은 언어 묶음(`ContentLanguageKit`)과 실행 검증뿐. [언어 저장소에서 쓰기](/docs/guides/consuming.md) |
| F-02 | 템플릿 엔진 seed를 64비트 `bigint`으로 주고받기 | 0.13.0 | 적용 — 16진 문자열 어댑터 제거 ([#77](https://github.com/ProgInOne/javascript/pull/77)) | 적용 — 별도 어댑터 없음(`content-kit` `^0.21.0`) | 적용 — 별도 어댑터 없음(`content-kit` `^0.21.0`) | `TemplateEngine`의 `sampleSeeds`·`instantiateTemplate`이 `bigint`을 받음. 변형 ID·기대값 해시 유지 |
| F-03 | 문제 유형별 실행 방식 resolver(`LanguageKit.runSource`, `WebLanguageKit.run`) | 0.14.0 | 해당 없음 (브라우저 실행 하나) | 해당 없음 (`go-runner` 하나) | 적용 ([#24](https://github.com/ProgInOne/react-next/pull/24), D-024) | 한 앱에서 `client`/`server` 실행 유형을 섞을 때 resolver를 넘김. 기존 단일 `RunSource`/`run` 값도 그대로 동작 |
| F-04 | 다시 맞힌 문제의 숙련도 가중치만 ×0.7(`W_retry`, `ENGINE_VERSION` 1.5.0) | 0.15.0 | 적용 ([#81](https://github.com/ProgInOne/javascript/pull/81), D-103) | 적용 — `^0.15.0` 이상 ([#67](https://github.com/ProgInOne/go/pull/67)) | 적용 — `^0.21.0` | core 의존성만 올리면 자동 적용. 앱 결정 기록과 `learning-engine.md`의 워크드 예제·표를 core `0.15.0` 값으로 갱신. [AI·학습 설계](https://github.com/ProgInOne/javascript/blob/develop/docs/design/learning-engine.md) |
| F-05 | AI 생성 모의고사 기반(생성·검증·시험·결과, `MockExamService`·`/mock-exams`) | 0.16.0 | 적용 ([#83](https://github.com/ProgInOne/javascript/pull/83), [#85](https://github.com/ProgInOne/javascript/pull/85)) | 적용 ([#72](https://github.com/ProgInOne/go/pull/72)) — 서버 실행(`go-runner`) 검증 | 적용 ([#26](https://github.com/ProgInOne/react-next/pull/26)) | 앱 할 일: `MockExamService` 배선, `generated-exercises` 실행 계획·판정 확장 라우트, 모의고사 화면과 생성 문제 검증 핸드셰이크. 결과는 숙련도·FSRS·단원 진도에 반영하지 않음. [D-104](https://github.com/ProgInOne/javascript/blob/develop/docs/decisions.md), [AI 시스템](https://github.com/ProgInOne/javascript/blob/develop/docs/design/ai-system.md) |
| F-06 | 생성 문제 실행 검증 대상 훅 `LanguageKit.generatedVerificationNeedsRun` | 0.17.0 | 적용 — `find_bug_line`에 켬 ([#84](https://github.com/ProgInOne/javascript/pull/84)) | 적용 — `find_bug_line`에 켬 ([#72](https://github.com/ProgInOne/go/pull/72)) | 적용 ([#26](https://github.com/ProgInOne/react-next/pull/26)) | 없으면 유형의 `requiresRun`을 씀. 채점에 실행이 필요 없는 유형(예: `find_bug_line`)도 생성 코드를 실행해 검증하려면 훅을 구현 |
| F-07 | 모의고사 조건 미달 경고 대화상자와 AI 사용량 새로 읽기(`AiUsageSync`, availability 30초·포커스 재조회) | 0.16.0 (core 변경 없음) | 적용 ([#85](https://github.com/ProgInOne/javascript/pull/85)) | 적용 ([#72](https://github.com/ProgInOne/go/pull/72)) | 적용 ([#26](https://github.com/ProgInOne/react-next/pull/26)) | 만들기 버튼은 열어 두고 누를 때 최신 사용량을 다시 읽어 조건이 안 되면 사유를 대화상자로 보여 줌. `aiStatusKey` 캐시를 30초마다·창 포커스 시 `GET /ai/status`로 갱신(이미 연결된 `ready`/`rate_limited`일 때만). AI 설정·머리글 표시가 같은 캐시를 쓰므로 적용하면 사용량 표시가 최신으로 유지됨. [AI 시스템](https://github.com/ProgInOne/javascript/blob/develop/docs/design/ai-system.md) |
| F-08 | 서버 실행 제출 전 컨텍스트 검증과 선택적 `useItemRuntime`(미리보기 런타임) | 0.18.0 | 해당 없음 (브라우저 실행) | 적용 ([#71](https://github.com/ProgInOne/go/pull/71)) — 0.18.0 올림으로 제출 전 검증 포함, 미리보기 런타임은 선택(Go 렌더러가 직접 실행) | 적용 ([#24](https://github.com/ProgInOne/react-next/pull/24), [#25](https://github.com/ProgInOne/react-next/pull/25), D-024) | `server` 실행 앱이 미리보기·실행 버튼·튜터용 런타임을 붙이고, 제출 전 항목·세트 검증을 먼저 거쳐 거부될 요청은 컨테이너를 시작하지 않음 |
| F-09 | 상단 메뉴 확장점(web-kit `AppHeader`의 `navItems`) | 0.19.0 ([#86](https://github.com/ProgInOne/core/pull/86)) | 적용 — 모의고사 링크 ([#87](https://github.com/ProgInOne/javascript/pull/87)) | 적용 — 모의고사 링크 ([#72](https://github.com/ProgInOne/go/pull/72)) | 적용 — 모의고사 링크 ([#28](https://github.com/ProgInOne/react-next/pull/28)) | 앱이 `WebKitExtensions.navItems`로 `{ to, label }` 항목을 넘기면 `AppHeader`가 대시보드·과정·복습 다음에 넣음(넓은 화면 인라인 메뉴·좁은 화면 메뉴 둘 다, 하위 경로에서도 현재 항목). 머리글이 바뀌므로 각 앱의 시각 회귀 기준선을 다시 만듦 |
| F-10 | 단원 평가 결과의 내 답(`AssessmentResultItem.answer`) | 0.20.0 ([#97](https://github.com/ProgInOne/core/pull/97)) | 적용 ([#89](https://github.com/ProgInOne/javascript/pull/89)) | 적용 ([#81](https://github.com/ProgInOne/go/pull/81)) | 적용 ([#29](https://github.com/ProgInOne/react-next/pull/29)) | 평가 종료 화면의 문항마다 "정답" 위에 마지막 제출 답(`SolutionView`)을 보여 줌(건너뛴 문항은 "답하지 않고 건너뛴 문제예요."). 응답 필드 추가라 앱 코드 변경 없이 core 의존성 올림으로 적용됨 |
| F-11 | 복습 세트 문제 순환(`review.repeatBlockDays`, `ENGINE_VERSION` 1.6.0) | 0.21.0 ([#103](https://github.com/ProgInOne/core/pull/103)) | 적용 ([#91](https://github.com/ProgInOne/javascript/pull/91)) | 적용 ([#83](https://github.com/ProgInOne/go/pull/83)) | 적용 ([#30](https://github.com/ProgInOne/react-next/pull/30)) | 복습 세트가 최근 30일 안에 낸 변형 그룹을 다른 후보가 있으면 피하고, 난이도 적합보다 미출제·가장 오래된 변형 그룹을 먼저 골라 개념 안의 문제를 돌려 씀(후보가 하나뿐일 때만 반복). 응답·API 변경 없이 core 의존성 올림으로 적용 |

## core 릴리스별 앱 할 일

릴리스 날짜는 core 태그 `v<버전>` 기준입니다. 앱이 버전을 올리기만 하면 되는 경우와 소스·설정을 고쳐야 하는 경우를 구분합니다.

| core 버전 | 날짜 | 바뀐 것 | 앱이 할 일 | 반영 현황 |
|---|---|---|---|---|
| `0.12.0` | 2026-12-11 | 콘텐츠 도구를 `@proginone/content-kit`으로 분리 ([#61](https://github.com/ProgInOne/core/pull/61)) | `content-cli`를 `content-kit`으로 전환하고 앱에는 언어 묶음과 실행 검증만 남김 | JS [#75](https://github.com/ProgInOne/javascript/pull/75) · Go [#63](https://github.com/ProgInOne/go/pull/63) · React Next 처음부터 적용 |
| `0.13.0` | 2026-12-11 | 템플릿 엔진 seed `bigint` ([#64](https://github.com/ProgInOne/core/pull/64)) | 16진 문자열 seed 어댑터가 있으면 제거 | JS [#77](https://github.com/ProgInOne/javascript/pull/77) · Go·React Next 어댑터 없음 |
| `0.14.0` | 2026-12-14 | 문제 유형별 실행 방식 resolver ([#68](https://github.com/ProgInOne/core/pull/68)) | `client`/`server` 실행 유형을 섞는 앱만 resolver를 넘김 | React Next [#24](https://github.com/ProgInOne/react-next/pull/24) · JS·Go 해당 없음 |
| `0.15.0` | 2026-12-15 | 다시 맞힌 문제 숙련도 가중치 ×0.7 ([#71](https://github.com/ProgInOne/core/pull/71)) | 의존성 올림. 앱의 학습 엔진 문서·워크드 예제를 새 값으로 갱신 | JS [#81](https://github.com/ProgInOne/javascript/pull/81) · Go [#67](https://github.com/ProgInOne/go/pull/67) · React Next `0.18.0`에 포함 |
| `0.16.0` | 2026-12-18 | AI 생성 모의고사 기반 ([#74](https://github.com/ProgInOne/core/pull/74)) | `MockExamService` 배선, `generated-exercises` 실행 계획·판정 확장, 모의고사 화면·검증 핸드셰이크 (F-05·F-07) | JS [#83](https://github.com/ProgInOne/javascript/pull/83) · [#85](https://github.com/ProgInOne/javascript/pull/85) · Go [#72](https://github.com/ProgInOne/go/pull/72) · React Next [#26](https://github.com/ProgInOne/react-next/pull/26) |
| `0.17.0` | 2026-12-18 | 생성 문제 실행 검증 대상 훅 ([#77](https://github.com/ProgInOne/core/pull/77)) | 모의고사를 켠 앱은 `generatedVerificationNeedsRun` 구현 (F-06) | JS [#84](https://github.com/ProgInOne/javascript/pull/84) · Go [#72](https://github.com/ProgInOne/go/pull/72) · React Next [#26](https://github.com/ProgInOne/react-next/pull/26) |
| `0.18.0` | 2026-12-18 | 서버 실행 제출 전 컨텍스트 검증·미리보기 런타임 ([#80](https://github.com/ProgInOne/core/pull/80), [#81](https://github.com/ProgInOne/core/pull/81)) | `server` 실행 앱은 `useItemRuntime`과 resolver를 연결 (F-08) | React Next [#24](https://github.com/ProgInOne/react-next/pull/24) · [#25](https://github.com/ProgInOne/react-next/pull/25) · JS 해당 없음 · Go [#71](https://github.com/ProgInOne/go/pull/71)(제출 전 검증 포함, 미리보기 런타임은 선택) |
| `0.19.0` | 2026-12-22 | `AppHeader` 앱 메뉴 확장 `navItems` ([#86](https://github.com/ProgInOne/core/pull/86)) | 앱 전용 상단 메뉴 항목을 `WebKitExtensions.navItems`로 넘김 (F-09). 머리글 시각 회귀 기준선 재생성 | JS [#87](https://github.com/ProgInOne/javascript/pull/87) · Go [#72](https://github.com/ProgInOne/go/pull/72)(모의고사 링크) · React Next [#28](https://github.com/ProgInOne/react-next/pull/28)(모의고사 링크) |
| `0.20.0` | 2026-12-30 | 단원 평가 결과에 학습자의 답 `answer` 추가 ([#97](https://github.com/ProgInOne/core/pull/97)) | 의존성 올림(추가 작업 없음). 평가 종료 화면 문항이 내 답을 보여 주고(건너뜀 안내 포함, F-10) 평가 결과 시각 기준선을 다시 만듦 | JS [#89](https://github.com/ProgInOne/javascript/pull/89) · Go [#81](https://github.com/ProgInOne/go/pull/81)(0.20.0 올림으로 자동) · React Next [#29](https://github.com/ProgInOne/react-next/pull/29)(0.20.0 올림으로 자동) |
| `0.21.0` | 2026-12-31 | 복습 세트 변형 그룹 순환 ([#103](https://github.com/ProgInOne/core/pull/103)) | 의존성 올림(추가 작업 없음). 복습 세트 문제 선택 순서가 바뀜(F-11, `ENGINE_VERSION` 1.6.0). 앱의 학습 엔진 문서에 구현 메모(D-105) 추가 | JS [#91](https://github.com/ProgInOne/javascript/pull/91) · Go [#83](https://github.com/ProgInOne/go/pull/83)(0.21.0 올림으로 자동) · React Next [#30](https://github.com/ProgInOne/react-next/pull/30)(0.21.0 올림으로 자동) |

## 앱별 고유 기능(참고)

공통으로 맞출 필요는 없지만 다른 앱이 참고할 만한 큰 기능입니다. 세부는 각 저장소의 결정 기록·변경 이력을 봅니다.

| 앱 | 고유 기능 | 근거 |
|---|---|---|
| JavaScript | 브라우저 코드 실행 샌드박스, HTML·CSS·JavaScript 콘텐츠와 프로젝트 실습 화면, AI 생성 모의고사 | [결정 기록](https://github.com/ProgInOne/javascript/blob/develop/docs/decisions.md), [변경 이력](https://github.com/ProgInOne/javascript/blob/develop/CHANGELOG.md) |
| Go | 학습자 Go로 `wasip1` 컴파일·격리 실행하는 `go-runner`, Go 코드 문제 유형(`predict_output`·`implement_function`·`fix_bug`·`fill_blank`·소스 구조 검사) | [결정 기록 G-002~G-005](https://github.com/ProgInOne/go/blob/develop/docs/decisions.md), [변경 이력](https://github.com/ProgInOne/go/blob/develop/CHANGELOG.md) |
| React Next | 브라우저 React/JSX 러너와 Next.js 격리 컨테이너 서버 러너(`next-runner`), Next 서버 실행 미리보기 런타임 | [결정 기록 D-024](https://github.com/ProgInOne/react-next/blob/develop/docs/decisions.md), [변경 이력](https://github.com/ProgInOne/react-next/blob/develop/CHANGELOG.md) |

## 갱신 규칙

1.  **공통 기능**: core PR에서 기능 표에 행을 더하거나 상태를 바꿉니다. `필요 core`에는 그 기능이 들어간 첫 정식 버전을 적고, 근거 PR·문서를 링크합니다.
2.  **core 릴리스**: 릴리스 PR에서 릴리스 표에 한 줄을 더합니다. "앱이 할 일"은 의존성 올림만으로 되는지, 소스·설정을 고쳐야 하는지 구분해 씁니다.
3.  **앱 적용**: 앱 PR에서 자기 앱 열만 `적용 (#PR)`로 바꿉니다. 앱마다 옮길 내용이 다르면 설명 칸에 아주 짧게 덧붙이고, 자세한 내용은 그 앱의 결정 기록·CHANGELOG에 씁니다.
4.  **확인하지 않은 것**: `확인 필요`로 두고, 확인한 에이전트가 자기 앱 열만 바꿉니다.
5.  **없어진 기능**: 행을 지우지 않고 상태를 `해당 없음`이나 `중단`으로 바꾸며 사유와 결정 번호를 적습니다.
6.  **앱 추가**: 새 앱 저장소를 시작하면 [앱과 공통 패키지](#앱과-공통-패키지)에 행을, 기능 표에 열을 더하고, 그 저장소의 문서 지도에서 이 문서를 링크합니다.
