import type { ClaimedNotification, StoredReply } from '@vfortin/contact-application';
import type {
  ContactMessage,
  ContactMessageProps,
  NotificationJobProps,
} from '@vfortin/contact-domain';
import { sql } from 'drizzle-orm';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type ContactDatabaseHandle,
  migrateContactDatabase,
  openContactDatabase,
} from '@internal/contact-adapters-out/lib/persistence/database/contact-database';
import {
  DrizzleContactMessageRepository,
  DrizzleContactReplyRepository,
  DrizzleNotificationJobRepository,
} from '@internal/contact-adapters-out/lib/persistence/repositories/contact/drizzle-contact.repositories';

/**
 * Constant MIGRATIONS
 * @readonly
 *
 * @description
 * Contact migration directory.
 */
const MIGRATIONS: string = fileURLToPath(
  new URL('../../../../../../../../apps/contact-service/migrations', import.meta.url),
);

/**
 * Constant REPLIES
 * @readonly
 *
 * @description
 * Tag of the migration that adds the replies and the mail templates (D63).
 */
const REPLIES: string = '0002_replies_and_mail_templates';

/**
 * Function migrationsBefore
 *
 * @description
 * Copies the migrations that precede the replies, with a shortened journal, to write rows of the former schema.
 * @param {string} root - Directory receiving the copy.
 * @returns {string} Migration directory without the replies.
 */
function migrationsBefore(root: string): string {
  const journal: { entries: { tag: string }[] } = JSON.parse(
    readFileSync(join(MIGRATIONS, 'meta', '_journal.json'), 'utf8'),
  );
  const entries: { tag: string }[] = journal.entries.slice(
    0,
    journal.entries.findIndex(({ tag }): boolean => tag === REPLIES),
  );
  mkdirSync(join(root, 'meta'), { recursive: true });
  for (const { tag } of entries) {
    copyFileSync(join(MIGRATIONS, `${tag}.sql`), join(root, `${tag}.sql`));
  }
  writeFileSync(join(root, 'meta', '_journal.json'), JSON.stringify({ ...journal, entries }));
  return root;
}

describe(`${REPLIES} migration (Postgres via PGlite)`, (): void => {
  let root: string;
  let handle: ContactDatabaseHandle;

  beforeEach(async (): Promise<void> => {
    root = mkdtempSync(join(tmpdir(), 'contact-replies-migration-'));
    handle = await openContactDatabase('pglite:memory');
    await migrateContactDatabase(handle, migrationsBefore(root));
  });

  afterEach(async (): Promise<void> => {
    await handle.close();
    rmSync(root, { recursive: true, force: true });
  });

  it('keeps the messages, and the pending jobs as notifications without a stored mail', async (): Promise<void> => {
    await handle.db.execute(sql`
      insert into contact.messages
        (id, name, email, subject, body, locale, status, received_at, purge_at, version)
      values ('m1', 'Camille', 'camille@exemple.fr', 'job', 'Bonjour', 'fr', 'read',
        '2026-11-02T10:00:00Z', '2029-11-02T10:00:00Z', 3)
    `);
    await handle.db.execute(sql`
      insert into contact.notification_jobs
        (id, message_id, status, attempts, next_attempt_at, last_error)
      values ('waiting', 'm1', 'pending', 2, '2026-11-02T10:05:00Z', 'Error: connect ETIMEDOUT'),
        ('done', 'm1', 'sent', 1, '2026-11-02T10:00:00Z', null)
    `);
    await migrateContactDatabase(handle, MIGRATIONS);

    const message: ContactMessage | null = await new DrizzleContactMessageRepository(handle.db).get(
      'm1',
    );
    const props: ContactMessageProps | undefined = message?.snapshot();
    expect(props).toMatchObject({ status: 'read', answeredAt: null, version: 3 });
    const replies: StoredReply[] = await new DrizzleContactReplyRepository(handle.db).list('m1');
    expect(replies).toEqual([]);
    const claimed: ClaimedNotification[] = await new DrizzleNotificationJobRepository(
      handle.db,
    ).claimDue(new Date('2026-11-02T11:00:00Z'), 10, new Date('2026-11-02T11:05:00Z'));
    expect(claimed.map(({ job }): NotificationJobProps => job.snapshot())).toEqual([
      expect.objectContaining({
        id: 'waiting',
        kind: 'notification',
        attempts: 2,
        replyId: null,
        mail: null,
      }),
    ]);
  });
});
