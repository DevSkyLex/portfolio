import type { MailContent } from '@internal/contact-domain/lib/mail/mail-content';
import type { NotificationJobProps } from '@internal/contact-domain/lib/notification/notification-job';
import {
  MAX_ATTEMPTS,
  NotificationJob,
  retryDelay,
} from '@internal/contact-domain/lib/notification/notification-job';

/**
 * Constant now
 * @readonly
 *
 * @description
 * Fixed instant used to make notification due dates and delivery outcomes deterministic.
 *
 * @type {Date}
 */
const now: Date = new Date('2026-11-02T10:00:00Z');

/**
 * Constant mail
 * @readonly
 *
 * @description
 * Mail stored by the jobs of these tests.
 *
 * @type {MailContent}
 */
const mail: MailContent = {
  to: { name: '', email: 'contact@exemple.fr' },
  replyTo: { name: 'Camille Martin', email: 'camille@exemple.fr' },
  subject: 'Objet',
  html: '<p>Bonjour</p>',
  text: 'Bonjour',
  headers: {},
  thread: [],
};

/**
 * Function queued
 *
 * @description
 * Creates the pending job most tests start from.
 * @returns {NotificationJob} Job due at the fixed instant.
 */
function queued(): NotificationJob {
  return NotificationJob.enqueue({ id: 'j1', messageId: 'm1', kind: 'notification', mail }, now);
}

describe('NotificationJob', (): void => {
  it('is due as soon as it is created', (): void => {
    const job: NotificationJobProps = queued().snapshot();
    expect(job).toMatchObject({ status: 'pending', attempts: 0, nextAttemptAt: now });
  });

  it('spaces out attempts after a failure', (): void => {
    const job: NotificationJobProps = queued().failed('SMTP 421', now).snapshot();
    expect(job).toMatchObject({ status: 'pending', attempts: 1, lastError: 'SMTP 421' });
    expect(job.nextAttemptAt.getTime() - now.getTime()).toBe(60_000);
  });

  it(`gives up after ${MAX_ATTEMPTS} failures`, (): void => {
    let job: NotificationJob = queued();
    for (let i: number = 0; i < MAX_ATTEMPTS; i++) {
      job = job.failed('rejected', now);
    }
    expect(job.status).toBe('failed');
  });

  it('caps the delay at six hours', (): void => {
    expect(retryDelay(3)).toBe(4 * 60_000);
    expect(retryDelay(20)).toBe(6 * 60 * 60_000);
  });

  it('records the send date', (): void => {
    const job: NotificationJobProps = queued().succeeded(now, 'p1').snapshot();
    expect(job).toMatchObject({
      status: 'sent',
      attempts: 1,
      sentAt: now,
      providerId: 'p1',
      mail: null,
    });
  });

  it('rehydrates a stored job and refuses an invalid attempt count', (): void => {
    const stored: NotificationJobProps = queued().failed('x', now).snapshot();
    const job: NotificationJob = NotificationJob.rehydrate(stored);
    expect([job.id, job.messageId, job.status]).toEqual(['j1', 'm1', 'pending']);
    expect((): NotificationJob => NotificationJob.rehydrate({ ...stored, attempts: -1 })).toThrow(
      /attempts/,
    );
    expect((): NotificationJob => NotificationJob.rehydrate({ ...stored, attempts: 1.5 })).toThrow(
      /attempts/,
    );
  });

  it('keeps only the start of a long error', (): void => {
    const job: NotificationJob = queued().failed('x'.repeat(800), now);
    expect(job.snapshot().lastError).toHaveLength(500);
    expect(retryDelay(0)).toBe(60_000);
  });

  it('stops at once when another attempt cannot help', (): void => {
    expect(queued().rejected('rejected:validation_error').snapshot()).toMatchObject({
      status: 'failed',
      attempts: 1,
      mail,
    });
  });

  it('waits for the quota without using an attempt', (): void => {
    const midnight: Date = new Date('2026-11-03T00:00:00Z');
    expect(queued().postponed('quota:daily_quota_exceeded', midnight).snapshot()).toMatchObject({
      status: 'pending',
      attempts: 0,
      nextAttemptAt: midnight,
    });
  });

  it('goes back in the outbox only after a failure, with the same key and mail', (): void => {
    const failed: NotificationJob = queued().rejected('rejected:EENVELOPE');
    const later: Date = new Date('2026-11-02T12:00:00Z');
    expect(failed.requeued(later).snapshot()).toMatchObject({
      id: 'j1',
      status: 'pending',
      attempts: 0,
      nextAttemptAt: later,
      lastError: null,
      mail,
    });
    expect((): NotificationJob => queued().requeued(later)).toThrow(
      expect.objectContaining({ code: 'contact.not-failed' }),
    );
  });

  it('reads the recorded failure back', (): void => {
    expect(queued().failure).toBeNull();
    expect(queued().failed('uncertain:invalid_idempotent_request', now).failure).toBe('uncertain');
    expect(queued().failed('connect ECONNREFUSED', now).failure).toBe('unreachable');
  });
});
