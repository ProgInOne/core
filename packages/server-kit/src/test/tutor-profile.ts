import { defineTutorProfile } from '@proginone/ai';

/** The test language's tutor wording (the language apps define their own). */
export const TUTOR_PROFILE = defineTutorProfile({
  id: 'test',
  version: 1,
  tutorRole: '프로그래밍 튜터',
  subjects: '프로그래밍 기초',
  experience: '프로그래밍',
  scope: '프로그래밍 기초',
  termExample: '변수(variable)',
  terms: ['변수', '함수', '반환값'],
});
