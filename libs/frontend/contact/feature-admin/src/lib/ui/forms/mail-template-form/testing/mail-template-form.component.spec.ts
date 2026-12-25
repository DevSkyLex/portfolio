import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { AdminMailTemplate } from '@vfortin/contact-web-data-access';
import { ConfirmDialogService } from '@vfortin/ui';
import type { Mock } from 'vitest';
import {
  ACKNOWLEDGEMENT,
  NOTIFICATION,
  SHIPPED_REPLY,
} from '@internal/contact-web-feature-admin/lib/testing/mails';
import { MailTemplateFormComponent } from '@internal/contact-web-feature-admin/lib/ui/forms/mail-template-form/mail-template-form.component';
import type { MailTemplateFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/mail-template-form/models/mail-template-form-values.model';
import { toMailTemplateValues } from '@internal/contact-web-feature-admin/lib/utils/mail-template-values/mail-template-values.utils';

/**
 * Interface Rendered
 * @interface Rendered
 *
 * @description
 * Rendered form with what it emitted and the answer to its confirmations.
 */
interface Rendered {
  readonly root: HTMLElement;
  readonly form: MailTemplateFormComponent;
  readonly saved: MailTemplateFormValues[];
  readonly confirm: Mock<ConfirmDialogService['confirm']>;
  readonly set: (inputs: Record<string, unknown>) => Promise<void>;
}

/**
 * Function render
 *
 * @description
 * Renders the form of a template in the page, so that the focus is real.
 *
 * @param {AdminMailTemplate} template - Template to edit.
 * @param {Record<string, unknown>} [inputs] - Other inputs.
 *
 * @returns {Promise<Rendered>} Rendered form.
 */
async function render(
  template: AdminMailTemplate,
  inputs: Record<string, unknown> = {},
): Promise<Rendered> {
  const confirm: Mock<ConfirmDialogService['confirm']> = vi
    .fn<ConfirmDialogService['confirm']>()
    .mockResolvedValue(true);
  TestBed.configureTestingModule({
    providers: [
      { provide: LOCALE_ID, useValue: 'fr' },
      { provide: ConfirmDialogService, useValue: { confirm } },
      provideRouter([]),
    ],
  });
  const fixture: ComponentFixture<MailTemplateFormComponent> =
    TestBed.createComponent(MailTemplateFormComponent);
  const saved: MailTemplateFormValues[] = [];
  fixture.componentInstance.submitted.subscribe((values: MailTemplateFormValues): void => {
    saved.push(values);
  });
  const set = async (values: Record<string, unknown>): Promise<void> => {
    for (const [name, value] of Object.entries(values)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  };
  await set({
    kind: template.kind,
    values: toMailTemplateValues(template),
    variables: template.variables,
    ...inputs,
  });
  return {
    root: fixture.nativeElement as HTMLElement,
    form: fixture.componentInstance,
    saved,
    confirm,
    set,
  };
}

/**
 * Function field
 *
 * @description
 * Field of the form by its identifier.
 *
 * @param {Rendered} rendered - Form.
 * @param {string} id - Identifier without its prefix.
 *
 * @returns {HTMLInputElement | HTMLTextAreaElement} Field.
 */
function field({ root }: Rendered, id: string): HTMLInputElement | HTMLTextAreaElement {
  const found: HTMLInputElement | HTMLTextAreaElement | null = root.querySelector(
    `#mail-template-${id}`,
  );
  if (!found) throw new Error(`${id} missing`);
  return found;
}

/**
 * Function type
 *
 * @description
 * Types a value in a field, then leaves it unless told otherwise.
 *
 * @param {Rendered} rendered - Form.
 * @param {string} id - Identifier without its prefix.
 * @param {string} value - Text.
 * @param {boolean} [leave] - Whether the field loses the focus.
 *
 * @returns {Promise<void>} Completion of the rendering.
 */
async function type(
  rendered: Rendered,
  id: string,
  value: string,
  leave: boolean = true,
): Promise<void> {
  const target: HTMLInputElement | HTMLTextAreaElement = field(rendered, id);
  target.focus();
  target.value = value;
  target.dispatchEvent(new Event('input', { bubbles: true }));
  if (leave) target.blur();
  await rendered.set({});
}

/**
 * Function text
 *
 * @description
 * Text of the first match, on one line.
 *
 * @param {Element} root - Element searched.
 * @param {string} selector - Part to read.
 *
 * @returns {string | undefined} Text, `undefined` without a match.
 */
const text = (root: Element, selector: string): string | undefined =>
  root.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();

/**
 * Function press
 *
 * @description
 * Clicks the button with these words.
 *
 * @param {Rendered} rendered - Form.
 * @param {string} label - Words of the button.
 *
 * @returns {Promise<void>} Completion of the rendering.
 */
async function press(rendered: Rendered, label: string): Promise<void> {
  const button: HTMLButtonElement | undefined = [
    ...rendered.root.querySelectorAll<HTMLButtonElement>('button'),
  ].find((candidate: HTMLButtonElement): boolean =>
    (candidate.textContent ?? '').replace(/\s+/g, ' ').trim().startsWith(label),
  );
  if (!button) throw new Error(`« ${label} » missing`);
  button.click();
  await rendered.set({});
}

/**
 * Function titles
 *
 * @description
 * Titles of the sections.
 *
 * @param {Element} root - Form.
 *
 * @returns {readonly (string | undefined)[]} Titles in their order.
 */
const titles = (root: Element): readonly (string | undefined)[] =>
  [...root.querySelectorAll('h2')].map((title: Element): string | undefined =>
    title.textContent?.trim(),
  );

describe('MailTemplateFormComponent', (): void => {
  it('edits a reply template: its name, whether it is offered, and its text in one language at a time', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY);
    const { root, form }: Rendered = rendered;
    expect(titles(root)).toEqual(['Modèle', 'Texte']);
    expect(field(rendered, 'name').value).toBe('Décliner');
    expect(root.querySelector('#mail-template-enabled')?.getAttribute('aria-checked')).toBe('true');
    expect(field(rendered, 'subject-fr').value).toBe('Re: {{subject}}');
    expect(field(rendered, 'body-fr').getAttribute('aria-label')).toBe('Message en français');
    expect(text(root, '#mail-template-body-fr-count')).toBe('Caractères : 47 / 5000');
    expect(form.dirty()).toBe(false);
    // One switch for the subject and the message.
    expect(root.querySelectorAll('ui-locale-switch')).toHaveLength(1);
    await press(rendered, 'EN');
    expect(root.querySelector('#mail-template-body-fr')).toBeNull();
    expect(field(rendered, 'body-en').value).toContain('I cannot take this on.');
    expect(field(rendered, 'body-en').lang).toBe('en');
    expect(form.text()).toMatchObject({ locale: 'en', subject: 'Re: {{subject}}', valid: true });
  });

  it('offers a new template as soon as it is saved', async (): Promise<void> => {
    const { root }: Rendered = await render(SHIPPED_REPLY, { creating: true });
    expect(root.querySelector('#mail-template-enabled')).toBeNull();
  });

  it('switches the acknowledgement on, beside its stored state and the reminder of the privacy policy', async (): Promise<void> => {
    const rendered: Rendered = await render(ACKNOWLEDGEMENT);
    const { root, form, saved }: Rendered = rendered;
    expect(titles(root)).toEqual(['Envoi', 'Texte']);
    const toggle: HTMLButtonElement | null = root.querySelector('#mail-template-enabled');
    expect(toggle?.getAttribute('aria-checked')).toBe('false');
    expect(
      toggle
        ?.getAttribute('aria-describedby')
        ?.split(' ')
        .map((id: string): string | undefined => text(root, `#${id}`)),
    ).toEqual([
      'Désactivé',
      'Le visiteur reçoit ce mail dès que son message est envoyé, dans la langue où il lit le site, une fois par jour au plus.',
      'Votre politique de confidentialité doit mentionner cet envoi.',
    ]);
    expect(root.querySelector('#mail-template-privacy a')?.getAttribute('href')).toBe(
      '/admin/legal',
    );
    toggle?.click();
    await rendered.set({});
    expect(form.dirty()).toBe(true);
    // Nothing leaves before the change is saved.
    expect(text(root, '#mail-template-enabled-state')).toBe('Désactivé');
    form.submit();
    expect(saved).toEqual([{ ...toMailTemplateValues(ACKNOWLEDGEMENT), enabled: true }]);
    await rendered.set({ values: { ...toMailTemplateValues(ACKNOWLEDGEMENT), enabled: true } });
    expect(text(root, '#mail-template-enabled-state')).toBe('Activé');
    expect(form.dirty()).toBe(false);
  });

  it('edits the notification in French only', async (): Promise<void> => {
    const rendered: Rendered = await render(NOTIFICATION);
    const { root, form, saved }: Rendered = rendered;
    expect(titles(root)).toEqual(['Texte']);
    expect(root.querySelector('ui-locale-switch')).toBeNull();
    expect(field(rendered, 'subject-fr').getAttribute('aria-label')).toBe('Objet');
    await type(rendered, 'subject-fr', 'Un message');
    form.submit();
    expect(saved[0]?.subject).toEqual({ fr: 'Un message', en: '' });
    await type(rendered, 'subject-fr', '');
    form.submit();
    await rendered.set({});
    expect(saved).toHaveLength(1);
    expect(text(root, '[data-slot="alert-title"]')).toBe(
      'Corrigez les champs signalés avant d’enregistrer.',
    );
  });

  it('says what is wrong once the field is left, and tells the preview at once', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY);
    const { root, form }: Rendered = rendered;
    await type(rendered, 'subject-fr', 'Bonjour {{prenom}}', false);
    expect(root.querySelector('#mail-template-subject-fr-error')).toBeNull();
    expect(form.text()).toMatchObject({ subject: 'Bonjour {{prenom}}', valid: false });
    field(rendered, 'subject-fr').blur();
    await rendered.set({});
    expect(text(root, '#mail-template-subject-fr-error')).toBe(
      '{{prenom}} n’existe pas pour ce mail. Utilisez les boutons sous le message.',
    );
    expect(field(rendered, 'subject-fr').getAttribute('aria-invalid')).toBe('true');
    expect(field(rendered, 'subject-fr').getAttribute('aria-describedby')).toBe(
      'mail-template-subject-fr-error mail-template-subject-fr-count',
    );
    await type(rendered, 'subject-fr', 'Bonjour {{name');
    expect(text(root, '#mail-template-subject-fr-error')).toBe(
      'Il manque des accolades autour d’une variable. Utilisez les boutons sous le message.',
    );
    await type(rendered, 'subject-fr', 'a'.repeat(201));
    expect(text(root, '#mail-template-subject-fr-error')).toBe('200 caractères maximum.');
    expect(text(root, '#mail-template-subject-fr-count')).toBe('Caractères : 201 / 200');
    await type(rendered, 'name', '  ');
    expect(text(root, '#mail-template-name-error')).toBe('Donnez un nom à ce modèle.');
  });

  it('shows every error of a refused save, in the language that holds one, and goes to it', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY);
    const { root, form, saved }: Rendered = rendered;
    await press(rendered, 'EN');
    await type(rendered, 'subject-en', '', false);
    await type(rendered, 'body-en', '', false);
    await press(rendered, 'FR');
    form.submit();
    await rendered.set({});
    expect(saved).toEqual([]);
    expect(text(root, '[data-slot="alert-title"]')).toBe(
      'Corrigez les champs signalés, en français et en anglais, avant d’enregistrer.',
    );
    expect(text(root, '#mail-template-subject-en-error')).toBe('Écrivez l’objet en anglais.');
    expect(text(root, '#mail-template-body-en-error')).toBe('Écrivez le message en anglais.');
    expect(document.activeElement).toBe(field(rendered, 'subject-en'));
    // An error on screen comes first: the page stays where it is.
    await press(rendered, 'FR');
    await type(rendered, 'subject-fr', '');
    await type(rendered, 'body-fr', '');
    form.submit();
    await rendered.set({});
    expect(text(root, '#mail-template-subject-fr-error')).toBe('Écrivez l’objet en français.');
    expect(text(root, '#mail-template-body-fr-error')).toBe('Écrivez le message en français.');
    expect(document.activeElement).toBe(field(rendered, 'subject-fr'));
  });

  it('says nothing above the form before a save is refused, nor again once everything is corrected', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY);
    const { root, form }: Rendered = rendered;
    const notice = (): Element | null => root.querySelector('[data-slot="alert-title"]');
    // A notice that comes when a field is left moves the button being pressed: the click is lost.
    await type(rendered, 'subject-fr', '');
    expect(text(root, '#mail-template-subject-fr-error')).toBe('Écrivez l’objet en français.');
    expect(notice()).toBeNull();
    await type(rendered, 'body-fr', '');
    form.submit();
    await rendered.set({});
    expect(notice()).not.toBeNull();

    await type(rendered, 'subject-fr', 'Re: {{subject}}');
    expect(notice()).not.toBeNull();
    await type(rendered, 'body-fr', 'Bonjour');
    expect(notice()).toBeNull();
    // A variable typed by hand is wrong until its last brace.
    await type(rendered, 'body-fr', 'Bonjour {{', false);
    expect(notice()).toBeNull();
  });

  it('forgets a refused save with the changes', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY, {
      creating: true,
      values: { ...toMailTemplateValues(SHIPPED_REPLY), name: '' },
    });
    const { root, form }: Rendered = rendered;
    await type(rendered, 'body-fr', 'Bonjour');
    form.submit();
    await rendered.set({});
    expect(root.querySelector('[data-slot="alert-title"]')).not.toBeNull();
    // The line of the preview then starts under the alert.
    expect(root.querySelector('[data-under-alert]')).not.toBeNull();
    // The values given back still lack a name, which nobody has asked for yet.
    await press(rendered, 'Abandonner');
    await rendered.set({});
    expect(root.querySelector('[data-slot="alert-title"]')).toBeNull();
    expect(root.querySelector('[data-under-alert]')).toBeNull();
    expect(root.querySelector('#mail-template-name-error')).toBeNull();
  });

  it('puts the refusal of the service on its field until that text changes', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY);
    const { root, form, saved }: Rendered = rendered;
    await type(rendered, 'name', 'Refuser');
    form.submit();
    expect(saved[0]?.name).toBe('Refuser');
    await rendered.set({ serverErrors: [{ field: 'body.en', message: 'Unknown variable.' }] });
    // The refused text is the English one.
    expect(text(root, '#mail-template-body-en-error')).toBe('Le serveur a refusé ce texte.');
    expect(document.activeElement).toBe(field(rendered, 'body-en'));
    await type(rendered, 'body-en', 'Hello.');
    expect(root.querySelector('#mail-template-body-en-error')).toBeNull();
    form.submit();
    expect(saved[1]?.body.en).toBe('Hello.');
  });

  it('inserts a variable at the end of the message, then where the caret was last', async (): Promise<void> => {
    const rendered: Rendered = await render(ACKNOWLEDGEMENT);
    const { root }: Rendered = rendered;
    const labels: (string | undefined)[] = [
      ...root.querySelectorAll('[aria-labelledby="mail-template-variables"] button'),
    ].map((button: Element): string | undefined => button.textContent?.trim());
    expect(labels).toEqual(['Objet', 'Date', 'Site']);
    await press(rendered, 'Site');
    expect(field(rendered, 'body-fr').value).toBe('Bonjour,\n\nReçu le {{date}}.{{site}}');
    expect(document.activeElement).toBe(field(rendered, 'body-fr'));

    const subject: HTMLInputElement | HTMLTextAreaElement = field(rendered, 'subject-fr');
    subject.focus();
    subject.setSelectionRange(0, 5);
    await press(rendered, 'Date');
    expect(subject.value).toBe('{{date}} message est arrivé');
    expect(document.activeElement).toBe(subject);
    expect(rendered.form.text().subject).toBe('{{date}} message est arrivé');
  });

  it('leaves the focus to the text while a variable is pressed, and shows an unnamed one by its code', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY, { variables: ['name', 'budget'] });
    const [name, unnamed] = [
      ...rendered.root.querySelectorAll('[aria-labelledby="mail-template-variables"] button'),
    ];
    const down: MouseEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    name?.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
    expect(unnamed?.textContent?.trim()).toBe('budget');
  });

  it('writes nothing while a save is running', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY);
    await type(rendered, 'name', 'Refuser');
    await rendered.set({ pending: true });
    expect(field(rendered, 'name').matches(':disabled')).toBe(true);
    rendered.form.submit();
    expect(rendered.saved).toEqual([]);
  });

  it('saves with Enter, without leaving the page', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY);
    await type(rendered, 'name', 'Refuser');
    const sent: SubmitEvent = new SubmitEvent('submit', { bubbles: true, cancelable: true });
    rendered.root.querySelector('form')?.dispatchEvent(sent);
    expect(sent.defaultPrevented).toBe(true);
    expect(rendered.saved.map(({ name }: MailTemplateFormValues): string => name)).toEqual([
      'Refuser',
    ]);
  });

  it('asks before it gives the stored text back', async (): Promise<void> => {
    const rendered: Rendered = await render(SHIPPED_REPLY);
    const { form, confirm }: Rendered = rendered;
    await type(rendered, 'name', 'Refuser');
    confirm.mockResolvedValueOnce(false);
    await press(rendered, 'Abandonner');
    expect(confirm.mock.calls[0]?.[0].title).toBe('Abandonner les modifications\u00a0?');
    expect(field(rendered, 'name').value).toBe('Refuser');
    await press(rendered, 'Abandonner');
    await rendered.set({});
    expect(field(rendered, 'name').value).toBe('Décliner');
    expect(form.dirty()).toBe(false);
  });

  it('takes the focus of a button that leaves', async (): Promise<void> => {
    const { root, form }: Rendered = await render(SHIPPED_REPLY);
    form.focus();
    expect(document.activeElement).toBe(root.querySelector('form'));
  });
});
