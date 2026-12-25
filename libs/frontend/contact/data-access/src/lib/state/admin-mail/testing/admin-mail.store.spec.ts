import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of, throwError } from 'rxjs';
import type { Mock } from 'vitest';
import type { AdminMailSettings } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-settings.interface';
import type { AdminMailTemplate } from '@internal/contact-web-data-access/lib/models/admin-mail/admin-mail-template.interface';
import type { MailTemplateKind } from '@internal/contact-web-data-access/lib/models/admin-mail/mail-template-kind.type';
import { AdminMailApiService } from '@internal/contact-web-data-access/lib/services/admin-mail/admin-mail.service';
import {
  AdminMailStore,
  type AdminMailStoreType,
} from '@internal/contact-web-data-access/lib/state/admin-mail/admin-mail.store';

/**
 * Constant settings
 *
 * @description
 * Settings of the default transport.
 *
 * @type {AdminMailSettings}
 */
const settings: AdminMailSettings = {
  transport: 'smtp',
  from: 'a@exemple.fr',
  replyTo: 'b@exemple.fr',
  notifyTo: 'b@exemple.fr',
  acknowledgement: false,
};

/**
 * Function template
 *
 * @description
 * Builds a template.
 *
 * @param {string} id - Identifier.
 * @param {MailTemplateKind} kind - Use of the template.
 * @param {Partial<AdminMailTemplate>} change - Fields to replace.
 *
 * @returns {AdminMailTemplate} Template.
 */
const template = (
  id: string,
  kind: MailTemplateKind,
  change: Partial<AdminMailTemplate> = {},
): AdminMailTemplate => ({
  id,
  kind,
  name: id,
  enabled: true,
  subject: { fr: 'Re', en: 'Re' },
  body: { fr: 'Bonjour', en: 'Hello' },
  builtIn: true,
  variables: ['subject'],
  updatedAt: null,
  version: 0,
  ...change,
});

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
   * @type {AdminMailStoreType}
   */
  store: AdminMailStoreType;

  /**
   * Property api
   *
   * @description
   * Mocked calls.
   *
   * @type {{ settings: Mock; templates: Mock; create: Mock; revise: Mock; remove: Mock }}
   */
  api: {
    settings: Mock<AdminMailApiService['settings']>;
    templates: Mock<AdminMailApiService['templates']>;
    create: Mock<AdminMailApiService['create']>;
    revise: Mock<AdminMailApiService['revise']>;
    remove: Mock<AdminMailApiService['remove']>;
  };
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Creates the store with an acknowledgement and two reply templates, one disabled.
 *
 * @returns {Harness} Store and mocks.
 */
function setup(): Harness {
  const api: Harness['api'] = {
    settings: vi.fn<AdminMailApiService['settings']>(() => of(settings)),
    templates: vi.fn<AdminMailApiService['templates']>(() =>
      of([
        template('ack', 'acknowledgement', { enabled: false }),
        template('r1', 'reply'),
        template('r2', 'reply', { enabled: false }),
      ]),
    ),
    create: vi.fn<AdminMailApiService['create']>(),
    revise: vi.fn<AdminMailApiService['revise']>(),
    remove: vi.fn<AdminMailApiService['remove']>(),
  };
  TestBed.configureTestingModule({
    providers: [AdminMailStore, { provide: AdminMailApiService, useValue: api }],
  });
  return { store: TestBed.inject<AdminMailStoreType>(AdminMailStore), api };
}

describe('AdminMailStore', (): void => {
  it('offers the enabled reply templates only', async (): Promise<void> => {
    const { store } = setup();
    await store.load();
    expect(store.settings()).toEqual(settings);
    expect(store.replyTemplates().map((item): string => item.id)).toEqual(['r1']);
  });

  it('applies the newest reading and records its failure', async (): Promise<void> => {
    const { store, api } = setup();
    const late: Subject<AdminMailSettings> = new Subject<AdminMailSettings>();
    api.settings.mockReturnValueOnce(late);
    const first: Promise<void> = store.load();
    expect(store.loading()).toBe(true);
    await store.load();
    late.next({ ...settings, from: 'late@exemple.fr' });
    late.complete();
    await first;
    expect(store.settings()?.from).toBe('a@exemple.fr');
    api.settings.mockReturnValueOnce(
      throwError((): Error => new HttpErrorResponse({ status: 503 })),
    );
    await store.load();
    expect(store.loadCallState().error?.status).toBe(503);
  });

  it('replaces a saved template, appends a new one and follows the acknowledgement', async (): Promise<void> => {
    const { store, api } = setup();
    await store.load();
    const [ack] = store.templates();
    if (!ack) throw new Error('template missing');
    api.revise.mockReturnValueOnce(of({ ...ack, enabled: true, version: 1 }));
    await expect(store.save(ack, { ...ack, enabled: true })).resolves.toMatchObject({ version: 1 });
    expect(store.templates()[0]?.version).toBe(1);
    expect(store.settings()?.acknowledgement).toBe(true);
    const added: AdminMailTemplate = template('r3', 'reply', { builtIn: false, version: 1 });
    api.create.mockReturnValueOnce(of(added));
    await store.create(added);
    expect(store.templates().at(-1)).toEqual(added);
  });

  it('finishes a reading that a save overtook', async (): Promise<void> => {
    const { store, api } = setup();
    await store.load();
    const item: AdminMailTemplate = template('r1', 'reply');
    const late: Subject<AdminMailTemplate[]> = new Subject<AdminMailTemplate[]>();
    api.templates.mockReturnValueOnce(late);
    const reading: Promise<void> = store.load();
    const saved: AdminMailTemplate = { ...item, name: 'Relance', version: 1 };
    api.revise.mockReturnValueOnce(of(saved));
    api.templates.mockReturnValueOnce(of([saved]));
    await store.save(item, saved);
    late.next([item]);
    late.complete();
    await reading;
    expect(store.templates()).toEqual([saved]);
    expect(store.loading()).toBe(false);
  });

  it('flags a template changed elsewhere until the next text', async (): Promise<void> => {
    const { store, api } = setup();
    const item: AdminMailTemplate = template('r1', 'reply');
    api.revise.mockReturnValueOnce(throwError((): Error => new HttpErrorResponse({ status: 412 })));
    await expect(store.save(item, item)).resolves.toBeNull();
    expect(store.conflict()).toBe(true);
    store.resetWriteState();
    expect(store.writeError()).toBeNull();
  });

  it('reads the list again after a deletion, not after a refusal', async (): Promise<void> => {
    const { store, api } = setup();
    api.remove.mockReturnValueOnce(of(undefined));
    await expect(store.remove(template('r1', 'reply'))).resolves.toBe(true);
    expect(api.templates).toHaveBeenCalledTimes(1);
    expect(store.writing()).toBe(false);
    api.remove.mockReturnValueOnce(throwError((): Error => new HttpErrorResponse({ status: 412 })));
    await expect(store.remove(template('r1', 'reply'))).resolves.toBe(false);
    expect(store.conflict()).toBe(true);
    expect(api.templates).toHaveBeenCalledTimes(1);
  });
});
