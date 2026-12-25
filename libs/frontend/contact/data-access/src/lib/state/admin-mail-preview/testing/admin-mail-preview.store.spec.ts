import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import type { MailSample } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-sample.interface';
import type { RenderedMail } from '@internal/contact-web-data-access/lib/models/admin-mail/rendered-mail.interface';
import { AdminMailApiService } from '@internal/contact-web-data-access/lib/services/admin-mail/admin-mail.service';
import {
  AdminMailPreviewStore,
  type AdminMailPreviewStoreType,
} from '@internal/contact-web-data-access/lib/state/admin-mail-preview/admin-mail-preview.store';

/**
 * Constant sample
 *
 * @description
 * Text being edited.
 *
 * @type {MailSample}
 */
const sample: MailSample = { kind: 'reply', locale: 'fr', subject: 'Re', body: 'Bonjour' };

/**
 * Function rendered
 *
 * @description
 * Builds a rendering.
 *
 * @param {string} subject - Subject that identifies it.
 *
 * @returns {RenderedMail} Rendering.
 */
const rendered = (subject: string): RenderedMail => ({ subject, html: '<p>', text: 'Bonjour' });

/**
 * Interface Harness
 * @interface Harness
 *
 * @description
 * Store with its mocked API.
 */
interface Harness {
  // #region Properties
  /**
   * Property store
   *
   * @description
   * Store under test.
   *
   * @type {AdminMailPreviewStoreType}
   */
  store: AdminMailPreviewStoreType;

  /**
   * Property api
   *
   * @description
   * Mocked calls.
   *
   * @type {{ preview: Mock; test: Mock }}
   */
  api: {
    preview: Mock<AdminMailApiService['preview']>;
    test: Mock<AdminMailApiService['test']>;
  };
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Creates the store with a mocked API.
 *
 * @returns {Harness} Store and mocks.
 */
function setup(): Harness {
  const api: Harness['api'] = {
    preview: vi.fn<AdminMailApiService['preview']>(() => of(rendered('Re'))),
    test: vi.fn<AdminMailApiService['test']>(() => of(undefined)),
  };
  TestBed.configureTestingModule({
    providers: [AdminMailPreviewStore, { provide: AdminMailApiService, useValue: api }],
  });
  return { store: TestBed.inject<AdminMailPreviewStoreType>(AdminMailPreviewStore), api };
}

describe('AdminMailPreviewStore', (): void => {
  it('shows the newest rendering only', async (): Promise<void> => {
    const { store, api } = setup();
    const late: Subject<RenderedMail> = new Subject<RenderedMail>();
    api.preview.mockReturnValueOnce(late);
    const first: Promise<void> = store.render(sample);
    expect(store.rendering()).toBe(true);
    await store.render(sample);
    late.next(rendered('late'));
    await first;
    expect(store.preview()?.subject).toBe('Re');
  });

  it('keeps the last rendering when a text is refused, and forgets it on reset', async (): Promise<void> => {
    const { store, api } = setup();
    await store.render(sample);
    api.preview.mockReturnValueOnce(
      throwError(
        (): Error =>
          new HttpErrorResponse({
            status: 422,
            error: { code: 'contact.unknown-variable', errors: [{ field: 'body', message: 'no' }] },
          }),
      ),
    );
    await store.render(sample);
    expect(store.previewError()).toMatchObject({
      code: 'contact.unknown-variable',
      fieldErrors: [{ field: 'body' }],
    });
    expect(store.preview()?.subject).toBe('Re');
    store.reset();
    expect([store.preview(), store.previewError()]).toEqual([null, null]);
  });

  it('sends one test at a time and records a refusal of the transport', async (): Promise<void> => {
    const { store, api } = setup();
    const answer: Subject<void> = new Subject<void>();
    api.test.mockReturnValueOnce(answer);
    const first: Promise<boolean> = store.test(sample);
    expect(store.testing()).toBe(true);
    await expect(store.test(sample)).resolves.toBe(false);
    answer.next();
    await expect(first).resolves.toBe(true);
    api.test.mockReturnValueOnce(
      throwError(
        (): Error =>
          new HttpErrorResponse({ status: 502, error: { code: 'contact.mail-not-sent' } }),
      ),
    );
    await expect(store.test(sample)).resolves.toBe(false);
    expect(store.testError()?.code).toBe('contact.mail-not-sent');
    expect(api.test).toHaveBeenCalledTimes(2);
  });
});
