import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  signal,
  viewChild,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type {
  AdminMailSettings,
  AdminMailTemplate,
  AdminMessage,
  ReplyVariables,
  StoreError,
} from '@vfortin/contact-web-data-access';
import {
  MAILBOXES,
  VALUES,
  VISITOR,
  template,
} from '@internal/contact-web-feature-admin/lib/testing/conversations';
import type { ReplyFormValues } from '@internal/contact-web-feature-admin/lib/ui/forms/reply-form/models/reply-form-values.model';
import { ReplyFormComponent } from '@internal/contact-web-feature-admin/lib/ui/forms/reply-form/reply-form.component';

/**
 * Component PaneHostComponent
 * @class PaneHostComponent
 *
 * @description
 * Stands for the pane: it keeps the values, renders the actions of the form elsewhere and records what is asked.
 */
@Component({
  imports: [NgTemplateOutlet, ReplyFormComponent],
  template: `
    <contact-reply-form
      [message]="message()"
      [settings]="settings()"
      [templates]="templates()"
      [variables]="variables()"
      [preparing]="preparing()"
      [unprepared]="unprepared()"
      [pending]="pending()"
      [error]="error()"
      [(values)]="values"
      (submitted)="sent.push($event)"
      (cancelled)="cancelled.push(true)"
      (prepareRequested)="prepared.push(true)"
    />
    <footer><ng-container [ngTemplateOutlet]="form()?.actions() ?? null" /></footer>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class PaneHostComponent {
  public readonly message: WritableSignal<AdminMessage> = signal<AdminMessage>(VISITOR);
  public readonly settings: WritableSignal<AdminMailSettings | null> =
    signal<AdminMailSettings | null>(MAILBOXES);
  public readonly templates: WritableSignal<readonly AdminMailTemplate[]> = signal<
    readonly AdminMailTemplate[]
  >([template('call', 'Proposer un échange'), template('decline', 'Décliner')]);
  public readonly variables: WritableSignal<ReplyVariables | null> = signal<ReplyVariables | null>(
    VALUES,
  );
  public readonly preparing: WritableSignal<boolean> = signal<boolean>(false);
  public readonly unprepared: WritableSignal<boolean> = signal<boolean>(false);
  public readonly pending: WritableSignal<boolean> = signal<boolean>(false);
  public readonly error: WritableSignal<StoreError | null> = signal<StoreError | null>(null);
  public readonly values: WritableSignal<ReplyFormValues> = signal<ReplyFormValues>({
    template: null,
    subject: 'Re: Un projet à construire',
    body: '',
  });
  public readonly sent: ReplyFormValues[] = [];
  public readonly cancelled: true[] = [];
  public readonly prepared: true[] = [];
  public readonly form: Signal<ReplyFormComponent | undefined> =
    viewChild<ReplyFormComponent>(ReplyFormComponent);
}

/**
 * Interface Rendered
 * @interface Rendered
 *
 * @description
 * Form in the page with the host that keeps its values.
 */
interface Rendered {
  readonly host: PaneHostComponent;
  readonly settle: () => Promise<void>;
}

/**
 * Function render
 *
 * @description
 * Renders the form in the document, so that the focus is real.
 *
 * @returns {Promise<Rendered>} Rendered form.
 */
async function render(): Promise<Rendered> {
  const fixture: ComponentFixture<PaneHostComponent> = TestBed.createComponent(PaneHostComponent);
  document.body.append(fixture.nativeElement as HTMLElement);
  await fixture.whenStable();
  return {
    host: fixture.componentInstance,
    settle: async (): Promise<void> => {
      await new Promise((resolve: (value: unknown) => void): unknown => setTimeout(resolve));
      await fixture.whenStable();
    },
  };
}

/**
 * Function element
 *
 * @description
 * First match in the document, overlays included.
 *
 * @param {string} selector - Part to find.
 *
 * @returns {T} The element.
 */
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
  const found: T | null = document.querySelector<T>(selector);
  if (!found) throw new Error(`${selector} missing`);
  return found;
}

/**
 * Function text
 *
 * @description
 * Text of the first match on one line.
 *
 * @param {string} selector - Part to read.
 *
 * @returns {string | undefined} Text, `undefined` without a match.
 */
const text = (selector: string): string | undefined =>
  document.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();

/**
 * Function button
 *
 * @description
 * Button whose text starts with a label, as the caps of the shortcuts follow it.
 *
 * @param {string} label - Label.
 *
 * @returns {HTMLButtonElement} The button.
 */
function button(label: string): HTMLButtonElement {
  const found: HTMLButtonElement | undefined = [
    ...document.querySelectorAll<HTMLButtonElement>('button'),
  ].find((candidate: HTMLButtonElement): boolean =>
    (candidate.textContent ?? '').trim().startsWith(label),
  );
  if (!found) throw new Error(`${label} missing`);
  return found;
}

/**
 * Function type
 *
 * @description
 * Replaces the text of a field as typing does.
 *
 * @param {'subject' | 'body'} field - Field.
 * @param {string} value - Text.
 */
function type(field: 'subject' | 'body', value: string): void {
  const control: HTMLInputElement | HTMLTextAreaElement = element<
    HTMLInputElement | HTMLTextAreaElement
  >(`#reply-${field}`);
  control.focus();
  control.value = value;
  control.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Function press
 *
 * @description
 * Presses a key on the focused element.
 *
 * @param {string} key - Key.
 * @param {KeyboardEventInit} [init] - Modifiers.
 *
 * @returns {boolean} Whether the browser is left to act on it.
 */
const press = (key: string, init: KeyboardEventInit = {}): boolean =>
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  );

/**
 * Function choose
 *
 * @description
 * Opens the choice of templates and picks one.
 *
 * @param {Rendered} rendered - Rendered form.
 * @param {string} name - Template.
 *
 * @returns {Promise<void>} Completion.
 */
async function choose({ settle }: Rendered, name: string): Promise<void> {
  element('#reply-template').click();
  await settle();
  [...document.querySelectorAll<HTMLElement>('[role="option"]')]
    .find((option: HTMLElement): boolean => option.textContent?.trim() === name)
    ?.click();
  await settle();
}

/**
 * Function refusal
 *
 * @description
 * Error of the store after a refused sending.
 *
 * @param {number | null} status - HTTP status.
 * @param {string[]} [fields] - Fields that the service refuses.
 *
 * @returns {StoreError} Error.
 */
const refusal = (status: number | null, fields: string[] = []): StoreError => ({
  message: 'Le service ne répond pas.',
  code: null,
  status,
  retryable: true,
  fieldErrors: fields.map((field: string): StoreError['fieldErrors'][number] => ({
    field,
    message: 'Invalid',
  })),
});

/** Question open over the page. */
const DIALOG: string = '[data-slot="alert-dialog-content"]';

describe('ReplyFormComponent', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('says to whom the reply goes, from which address, and where the visitor will answer', async (): Promise<void> => {
    const { host, settle }: Rendered = await render();
    expect(element('form').getAttribute('aria-labelledby')).toBe('reply-title');
    expect(text('#reply-title')).toBe('Votre réponse');
    expect(text('[data-slot="reply-route"]')).toBe('À Camille Martin, depuis bonjour@exemple.test');
    expect(text('#reply-body-hint')).toBe(
      'Sa réponse arrivera dans votre messagerie, à boite@exemple.test.',
    );
    expect(element('#reply-body').getAttribute('aria-describedby')).toBe('reply-body-hint');

    // Not read yet, or unreadable: only what is known is said.
    host.settings.set(null);
    await settle();
    expect(text('[data-slot="reply-route"]')).toBe('À Camille Martin');
    expect(document.querySelector('#reply-body-hint')).toBeNull();
    expect(element('#reply-body').hasAttribute('aria-describedby')).toBe(false);
  });

  it('starts from a template in the language of the message, with the caret at its top', async (): Promise<void> => {
    const rendered: Rendered = await render();
    const { host }: Rendered = rendered;
    host.message.set({ ...VISITOR, locale: 'en' });
    await rendered.settle();
    await choose(rendered, 'Proposer un échange');
    expect(host.values()).toEqual({
      template: 'call',
      subject: 'Re: Un projet à construire',
      body: 'Hello Camille Martin,\n\nProposer un échange, in English.',
    });
    const body: HTMLTextAreaElement = element<HTMLTextAreaElement>('#reply-body');
    expect(body.lang).toBe('en');
    expect(document.activeElement).toBe(body);
    expect([body.selectionStart, body.selectionEnd]).toEqual([0, 0]);

    // Nothing was typed since: another template takes its place at once.
    await choose(rendered, 'Décliner');
    expect(document.querySelector(DIALOG)).toBeNull();
    expect(host.values().template).toBe('decline');
  });

  it('asks before a template replaces a typed text, and gives the text back on a refusal', async (): Promise<void> => {
    const rendered: Rendered = await render();
    const { host, settle }: Rendered = rendered;
    await choose(rendered, 'Proposer un échange');
    type('body', 'Bonjour Camille, une phrase à moi.');
    await choose(rendered, 'Décliner');
    expect(text(DIALOG)).toContain('Remplacer votre texte ?');
    expect(text(DIALOG)).toContain(
      'Le modèle « Décliner » prendra la place de l’objet et du message que vous avez écrits.',
    );
    button('Garder mon texte').click();
    await settle();
    expect(host.values().body).toBe('Bonjour Camille, une phrase à moi.');
    // The choice shows again the template that the text comes from.
    expect(text('#reply-template')).toBe('Proposer un échange');

    await choose(rendered, 'Décliner');
    button('Remplacer').click();
    await settle();
    expect(host.values().body).toBe('Bonjour Camille Martin,\n\nDécliner.');
  });

  it('sends with the button and with Ctrl or Cmd and Enter, and Enter in the subject goes to the text', async (): Promise<void> => {
    const { host, settle }: Rendered = await render();
    type('body', 'Bonjour');
    const values: ReplyFormValues = {
      template: null,
      subject: 'Re: Un projet à construire',
      body: 'Bonjour',
    };
    button('Envoyer').click();
    expect(host.sent).toEqual([values]);
    expect(press('Enter', { ctrlKey: true })).toBe(false);
    expect(press('Enter', { metaKey: true })).toBe(false);
    expect(host.sent).toHaveLength(3);
    // A line break in the text, and the Enter that ends a composed character, are not a sending.
    expect(press('Enter')).toBe(true);
    expect(press('Enter', { ctrlKey: true, isComposing: true })).toBe(true);

    element('#reply-subject').focus();
    expect(press('Enter')).toBe(false);
    await settle();
    expect(document.activeElement?.id).toBe('reply-body');
    expect(host.sent).toHaveLength(3);
  });

  it('refuses an incomplete reply and goes to what is missing, without a reproach before', async (): Promise<void> => {
    const { host, settle }: Rendered = await render();
    element('#reply-body').focus();
    element('#reply-template').focus();
    await settle();
    expect(document.querySelector('#reply-body-error')).toBeNull();

    button('Envoyer').click();
    await settle();
    expect(host.sent).toEqual([]);
    expect(text('#reply-body-error')).toBe('Écrivez votre réponse.');
    expect(element('#reply-body').getAttribute('aria-invalid')).toBe('true');
    expect(element('#reply-body').getAttribute('aria-describedby')).toBe('reply-body-error');
    expect(document.activeElement?.id).toBe('reply-body');

    type('body', 'Bonjour');
    type('subject', '  ');
    await settle();
    expect(document.querySelector('#reply-body-error')).toBeNull();
    button('Envoyer').click();
    await settle();
    expect(text('#reply-subject-error')).toBe('Écrivez l’objet de votre réponse.');
    expect(document.activeElement?.id).toBe('reply-subject');
  });

  it('counts the characters near the limit and refuses a longer text', async (): Promise<void> => {
    const { host, settle }: Rendered = await render();
    type('body', 'a'.repeat(4500));
    await settle();
    expect(text('form')).not.toContain('/ 5000');
    type('body', 'a'.repeat(5001));
    await settle();
    expect(text('form')).toContain('Caractères : 5001 / 5000');
    button('Envoyer').click();
    await settle();
    expect(text('#reply-body-error')).toBe('5000 caractères au maximum.');
    expect(host.sent).toEqual([]);
  });

  it('keeps the text and the focus while it is being sent, and neither sends twice nor closes', async (): Promise<void> => {
    const { host, settle }: Rendered = await render();
    type('body', 'Bonjour');
    host.pending.set(true);
    await settle();
    const body: HTMLTextAreaElement = element<HTMLTextAreaElement>('#reply-body');
    expect(body.readOnly).toBe(true);
    expect(body.value).toBe('Bonjour');
    expect(document.activeElement).toBe(body);
    expect(element<HTMLButtonElement>('#reply-template').disabled).toBe(true);
    expect(button('Envoi…').getAttribute('aria-disabled')).toBe('true');
    button('Envoi…').click();
    press('Enter', { ctrlKey: true });
    button('Annuler').click();
    expect(host.sent).toEqual([]);
    expect(host.cancelled).toEqual([]);

    host.pending.set(false);
    await settle();
    button('Annuler').click();
    expect(host.cancelled).toHaveLength(1);
  });

  it.each([
    [404, 'Ce message a été supprimé. Copiez votre texte si vous voulez le garder.'],
    [
      412,
      'Le message a changé pendant que vous écriviez. Il vient d’être relu : vérifiez-le, puis envoyez à nouveau.',
    ],
    [
      429,
      'Vous avez envoyé 30 réponses en une heure, la limite du site. Réessayez un peu plus tard.',
    ],
    [null, 'Le service ne répond pas.'],
  ])(
    'says beside the sending why the reply did not leave (%s)',
    async (status: number | null, why: string): Promise<void> => {
      const { host, settle }: Rendered = await render();
      type('body', 'Bonjour');
      host.error.set(refusal(status));
      await settle();
      expect(text('footer [role="alert"] [data-slot="alert-title"]')).toBe(
        'La réponse n’est pas partie.',
      );
      expect(text('footer [role="alert"] [data-slot="alert-description"]')).toBe(why);
      expect(element<HTMLTextAreaElement>('#reply-body').value).toBe('Bonjour');
    },
  );

  it('shows the refusal of a field under it, until it changes', async (): Promise<void> => {
    const { host, settle }: Rendered = await render();
    type('body', 'Bonjour');
    button('Envoyer').click();
    host.error.set(refusal(422, ['subject', 'body']));
    await settle();
    expect(document.querySelector('footer [role="alert"]')).toBeNull();
    expect(text('#reply-subject-error')).toBe(
      'Le service refuse cet objet. Modifiez-le, puis envoyez à nouveau.',
    );
    expect(text('#reply-body-error')).toBe(
      'Le service refuse ce texte. Modifiez-le, puis envoyez à nouveau.',
    );
    expect(document.activeElement?.id).toBe('reply-subject');
    type('subject', 'Re: Votre projet');
    await settle();
    expect(document.querySelector('#reply-subject-error')).toBeNull();
    expect(document.querySelector('#reply-body-error')).not.toBeNull();
  });

  it('can be written without the templates, and gives the focus to the choice once they are back', async (): Promise<void> => {
    const { host, settle }: Rendered = await render();
    host.unprepared.set(true);
    await settle();
    expect(document.querySelector('#reply-template')).toBeNull();
    expect(text('[data-slot="reply-templates-failed"]')).toBe('Modèles indisponibles Réessayer');
    button('Réessayer').focus();
    button('Réessayer').click();
    expect(host.prepared).toHaveLength(1);
    host.unprepared.set(false);
    host.preparing.set(true);
    await settle();
    expect(element<HTMLButtonElement>('#reply-template').disabled).toBe(true);
    host.preparing.set(false);
    await settle();
    expect(document.activeElement?.id).toBe('reply-template');

    // Without a template, the choice has nothing to offer.
    host.templates.set([]);
    await settle();
    expect(document.querySelector('#reply-template')).toBeNull();
  });

  it('comes into view with the caret at the end of the text', async (): Promise<void> => {
    const { host, settle }: Rendered = await render();
    host.values.set({ template: null, subject: 'Re', body: 'Bonjour Camille' });
    await settle();
    const scroll: ReturnType<typeof vi.spyOn> = vi.spyOn(Element.prototype, 'scrollIntoView');
    host.form()?.reveal();
    const body: HTMLTextAreaElement = element<HTMLTextAreaElement>('#reply-body');
    expect(document.activeElement).toBe(body);
    expect(body.selectionStart).toBe('Bonjour Camille'.length);
    expect(scroll).toHaveBeenCalledWith({ block: 'end', behavior: 'smooth' });
  });
});
