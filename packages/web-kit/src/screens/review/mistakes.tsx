import { MistakeNotes, type MistakeSearch } from '../../review/MistakeNotes.tsx';
import { ReviewHub } from '../../review/ReviewHub.tsx';

export type { MistakeSearch };

const id = (value: unknown) =>
  typeof value === 'string' && value.length > 0 && value.length <= 200 ? value : undefined;

/** The `/review/mistakes/` route's `validateSearch`: the filters live in the address. */
export function validateMistakeSearch(search: Record<string, unknown>): MistakeSearch {
  const out: MistakeSearch = {};
  const course = id(search['course']);
  const module = id(search['module']);
  const concept = id(search['concept']);
  if (course) out.course = course;
  if (module) out.module = module;
  if (concept) out.concept = concept;
  if (search['open'] === true || search['open'] === 1 || search['open'] === '1') out.open = true;
  if (search['sort'] === 'confident') out.sort = 'confident';
  return out;
}

/**
 * 오답 노트 (ui-ux.md 사이트맵 `/review/mistakes`). The route passes its search and replaces it
 * when a filter changes.
 */
export function MistakesScreen({
  search,
  onSearchChange,
}: {
  search: MistakeSearch;
  onSearchChange: (next: MistakeSearch) => void;
}) {
  return (
    <ReviewHub>
      <MistakeNotes search={search} onSearchChange={onSearchChange} />
    </ReviewHub>
  );
}
