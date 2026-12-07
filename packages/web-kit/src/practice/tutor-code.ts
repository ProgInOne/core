import type { CodeDraftFile, TutorCodeFiles } from '@proginone/shared';

// The learner's code as the tutor request takes it (`currentCode`, @proginone/shared ai.ts). The
// limits mirror the request schema so a long answer never makes the request invalid.

const MAX_FILES = 10;
const MAX_FILE_CHARS = 20_000;
const MAX_PATH_CHARS = 120;

/** Draft files of a code answer → `currentCode`; `null` when there is nothing to send. */
export function tutorCodeFiles(files: readonly CodeDraftFile[] | null): TutorCodeFiles | null {
  if (!files) return null;
  const out: TutorCodeFiles = {};
  for (const f of files.slice(0, MAX_FILES)) {
    if (f.path === '') continue;
    out[f.path.slice(0, MAX_PATH_CHARS)] = f.content.slice(0, MAX_FILE_CHARS);
  }
  return Object.keys(out).length > 0 ? out : null;
}
