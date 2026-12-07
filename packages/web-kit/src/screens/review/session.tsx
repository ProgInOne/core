import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { practiceSetQuery } from '../../api/queries.ts';
import { QueryState } from '../../shell/QueryState.tsx';
import { PracticeSession } from '../../practice/PracticeSession.tsx';
import { TutorProvider } from '../../tutor/TutorContext.tsx';
import { TutorButton, TutorLayout } from '../../tutor/TutorLayout.tsx';

import type { SessionSearch } from '../route-options.ts';

/** Title of a set opened here: review, weakness and "다시 풀기" (extra) sets. */
const HEADINGS: Partial<Record<string, string>> = {
  review: '오늘의 복습',
  weakness: '약점 집중',
  extra: '다시 풀기',
};

/**
 * 복습·약점 집중·다시 풀기 세트 진행 (`/review/session/$setId`): the practice layout (ui-ux.md 복습
 * 화면, 약점 집중). The route validates the search with `validateSessionSearch`.
 */
export function ReviewSessionScreen({ setId, search }: { setId: string; search: SessionSearch }) {
  const { i } = search;
  const navigate = useNavigate();
  const query = useQuery(practiceSetQuery(setId));
  return (
    <TutorProvider>
      <TutorLayout top={56}>
        <div className="practice-page">
          <QueryState query={query} notFoundTitle="연습 세트를 찾을 수 없어요">
            {(set) => (
              <PracticeSession
                set={set}
                index={i !== undefined && i <= set.items.length ? i - 1 : null}
                onIndexChange={(next) => {
                  void navigate({
                    to: '/review/session/$setId',
                    params: { setId },
                    search: next === null ? {} : { i: next + 1 },
                  });
                }}
                heading={HEADINGS[set.kind] ?? '연습'}
                barActions={<TutorButton />}
                lessonTitle={null}
                summaryActions={() => (
                  <>
                    {set.kind === 'extra' ? (
                      <Link
                        to="/review/mistakes"
                        className="pi-button pi-button--secondary pi-button--md no-underline"
                      >
                        오답 노트로
                      </Link>
                    ) : (
                      <Link
                        to="/review"
                        className="pi-button pi-button--secondary pi-button--md no-underline"
                      >
                        복습 화면으로
                      </Link>
                    )}
                    <Link
                      to="/"
                      className="pi-button pi-button--primary pi-button--md no-underline"
                    >
                      대시보드로
                    </Link>
                  </>
                )}
              />
            )}
          </QueryState>
        </div>
      </TutorLayout>
    </TutorProvider>
  );
}
