import { BackToNotes, MistakeDetailView } from '../../review/MistakeDetailView.tsx';
import { ReviewHub } from '../../review/ReviewHub.tsx';

/** One mistake note (ui-ux.md 오답 노트: "풀이 다시 보기"). */
export function MistakeScreen({ exerciseId }: { exerciseId: string }) {
  return (
    <ReviewHub>
      <BackToNotes />
      <MistakeDetailView key={exerciseId} exerciseId={exerciseId} />
    </ReviewHub>
  );
}
