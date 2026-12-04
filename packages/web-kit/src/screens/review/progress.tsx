import { MasteryChangesView } from '../../review/MasteryChangesView.tsx';
import { ReviewHub } from '../../review/ReviewHub.tsx';

/** 숙련도 변화 (FR-DASH-04, D-046: the fourth review section). */
export function ReviewProgressScreen() {
  return (
    <ReviewHub>
      <MasteryChangesView />
    </ReviewHub>
  );
}
