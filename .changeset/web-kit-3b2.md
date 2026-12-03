---
'@proginone/web-kit': minor
---

web-kit에 대시보드·개념·복습·단원 평가·튜터·온보딩·과정 화면을 옮겼습니다(3차 분리 3b-2). 라우트 본문은 `screens/*`의 화면 컴포넌트(`DashboardScreen`과 `dashboardBeforeLoad`, `ConceptScreen`, `CourseListScreen`, `CourseScreen`, `OnboardingScreen`과 `validateOnboardingSearch`, `ReviewTodayScreen`, `ReviewWeakScreen`, `ReviewProgressScreen`, `MistakesScreen`과 `validateMistakeSearch`, `MistakeScreen`)이고, 라우트 값(경로 인자, 검색값)은 props로 받습니다. `WebLanguageKit`에 과정 언어 이름(`codeLanguage.courseLabels`, 필수)과 참고 문서 링크 문구(`texts.referenceDocs`)를 더했습니다. 대시보드의 서버 연결 안내는 앱 이름(`displayName`)을 씁니다. `WEB_KIT_ROUTES`에 이 화면들이 링크하는 경로를 더했습니다.
