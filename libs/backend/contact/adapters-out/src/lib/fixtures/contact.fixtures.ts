import { composeReply, type MailSettings } from '@vfortin/contact-application';
import { type ContactMessageProps, RETENTION_YEARS } from '@vfortin/contact-domain';
import { inArray } from 'drizzle-orm';
import type { ContactDatabase } from '@internal/contact-adapters-out/lib/persistence/database/contact-database';
import {
  messages,
  notificationJobs,
  replies,
} from '@internal/contact-adapters-out/lib/persistence/schema/contact.schema';

/**
 * Interface ContactMessageFixture
 * @interface ContactMessageFixture
 *
 * @description
 * One inbox message of the fixtures, dated relative to the loading time.
 */
interface ContactMessageFixture {
  // #region Properties
  readonly id: string;
  readonly name: string;
  readonly company: string | null;
  readonly email: string;
  readonly subject: 'project' | 'job' | 'other';
  readonly body: string;
  readonly locale: 'fr' | 'en';
  readonly status: 'received' | 'read' | 'archived';
  /** Hours before the loading time. */
  readonly hoursAgo: number;
  // #endregion
}

/**
 * Constant CONTACT_MESSAGE_FIXTURES
 *
 * @description
 * Inbox of the development fixtures (D55): every subject, both languages, unread, read and archived
 * messages, with and without company. Addresses use the reserved `.test` domain.
 *
 * @type {readonly ContactMessageFixture[]}
 */
export const CONTACT_MESSAGE_FIXTURES: readonly ContactMessageFixture[] = [
  {
    id: '00000000-0000-4000-8000-00000000c001',
    name: 'Camille Martin',
    company: 'Atelier Loire',
    email: 'camille.martin@atelier-loire.test',
    subject: 'project',
    body: 'Bonjour, nous cherchons à refondre le site de notre atelier (catalogue, prise de rendez-vous). Seriez-vous disponible au printemps pour en discuter ?',
    locale: 'fr',
    status: 'received',
    hoursAgo: 3,
  },
  {
    id: '00000000-0000-4000-8000-00000000c002',
    name: 'Jordan Lee',
    company: 'Northwind Labs',
    email: 'jordan.lee@northwind.test',
    subject: 'job',
    body: 'Hi Valentin, we are hiring a full-stack developer (Angular, NestJS) for a remote-friendly team. Would you be open to a short call next week?',
    locale: 'en',
    status: 'received',
    hoursAgo: 26,
  },
  {
    id: '00000000-0000-4000-8000-00000000c003',
    name: 'Inès Durand',
    company: null,
    email: 'ines.durand@exemple.test',
    subject: 'other',
    body: 'Merci pour l’article sur Movah, très clair. Quelle bibliothèque utilisez-vous pour la synchronisation hors ligne ?',
    locale: 'fr',
    status: 'read',
    hoursAgo: 72,
  },
  {
    id: '00000000-0000-4000-8000-00000000c004',
    name: 'Thomas Bernard',
    company: 'Coopérative Val de Cher',
    email: 'thomas.bernard@valdecher.test',
    subject: 'project',
    body: 'Notre coopérative souhaite une application mobile pour suivre les livraisons des producteurs. Pouvez-vous nous faire une estimation ?',
    locale: 'fr',
    status: 'read',
    hoursAgo: 120,
  },
  {
    id: '00000000-0000-4000-8000-00000000c005',
    name: 'Sofia Rossi',
    company: 'Studio Aria',
    email: 'sofia.rossi@studio-aria.test',
    subject: 'job',
    body: 'Hello, our studio is looking for a freelancer for a three-month Symfony mission starting in January.',
    locale: 'en',
    status: 'archived',
    hoursAgo: 340,
  },
  {
    id: '00000000-0000-4000-8000-00000000c006',
    name: 'Lucas Petit',
    company: null,
    email: 'lucas.petit@exemple.test',
    subject: 'other',
    body: 'Bonjour, je suis étudiant en BUT informatique à Blois et j’aimerais échanger sur votre parcours.',
    locale: 'fr',
    status: 'archived',
    hoursAgo: 720,
  },
];

/**
 * Interface ContactReplyFixture
 * @interface ContactReplyFixture
 *
 * @description
 * One reply of the fixtures, already sent or refused: none is waiting, so loading them sends no mail.
 */
interface ContactReplyFixture {
  // #region Properties
  readonly id: string;
  readonly messageId: string;
  readonly subject: string;
  readonly body: string;
  readonly status: 'sent' | 'failed';
  /** Hours before the loading time. */
  readonly hoursAgo: number;
  // #endregion
}

/**
 * Constant CONTACT_REPLY_FIXTURES
 * @readonly
 *
 * @description
 * Replies to three of the fixture messages, one of which was refused and can be sent again.
 *
 * @type {readonly ContactReplyFixture[]}
 */
export const CONTACT_REPLY_FIXTURES: readonly ContactReplyFixture[] = [
  {
    id: '00000000-0000-4000-8000-00000000d001',
    messageId: '00000000-0000-4000-8000-00000000c003',
    subject: 'Re: Autre chose',
    body: 'Bonjour Inès,\n\nMerci pour votre message. La synchronisation passe par une file locale rejouée au retour du réseau, sans bibliothèque dédiée.\n\nBien à vous,',
    status: 'failed',
    hoursAgo: 48,
  },
  {
    id: '00000000-0000-4000-8000-00000000d002',
    messageId: '00000000-0000-4000-8000-00000000c004',
    subject: 'Re: Un projet à construire',
    body: 'Bonjour Thomas,\n\nMerci pour votre message. Pour vous répondre précisément, il me manque le nombre de producteurs et de livraisons par semaine.\n\nBien à vous,',
    status: 'sent',
    hoursAgo: 96,
  },
  {
    id: '00000000-0000-4000-8000-00000000d003',
    messageId: '00000000-0000-4000-8000-00000000c005',
    subject: 'Re: A job offer',
    body: 'Hello Sofia,\n\nThank you for your message. I am not able to take this on, and I would rather tell you now.\n\nBest regards,',
    status: 'sent',
    hoursAgo: 320,
  },
];

/**
 * Constant FIXTURE_SETTINGS
 * @readonly
 *
 * @description
 * Fictional addresses of the fixture replies.
 *
 * @type {MailSettings}
 */
const FIXTURE_SETTINGS: MailSettings = {
  transport: 'smtp',
  from: 'Portfolio <noreply@localhost.test>',
  replyTo: 'contact@localhost.test',
  notifyTo: 'contact@localhost.test',
  siteUrl: 'http://localhost:8080',
};

/**
 * Function hoursBefore
 *
 * @description
 * Dates a fixture from the loading time.
 *
 * @param {Date} now - Loading time.
 * @param {number} hours - Hours to subtract.
 * @returns {Date} Earlier instant.
 */
function hoursBefore(now: Date, hours: number): Date {
  return new Date(now.getTime() - hours * 3_600_000);
}

/**
 * Function loadContactFixtures
 *
 * @description
 * Writes the fixture messages and their replies, or resets them to their fixture state (status, dates,
 * version) when they exist. No job is left pending: fixtures send no mail. Other messages are left as they are.
 *
 * @param {ContactDatabase} db - Contact database.
 * @param {Date} now - Loading time, from which the messages are dated.
 * @returns {Promise<number>} Number of fixture messages.
 */
export async function loadContactFixtures(db: ContactDatabase, now: Date): Promise<number> {
  await db.delete(replies).where(
    inArray(
      replies.id,
      CONTACT_REPLY_FIXTURES.map((reply): string => reply.id),
    ),
  );
  for (const fixture of CONTACT_MESSAGE_FIXTURES) {
    const receivedAt: Date = hoursBefore(now, fixture.hoursAgo);
    const purgeAt: Date = new Date(receivedAt);
    purgeAt.setUTCFullYear(purgeAt.getUTCFullYear() + RETENTION_YEARS);
    const reply: ContactReplyFixture | undefined = CONTACT_REPLY_FIXTURES.find(
      ({ messageId }): boolean => messageId === fixture.id,
    );
    const { hoursAgo: _hoursAgo, ...row } = fixture;
    const values: ContactMessageProps = {
      ...row,
      receivedAt,
      purgeAt,
      answeredAt: reply ? hoursBefore(now, reply.hoursAgo) : null,
      version: 1,
    };
    await db
      .insert(messages)
      .values(values)
      .onConflictDoUpdate({
        target: messages.id,
        set: {
          status: row.status,
          receivedAt,
          purgeAt,
          answeredAt: values.answeredAt,
          version: 1,
        },
      });
    if (reply) {
      await insertReply(db, values, reply, now);
    }
  }
  return CONTACT_MESSAGE_FIXTURES.length;
}

/**
 * Function insertReply
 *
 * @description
 * Writes a fixture reply with its finished job; the refused one keeps its mail, so it can be sent again.
 *
 * @param {ContactDatabase} db - Contact database.
 * @param {ContactMessageProps} message - Answered fixture message.
 * @param {ContactReplyFixture} fixture - Reply to write.
 * @param {Date} now - Loading time.
 * @returns {Promise<void>} Completion after insertion.
 */
async function insertReply(
  db: ContactDatabase,
  message: ContactMessageProps,
  fixture: ContactReplyFixture,
  now: Date,
): Promise<void> {
  const { hoursAgo, status, ...text } = fixture;
  const createdAt: Date = hoursBefore(now, hoursAgo);
  const reply: typeof replies.$inferSelect = { ...text, createdAt };
  await db.insert(replies).values(reply);
  await db.insert(notificationJobs).values({
    id: fixture.id.replace('-00000000d', '-00000000e'),
    messageId: fixture.messageId,
    kind: 'reply',
    replyId: fixture.id,
    status,
    attempts: 1,
    nextAttemptAt: createdAt,
    ...(status === 'sent'
      ? { sentAt: createdAt }
      : {
          lastError: 'rejected:EENVELOPE-550',
          mail: composeReply(message, reply, [], FIXTURE_SETTINGS),
        }),
  });
}
