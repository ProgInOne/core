import type { McqMultiAnswer, McqSingleAnswer } from '@proginone/exercise-core';
import { McqMulti } from './McqMulti.tsx';
import { McqSingle } from './McqSingle.tsx';
import { TrueFalse, type TrueFalseDraft } from './TrueFalse.tsx';
import type { ChoiceAnswerByType, ChoiceExercise, ChoiceTypeId } from './choice-model.ts';

// The renderers of the language-neutral choice types; their answer model is `choice-model.ts`.
// A language repository's own renderer switch delegates these three types here (D-096).

export interface ChoiceRendererProps {
  exercise: ChoiceExercise;
  value: ChoiceAnswerByType[ChoiceTypeId];
  onChange: (answer: NonNullable<ChoiceAnswerByType[ChoiceTypeId]>) => void;
  disabled?: boolean;
  labelledBy?: string;
  /** mcq_single: correct option revealed after grading. */
  correctOptionId?: string | null;
}

/** Picks the renderer for a choice exercise. */
export function ChoiceRenderer(props: ChoiceRendererProps) {
  const { exercise, value, onChange, correctOptionId } = props;
  const base = {
    disabled: props.disabled ?? false,
    ...(props.labelledBy === undefined ? {} : { labelledBy: props.labelledBy }),
  };
  switch (exercise.typeId) {
    case 'mcq_single':
      return (
        <McqSingle
          {...base}
          spec={exercise.spec}
          value={value as McqSingleAnswer | null}
          onChange={onChange}
          correctOptionId={correctOptionId ?? null}
        />
      );
    case 'mcq_multi':
      return (
        <McqMulti
          {...base}
          spec={exercise.spec}
          value={value as McqMultiAnswer}
          onChange={onChange}
        />
      );
    case 'true_false':
      return (
        <TrueFalse
          {...base}
          spec={exercise.spec}
          value={value as TrueFalseDraft}
          onChange={onChange}
        />
      );
  }
}
