/**
 * Every path the shared screens link or navigate to. The apps' file routes cannot be seen from
 * this package (TanStack Router `Register`), so each app tests that its route tree has them all
 * (docs/design/third-extraction.md "라우트는 앱에 남김").
 */
export const WEB_KIT_ROUTES = [
  '/',
  '/onboarding',
  '/courses',
  '/courses/$courseId',
  '/learn/$lessonId',
  '/concepts/$conceptId',
  '/review',
  '/review/weak',
  '/review/progress',
  '/review/mistakes',
  '/review/mistakes/$exerciseId',
  '/review/session/$setId',
  '/settings/goals',
  '/settings/learning',
  '/settings/ai',
  '/settings/appearance',
  '/settings/data',
] as const;

export type WebKitRoute = (typeof WEB_KIT_ROUTES)[number];
