---
'@proginone/web-kit': minor
---

라우트 옵션(`dashboardBeforeLoad`, `validateOnboardingSearch`, `validateMistakeSearch`)을 화면 모듈에서 `screens/route-options`로 옮겼습니다. 라우트 코드 분할은 옵션을 첫 화면 번들에 남기고 화면만 지연 로드하므로, 옵션을 화면 모듈에서 가져오면 그 화면 전체가 첫 화면 번들에 들어갔습니다(Go 앱 첫 화면 JS 224.8 → 192.1 KiB gzip).
