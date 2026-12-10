import { describe, expect, it } from 'vitest';
import { checkContent } from './check.ts';
import type { QuantityLanguageKit } from './language.ts';
import {
  checkQuantities,
  findQuantityViolations,
  measureQuantities,
  quantityLevel,
} from './quantity.ts';
import { renderReport } from './report.ts';
import { Diagnostics } from './diagnostics.ts';
import type { ContentSource } from './load.ts';
import { writeContent } from './test/fixture.ts';
import { TEST_LANGUAGE, TEST_QUANTITY, testLanguage } from './test/language.ts';

const load = (): ContentSource => checkContent(writeContent(), { language: TEST_LANGUAGE }).source;

describe('measureQuantities', () => {
  it('counts approved practice items, not body items or drafts', () => {
    const report = measureQuantities(load(), TEST_QUANTITY);
    const unit = report.units[0];
    // Only the practice mcq counts; the check and try items do not, and all are approved.
    expect(unit).toMatchObject({ lessonId: 'js-basics.start.first-program', count: 1, drafts: 0 });
    expect(unit?.byCategory).toMatchObject({ concept: 1 });
    expect(report.concepts.find((c) => c.conceptId === 'js.basics.console-log')?.count).toBe(1);
  });
});

describe('findQuantityViolations', () => {
  it('reports unit and concept shortfalls with the language levels', () => {
    const violations = findQuantityViolations(load(), TEST_QUANTITY);
    expect(violations.map((v) => v.rule)).toEqual(
      expect.arrayContaining(['unit-count', 'concept-min', 'type-diversity']),
    );
    expect(quantityLevel(TEST_QUANTITY, 'test', 'unit-count')).toBe('error');
  });

  it('exempts a course from type diversity when the language says so', () => {
    const exemptions: QuantityLanguageKit = {
      ...TEST_QUANTITY,
      exemptFromDiversity: () => true,
    };
    const violations = findQuantityViolations(load(), exemptions);
    expect(violations.some((v) => v.rule === 'type-diversity')).toBe(false);
  });

  it('turns violations into diagnostics with the rule severity', () => {
    const diag = new Diagnostics('/content');
    checkQuantities(load(), diag, TEST_QUANTITY);
    expect(diag.items.filter((d) => d.level === 'error').map((d) => d.message)).toEqual(
      expect.arrayContaining([
        expect.stringContaining('[unit-count] 승인된 연습 문제 1개 / 기준 2~4개 (시험 core 단원)'),
        expect.stringContaining('[concept-min]'),
      ]),
    );
    expect(diag.items.filter((d) => d.level === 'warning').map((d) => d.message)).toEqual(
      expect.arrayContaining([expect.stringContaining('[type-diversity]')]),
    );
  });

  it('runs only when the option and the language quantity are both present', () => {
    const without = checkContent(writeContent(), { language: TEST_LANGUAGE, quantity: true });
    expect(without.diagnostics.items.some((d) => d.message.startsWith('[unit-count]'))).toBe(false);

    const withKit = checkContent(writeContent(), {
      language: testLanguage({ quantity: TEST_QUANTITY }),
      quantity: true,
    });
    expect(withKit.diagnostics.items.some((d) => d.message.startsWith('[unit-count]'))).toBe(true);
  });
});

describe('renderReport', () => {
  it('prints the family label and each violation’s level', () => {
    const text = renderReport(load(), TEST_QUANTITY);
    expect(text).toContain('시험 core 단원');
    expect(text).toContain('기준 위반');
    expect(text).toContain('오류');
  });
});
