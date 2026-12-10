import { describe, expect, it } from 'vitest';
import { checkContent } from './check.ts';
import { writeContent } from './test/fixture.ts';
import { testLanguage } from './test/language.ts';

describe('language rules', () => {
  it('runs per exercise, per lesson and per module at the common check points', () => {
    const seen: string[] = [];
    const language = testLanguage({
      rules: {
        exercise: (context, lesson, exercise) => {
          seen.push(`exercise ${exercise.data.id}`);
          if (exercise.data.id.endsWith('.mcq-what-is-console'))
            context.diagnostics.warn(exercise.file, 'language exercise rule');
        },
        lesson: (context, lesson) => {
          seen.push(`lesson ${lesson.meta.data.id}`);
          if (context.compiled !== null)
            context.diagnostics.warn(lesson.meta.file, 'language lesson rule');
        },
        module: (context, module) => {
          seen.push(`module ${module.meta.data.id}`);
          context.diagnostics.warn(module.meta.file, 'language module rule');
        },
      },
    });
    const { diagnostics } = checkContent(writeContent(), { language });
    const messages = diagnostics.items.map((d) => d.message);
    expect(messages).toContain('language exercise rule');
    expect(messages).toContain('language lesson rule');
    expect(messages).toContain('language module rule');
    expect(seen).toEqual(
      expect.arrayContaining([
        'lesson js-basics.start.first-program',
        'exercise js-basics.start.first-program.mcq-what-is-console',
        'module js-basics.start',
      ]),
    );
  });
});
