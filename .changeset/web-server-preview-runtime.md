---
'@proginone/web-kit': minor
---

서버 실행(`server`) 문제에 선택적 `useItemRuntime`을 둘 수 있게 합니다. 서버가 채점하는 문제(예: Next.js)도 미리보기·실행 버튼·튜터용 런타임을 화면에 붙일 수 있고, `PracticeItem`은 `server` 실행에서 `beforeSubmit`을 부르지 않아 브라우저 실행 결과를 보내지 않습니다. 기존 `server` 값과 `client` 동작은 그대로입니다.
