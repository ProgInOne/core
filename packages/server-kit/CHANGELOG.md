# @proginone/server-kit

## 0.4.0

### Minor Changes

- c7b72a4: 새 패키지: 언어 앱 서버의 공통 기반층(설정 읽기, 로그, 실행 잠금, HTTP 오류·보안·정적 파일, 설정·백업·초기화·AI 제공자 서비스와 라우트)을 JavaScript 앱에서 옮겨 왔습니다(3차 분리 2a). 앱은 `AppIdentity`(표시 이름, 데이터 폴더, 기본 포트, 웹 개발 포트)를 넘기고, 앱 설정은 `loadConfig`의 `extend`로, JavaScript 실행 셸 호스트는 `security`의 `extraHosts`로 더합니다. 동작은 바꾸지 않았고, 하나만 달라졌습니다: `writeConfigValue`는 쓰는 키만 검증하고 나머지 키(앱 확장 키 포함)는 그대로 둡니다.

### Patch Changes

- Updated dependencies [718e93f]
  - @proginone/learner-store@0.4.0
  - @proginone/ai@0.4.0
  - @proginone/exercise-core@0.4.0
  - @proginone/shared@0.4.0
