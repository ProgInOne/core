---
'@proginone/server-kit': minor
'@proginone/shared': minor
---

server-kit에 학습층을 더했습니다(3차 분리 2b). content.db 읽기, 학습·연습·복습·튜터 서비스, 템플릿 문제, 코드 초안, 연습 돌아보기, 앱 구성(`createApp`)과 그 라우트를 JavaScript 앱에서 옮겼습니다. 앱은 언어 묶음 `LanguageKit`을 넘깁니다. 여기에는 문제 유형 레지스트리, 실행 방식(`client`: 브라우저 실행 결과를 검증해 저장, `server`: 서버 `CodeRunner`로 실행), 언어 유형의 풀이·답안 보기, 코드 초안 대상이 들어갑니다. 언어별 라우트와 호스트는 `createApp`의 `extensions`로 더합니다. shared: `POST /exercises/:id/try-attempts`의 `runResult`가 선택 항목이 됐습니다(서버에서 실행하는 언어는 보내지 않음).
