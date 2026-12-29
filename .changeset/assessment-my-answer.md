---
'@proginone/shared': minor
'@proginone/server-kit': minor
'@proginone/web-kit': minor
---

단원 평가 결과(`AssessmentResultItem`)에 학습자가 마지막으로 제출한 답 `answer`를
`SolutionView` 모양으로 더하고(만점·건너뜀·해석할 수 없는 옛 답은 `none`), 평가 종료 화면의
문항마다 "내 답"을 "정답" 위에 보여 줍니다. 건너뛴 문항은 "답하지 않고 건너뛴 문제예요."로
표시합니다. 응답 필드 추가만 있고 기존 필드는 그대로입니다.
