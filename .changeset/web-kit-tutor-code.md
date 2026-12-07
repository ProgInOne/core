---
'@proginone/web-kit': minor
---

서버에서 코드를 실행하는 앱(`run.kind: 'server'`)도 코드 문제에서 튜터 질문과 AI 힌트에 학습자 코드(`currentCode`)를 보냅니다. 코드는 `exercises.draftFiles(answer)`에서 만들고, 마지막 실행 결과는 지금처럼 `client`일 때만 보냅니다. AI 설정의 "AI에 보내는 정보"도 이에 맞춰 "코드 문제의 내 코드"를 적습니다. 요청 한도에 맞춰 자르는 `tutorCodeFiles`(`practice/tutor-code`)를 내보냅니다.
