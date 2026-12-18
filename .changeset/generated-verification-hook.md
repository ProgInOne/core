---
'@proginone/server-kit': minor
---

`LanguageKit.generatedVerificationNeedsRun(typeId, spec)`을 더합니다. AI 생성 모의고사(D-104)가
생성 문제 후보를 실행 검증으로 보낼지 유형·스펙별로 정할 수 있습니다. 없으면 그 유형의
`requiresRun`(채점에 실행이 필요한지)을 씁니다. 채점에 실행이 필요 없는 유형(예: `find_bug_line`)도
생성 코드를 실제로 실행해 확인하도록 켤 수 있습니다.
