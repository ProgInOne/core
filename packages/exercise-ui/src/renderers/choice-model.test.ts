/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

describe('choice-model', () => {
  it('loads no renderer or React, so a language model can stay in the first load', () => {
    const source = readFileSync(join(import.meta.dirname, 'choice-model.ts'), 'utf8');
    const runtime = [...source.matchAll(/^import (?!type )[^;]*? from '([^']+)';/gm)].map(
      (m) => m[1],
    );
    expect(runtime).toEqual(['@proginone/exercise-core']);
  });
});
