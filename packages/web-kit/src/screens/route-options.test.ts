/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateMistakeSearch, validateOnboardingSearch } from './route-options.ts';

describe('route options', () => {
  it('import no screen, so the routes keep the screens out of the first load', () => {
    const source = readFileSync(join(import.meta.dirname, 'route-options.ts'), 'utf8');
    const runtime = [...source.matchAll(/^import (?!type )[^;]*? from '([^']+)';/gm)].map(
      (m) => m[1],
    );
    expect(runtime).toEqual(['@tanstack/react-router', '../api/queries.ts']);
  });

  it('keep only valid search values', () => {
    expect(validateOnboardingSearch({ step: 'goal' })).toEqual({ step: 'goal' });
    expect(validateOnboardingSearch({ step: 'nope' })).toEqual({});
    expect(
      validateMistakeSearch({ course: 'c', module: '', open: '1', sort: 'x', extra: 1 }),
    ).toEqual({ course: 'c', open: true });
  });
});
