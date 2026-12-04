import { MistakeNotes, type MistakeSearch } from '../../review/MistakeNotes.tsx';
import { ReviewHub } from '../../review/ReviewHub.tsx';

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
