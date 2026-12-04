import { ReviewHub } from '../../review/ReviewHub.tsx';
import { WeakFocus } from '../../review/WeakFocus.tsx';

/** 약점 집중 (ui-ux.md 사이트맵 `/review/weak`). */
export function ReviewWeakScreen() {
  return (
    <ReviewHub>
      <WeakFocus />
    </ReviewHub>
  );
}
