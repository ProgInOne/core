import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { writeContentDb } from '../test/content-fixture.ts';
import { ContentRepository } from './repository.ts';
import { clientLanguage } from '../test/language.ts';

describe('ContentRepository.aliases', () => {
  it('reads content_id_aliases rows', () => {
    const path = writeContentDb();
    const raw = new Database(path);
    raw
      .prepare(
        `INSERT INTO content_id_aliases (old_id, new_id, alias_kind, is_primary, entity_kind, since_pack_version)
         VALUES ('js.old.a', 'js.new.a', 'rename', 1, 'concept', '2026.11.14.1')`,
      )
      .run();
    raw.close();
    const repo = new ContentRepository(path, clientLanguage());
    expect(repo.aliases()).toEqual([
      {
        oldId: 'js.old.a',
        newId: 'js.new.a',
        aliasKind: 'rename',
        isPrimary: true,
        entityKind: 'concept',
      },
    ]);
    repo.close();
  });
});
