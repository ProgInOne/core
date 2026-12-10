/**
 * FR-EX-09 quantity and type-mix checks (prd.md#문제-수량-기준,
 * content-and-exercises.md#문제-수-산정-방식). `measureQuantities` builds the per-unit numbers
 * that `content-cli report` prints; `checkQuantities` turns them into diagnostics.
 *
 * Counting (content-and-exercises.md#문제-수-산정-방식):
 * - Only approved exercises count (drafts do not ship). A parametric template will count as 1
 *   when templates join the pipeline (FR-EX-08).
 * - A unit's pool is its practice items (not `usage: assessment` / `project` /
 *   `worked_example` / `check` / `try`).
 * - A concept's count is the practice items whose primary concept (weight 1) it is, across all
 *   units. Secondary tags never count.
 *
 * The targets and severities are the language's (`ContentLanguageKit.quantity`): courses are
 * grouped into a family with one set of numbers (JavaScript, HTML/CSS, Go…).
 */
import {
  ASSESSMENT_MAX_ITEMS,
  type ConceptSource,
  type ExerciseSource,
  type LessonSource,
} from '@proginone/content-schema';
import type { Diagnostics } from './diagnostics.ts';
import type {
  QuantityCategory,
  QuantityLanguageKit,
  QuantityLevel,
  QuantityRange,
  QuantityRule,
} from './language.ts';
import type { ContentSource, CourseNodeSource, LessonNodeSource } from './load.ts';

/** Type categories of the type-mix table (prd.md#문제-수량-기준). */
export const CATEGORIES: readonly QuantityCategory[] = [
  'concept',
  'code',
  'debug',
  'implement',
  'apply',
];

export const CATEGORY_LABELS: Record<QuantityCategory, string> = {
  concept: '개념 확인',
  code: '코드 이해',
  debug: '디버깅',
  implement: '구현',
  apply: '응용',
};

/** Type diversity of a unit pool (content-and-exercises.md#난이도-분포-규칙의 유형 분포 규칙). */
export const DIVERSITY = { minTypes: 4, maxShare: 0.5 } as const;

/** Allowed deviation of a category share from its target (prd.md: ±10%p). */
export const CATEGORY_TOLERANCE = 0.1;

export interface UnitQuantity {
  lessonId: string;
  file: string;
  courseId: string;
  /** The course's quantity family (the language kit groups them). */
  family: string;
  /** Exempt from type diversity (markup `depth: core`, D-028). */
  coreDepth: boolean;
  kind: LessonSource['kind'];
  importance: LessonSource['importance'];
  /** Approved practice items (assessment units: approved assessment items). */
  count: number;
  /** Unapproved items of the unit (not counted). */
  drafts: number;
  /**
   * null: no range for this kind of unit (project units). Assessment units: the range of the
   * items asked per sitting (`asked`), not of the pool.
   */
  range: QuantityRange | null;
  /** Assessment units: items one sitting asks (`assessmentAsked`); null for other units. */
  asked: number | null;
  byCategory: Record<QuantityCategory, number>;
  /** Items whose type is outside the category table. */
  uncategorized: number;
  byType: Map<string, number>;
  /** Index 0 = difficulty 1. */
  byDifficulty: [number, number, number, number, number];
}

export interface ConceptQuantity {
  conceptId: string;
  importance: ConceptSource['importance'];
  family: string;
  lessonId: string;
  file: string;
  count: number;
  min: number;
}

export interface QuantityReport {
  units: UnitQuantity[];
  concepts: ConceptQuantity[];
}

const primaryOf = (ex: ExerciseSource) => ex.concepts.find((c) => c.weight === 1)?.id;

/** Items that count toward a unit's practice pool. */
const isPracticePool = (ex: ExerciseSource) =>
  ex.usage !== 'assessment' &&
  ex.usage !== 'project' &&
  ex.usage !== 'worked_example' &&
  ex.usage !== 'check' &&
  ex.usage !== 'try';

const approved = (ex: ExerciseSource) => ex.review.status === 'approved';

function measureUnit(
  course: CourseNodeSource,
  lesson: LessonNodeSource,
  quantity: QuantityLanguageKit,
): UnitQuantity {
  const family = quantity.familyOf(course.meta.data);
  const { data, file } = lesson.meta;
  const counted = lesson.exercises
    .map((e) => e.data)
    .filter(
      (ex) =>
        approved(ex) &&
        (data.kind === 'assessment' ? ex.usage === 'assessment' : isPracticePool(ex)),
    );
  const byCategory = Object.fromEntries(CATEGORIES.map((c) => [c, 0])) as Record<
    QuantityCategory,
    number
  >;
  const byType = new Map<string, number>();
  const byDifficulty: UnitQuantity['byDifficulty'] = [0, 0, 0, 0, 0];
  let uncategorized = 0;
  for (const ex of counted) {
    const category = quantity.categoryOf(ex);
    if (category === null) uncategorized++;
    else byCategory[category]++;
    byType.set(ex.type, (byType.get(ex.type) ?? 0) + 1);
    byDifficulty[ex.difficulty - 1] = (byDifficulty[ex.difficulty - 1] ?? 0) + 1;
  }
  return {
    lessonId: data.id,
    file,
    courseId: course.meta.data.id,
    family,
    coreDepth: quantity.exemptFromDiversity?.(course.meta.data) ?? false,
    kind: data.kind,
    importance: data.importance,
    count: counted.length,
    drafts: lesson.exercises.filter((e) => !approved(e.data)).length,
    range:
      data.kind === 'lesson'
        ? (quantity.unitRanges[family]?.[data.importance] ?? null)
        : data.kind === 'assessment'
          ? (quantity.assessmentRange?.(course.meta.data) ?? null)
          : null,
    asked:
      data.kind === 'assessment'
        ? assessmentAsked(counted.length, data.assessment?.itemCount)
        : null,
    byCategory,
    uncategorized,
    byType,
    byDifficulty,
  };
}

/** Item count range of one unit assessment sitting (content-and-exercises.md#문제-수-산정-방식). */
export const ASSESSMENT_ITEM_RANGE = { min: 10, max: 20 } as const satisfies QuantityRange;

/**
 * Items one sitting of an assessment asks: `itemCount` items of the approved pool (the pool may
 * hold more so that retakes see other items), or without it the whole pool up to the engine's
 * cap. The 10~20 advice is about this number, not the pool size (D-070).
 */
export function assessmentAsked(pool: number, itemCount: number | undefined): number {
  return Math.min(pool, itemCount ?? ASSESSMENT_MAX_ITEMS);
}

/** Per-unit and per-concept numbers of the whole content tree. */
export function measureQuantities(
  source: ContentSource,
  quantity: QuantityLanguageKit,
): QuantityReport {
  const concepts = new Map(source.concepts.map((c) => [c.data.id, c.data]));
  const units: UnitQuantity[] = [];
  const conceptCounts = new Map<string, number>();
  const homes: { conceptId: string; family: string; lesson: LessonNodeSource }[] = [];
  for (const course of source.courses) {
    for (const lesson of course.modules.flatMap((m) => m.lessons)) {
      units.push(measureUnit(course, lesson, quantity));
      const family = quantity.familyOf(course.meta.data);
      for (const c of lesson.meta.data.concepts.primary)
        homes.push({ conceptId: c, family, lesson });
      for (const { data: ex } of lesson.exercises) {
        const primary = primaryOf(ex);
        if (primary !== undefined && approved(ex) && isPracticePool(ex))
          conceptCounts.set(primary, (conceptCounts.get(primary) ?? 0) + 1);
      }
    }
  }
  const conceptRows = homes.flatMap(({ conceptId, family, lesson }) => {
    const concept = concepts.get(conceptId);
    if (!concept) return []; // reported by checkContent
    return [
      {
        conceptId,
        importance: concept.importance,
        family,
        lessonId: lesson.meta.data.id,
        file: lesson.meta.file,
        count: conceptCounts.get(conceptId) ?? 0,
        min: quantity.conceptMinimums[family]?.[concept.importance] ?? 0,
      },
    ];
  });
  return { units, concepts: conceptRows };
}

/** One rule violation, before it becomes a diagnostic (also listed by `report`). */
export interface QuantityViolation {
  rule: QuantityRule;
  family: string;
  /** Lesson id the violation belongs to. */
  unit: string;
  file: string;
  message: string;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;
const rangeText = (r: QuantityRange) => (r.min === r.max ? `${r.min}` : `${r.min}~${r.max}`);

/** Every quantity rule violation of the content tree. */
export function findQuantityViolations(
  source: ContentSource,
  quantity: QuantityLanguageKit,
  report: QuantityReport = measureQuantities(source, quantity),
): QuantityViolation[] {
  const out: QuantityViolation[] = [];
  const push = (
    rule: QuantityRule,
    u: { family: string; lessonId: string; file: string },
    message: string,
  ) => out.push({ rule, family: u.family, unit: u.lessonId, file: u.file, message });

  for (const u of report.units) {
    if (u.kind !== 'lesson') continue; // assessment counts: check.ts (D-054); projects: exempt
    const range = u.range;
    if (range && (u.count < range.min || u.count > range.max)) {
      const rule = u.count < range.min ? 'unit-count' : 'unit-count-over';
      push(
        rule,
        u,
        `[${rule}] 승인된 연습 문제 ${u.count}개 / 기준 ${rangeText(range)}개 (${quantity.familyLabel(u.family)} ${u.importance} 단원)`,
      );
    }
    if (u.count === 0) continue;
    const targets = quantity.categoryTargets[u.family];
    if (!targets) continue;
    const shares = CATEGORIES.map((c) => {
      const share = u.byCategory[c] / u.count;
      const target = targets[c];
      return { c, share, target };
    });
    const off = shares.filter(
      ({ share, target }) =>
        share < target.min - CATEGORY_TOLERANCE - 1e-9 ||
        share > target.max + CATEGORY_TOLERANCE + 1e-9,
    );
    if (off.length > 0) {
      const detail = off
        .map(
          ({ c, share, target }) =>
            `${CATEGORY_LABELS[c]} ${u.byCategory[c]}개 ${pct(share)} (목표 ${target.min === target.max ? pct(target.min) : `${pct(target.min)}~${pct(target.max)}`})`,
        )
        .join(', ');
      push('type-mix', u, `[type-mix] 유형 구성비가 ±10%p를 벗어났습니다: ${detail}`);
    }
    if (!u.coreDepth) {
      const top = [...u.byType.entries()].sort((a, b) => b[1] - a[1])[0];
      const problems: string[] = [];
      if (u.byType.size < DIVERSITY.minTypes)
        problems.push(`유형 ${u.byType.size}종 (최소 ${DIVERSITY.minTypes}종)`);
      if (top && top[1] / u.count > DIVERSITY.maxShare)
        problems.push(`${top[0]} ${pct(top[1] / u.count)} (최대 ${pct(DIVERSITY.maxShare)})`);
      if (problems.length > 0) push('type-diversity', u, `[type-diversity] ${problems.join(', ')}`);
    }
  }

  for (const c of report.concepts) {
    if (c.count < c.min)
      push(
        'concept-min',
        { family: c.family, lessonId: c.lessonId, file: c.file },
        `[concept-min] 주 개념 ${c.conceptId}(${c.importance}) 문제 ${c.count}개 / 최소 ${c.min}개`,
      );
  }

  // A module's assessment covers every concept the module introduces (prd.md: 주 개념마다 1).
  for (const course of source.courses) {
    for (const mod of course.modules) {
      const assessment = mod.lessons.find((l) => l.meta.data.kind === 'assessment');
      if (!assessment) continue;
      const covered = new Set(
        assessment.exercises
          .filter((e) => approved(e.data) && e.data.usage === 'assessment')
          .map((e) => primaryOf(e.data))
          .filter((id): id is string => id !== undefined),
      );
      const missing = mod.lessons
        .flatMap((l) => l.meta.data.concepts.primary)
        .filter((c) => !covered.has(c));
      if (missing.length > 0)
        push(
          'assessment-coverage',
          {
            family: quantity.familyOf(course.meta.data),
            lessonId: assessment.meta.data.id,
            file: assessment.meta.file,
          },
          `[assessment-coverage] 승인된 평가 문항이 없는 모듈 주 개념 ${missing.length}개: ${missing.join(', ')}`,
        );
    }
  }
  return out;
}

/** The severity of each rule for a family (error or warning). */
export function quantityLevel(
  quantity: QuantityLanguageKit,
  family: string,
  rule: QuantityRule,
): QuantityLevel {
  return quantity.levels[family]?.[rule] ?? 'warning';
}

/** Reports the quantity rules as diagnostics with the language's severity. */
export function checkQuantities(
  source: ContentSource,
  diag: Diagnostics,
  quantity: QuantityLanguageKit,
): void {
  for (const v of findQuantityViolations(source, quantity)) {
    if (quantityLevel(quantity, v.family, v.rule) === 'error') diag.error(v.file, v.message);
    else diag.warn(v.file, v.message);
  }
}
