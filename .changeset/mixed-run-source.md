---
'@proginone/server-kit': minor
'@proginone/web-kit': minor
---

실행 방식이 다른 문제 유형을 한 앱에서 쓸 수 있도록 `LanguageKit.runSource`와 `WebLanguageKit.run`이 유형별 resolver를 받습니다. React는 브라우저(`client`), Next.js는 서버(`server`)에서 실행하는 앱처럼 한 학습 흐름에 두 방식을 섞을 수 있습니다. 기존 단일 `RunSource`/`run` 값은 그대로 동작합니다.

- `RunSourceResolver`/`WebRunResolver`: `resolve(typeId, spec)`이 문제 유형의 실행 방식을 고릅니다. 서버는 검증한 전체 spec을, 웹은 공개 spec을 받습니다.
- 실행 계획 라우트는 resolver가 있으면 열리고, `server` 유형은 409로 거절합니다.
- 채점·실행 결과 저장·튜터의 실행 결과·"실행 환경" 안내가 모두 그 문제의 실행 방식을 따릅니다.
