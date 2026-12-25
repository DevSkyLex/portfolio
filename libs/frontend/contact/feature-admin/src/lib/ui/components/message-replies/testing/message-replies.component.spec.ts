import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { AdminReply } from '@vfortin/contact-web-data-access';
import { VALUES, adminReply } from '@internal/contact-web-feature-admin/lib/testing/conversations';
import { MessageRepliesComponent } from '@internal/contact-web-feature-admin/lib/ui/components/message-replies/message-replies.component';

registerLocaleData(localeFr);

/**
 * Interface Rendered
 * @interface Rendered
 *
 * @description
 * Rendered replies with what they ask for.
 */
interface Rendered {
  readonly root: HTMLElement;
  readonly retried: AdminReply[];
  readonly reloads: () => number;
  readonly set: (inputs: Record<string, unknown>) => Promise<void>;
}

/**
 * Function render
 *
 * @description
 * Renders the replies of an answered message in the page, so that the focus is real.
 *
 * @param {Record<string, unknown>} inputs - Inputs beside the replies.
 * @param {readonly AdminReply[]} replies - Replies of the message.
 *
 * @returns {Promise<Rendered>} Rendered component.
 */
async function render(
  inputs: Record<string, unknown>,
  ...replies: readonly AdminReply[]
): Promise<Rendered> {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture: ComponentFixture<MessageRepliesComponent> =
    TestBed.createComponent(MessageRepliesComponent);
  const set = async (values: Record<string, unknown>): Promise<void> => {
    for (const [name, value] of Object.entries(values)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  };
  const retried: AdminReply[] = [];
  let reloads: number = 0;
  fixture.componentInstance.retryRequested.subscribe((reply: AdminReply): void => {
    retried.push(reply);
  });
  fixture.componentInstance.reloadRequested.subscribe((): void => {
    reloads++;
  });
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await set({ replies, subject: VALUES.subject, expected: true, ...inputs });
  return { root, retried, reloads: (): number => reloads, set };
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

describe('MessageRepliesComponent', (): void => {
  beforeEach((): void => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-05T12:00:00.000Z') });
  });

  afterEach((): void => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('shows the replies oldest first, each with its state in words, its date and its text', async (): Promise<void> => {
    const { root }: Rendered = await render(
      {},
      adminReply('r1'),
      adminReply('r2', {
        status: 'queued',
        sentAt: null,
        body: 'Une précision.',
        createdAt: '2026-11-05T09:30:00.000Z',
      }),
    );
    expect(root.querySelector('ol')?.getAttribute('aria-label')).toBe('Vos réponses');
    const [sent, queued] = [...root.querySelectorAll('li')];
    expect(sent && text(sent, '[data-slot="reply-status"]')).toBe('Envoyée');
    expect(sent?.querySelector('time')?.getAttribute('datetime')).toBe('2026-11-03T10:00:20.000Z');
    expect(sent && text(sent, 'time')).toMatch(/^3 nov\. à \d{2}:\d{2}$/);
    expect(sent?.querySelector('[data-slot="reply-text"]')?.textContent).toBe(
      'Bonjour,\nparlons-en.',
    );
    // Until it leaves, a reply carries the moment it was written; its state is read out when it changes.
    expect(queued && text(queued, '[data-slot="reply-status"]')).toBe('Envoi en cours');
    expect(queued && text(queued, 'time')).toMatch(/^aujourd’hui à \d{2}:\d{2}$/);
    expect(queued?.querySelector('[data-slot="reply-status"]')?.getAttribute('aria-live')).toBe(
      'polite',
    );
    expect(queued?.querySelector('[data-slot="reply-delay"]')).toBeNull();
  });

  it('writes the subject of a reply only where it is not the one of the message', async (): Promise<void> => {
    const { root, set }: Rendered = await render(
      {},
      adminReply('r1', { subject: 'RE: Re: Un projet à construire' }),
      adminReply('r2', { subject: 'Votre devis' }),
    );
    const [same, other] = [...root.querySelectorAll('li')];
    expect(same?.querySelector('[data-slot="reply-subject"]')).toBeNull();
    expect(other && text(other, '[data-slot="reply-subject"]')).toBe('Objet : Votre devis');
    // The subject of the message is not known yet: nothing to compare with.
    await set({ subject: null });
    expect(root.querySelector('[data-slot="reply-subject"]')).toBeNull();
  });

  it('says why a reply failed and asks for it again, one at a time', async (): Promise<void> => {
    const refused: AdminReply = adminReply('r1', {
      status: 'failed',
      sentAt: null,
      failure: 'rejected',
    });
    const { root, retried, set }: Rendered = await render(
      {},
      refused,
      adminReply('r2', { status: 'failed', sentAt: null, failure: null }),
    );
    const [first, second] = [...root.querySelectorAll('li')];
    expect(first && text(first, '[data-slot="reply-status"]')).toBe('Échec');
    expect(first && text(first, '[data-slot="alert-title"]')).toBe(
      'Le serveur d’envoi a refusé cette réponse. L’adresse du visiteur ou le réglage de l’envoi est en cause.',
    );
    expect(second && text(second, '[data-slot="alert-title"]')).toBe(
      'Cette réponse n’est pas partie.',
    );
    // The reason and its button stand with the state, before a text that can be long.
    const parts: string[] = [
      ...(first?.querySelectorAll<HTMLElement>(
        '[data-slot="reply-status"], [data-slot="alert-title"], button, [data-slot="reply-text"]',
      ) ?? []),
    ].map((part: HTMLElement): string => part.dataset['slot'] ?? part.localName);
    expect(parts).toEqual(['reply-status', 'alert-title', 'button', 'reply-text']);
    const [again, other] = [...root.querySelectorAll<HTMLButtonElement>('button')];
    expect(again?.getAttribute('aria-label')).toBe('Réessayer l’envoi');
    again?.click();
    expect(retried).toEqual([refused]);

    await set({ retryingId: 'r1' });
    expect(again?.querySelector('ui-spinner')).not.toBeNull();
    expect(other?.querySelector('ui-spinner')).toBeNull();
    expect(other?.getAttribute('aria-disabled')).toBe('true');
    other?.click();
    expect(retried).toHaveLength(1);
  });

  it('explains a reply that is late', async (): Promise<void> => {
    const { root }: Rendered = await render(
      {},
      adminReply('r1', { status: 'queued', sentAt: null, failure: 'unreachable' }),
    );
    expect(text(root, '[data-slot="reply-status"]')).toBe('Envoi en cours');
    expect(text(root, '[data-slot="reply-delay"]')).toBe(
      'Le serveur d’envoi n’a pas répondu, ou il a refusé la connexion. Un nouvel essai est prévu.',
    );
    expect(root.querySelector('button')).toBeNull();
  });

  it('gives the focus to the reply that leaves again', async (): Promise<void> => {
    const failed: AdminReply = adminReply('r1', { status: 'failed', sentAt: null });
    const { root, set }: Rendered = await render({}, failed);
    root.querySelector<HTMLButtonElement>('button')?.focus();
    await set({ retryingId: 'r1' });
    await set({ replies: [{ ...failed, status: 'queued' }], retryingId: null });
    expect(document.activeElement?.id).toBe('reply-r1');
  });

  it('brings the head of a reply that has just joined into view, and none of those read with the message', async (): Promise<void> => {
    const into: [string, unknown][] = [];
    vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
      options?: boolean | ScrollIntoViewOptions,
    ): void {
      into.push([this.id, typeof options === 'object' ? options.block : options]);
    });
    const { set }: Rendered = await render({ loading: true });
    await set({ loading: false, replies: [adminReply('r1')] });
    expect(into).toEqual([]);
    await set({ replies: [adminReply('r1'), adminReply('r2')] });
    // Its state stands above a text that can be longer than the pane.
    expect(into).toEqual([['reply-r2', 'start']]);
  });

  it('mentions a reading, or its failure, only for a message that was answered', async (): Promise<void> => {
    const { root, reloads, set }: Rendered = await render({ loading: true, expected: false });
    expect(root.childElementCount).toBe(0);
    await set({ loading: false, failed: true });
    expect(root.childElementCount).toBe(0);

    await set({ loading: true, failed: false, expected: true });
    expect(text(root, '[role="status"]')).toBe('Lecture de vos réponses…');
    await set({ loading: false, failed: true });
    expect(text(root, '[role="alert"]')).toContain('Vos réponses n’ont pas pu être lues.');

    // The button goes away with the notice: the focus moves on to what was read.
    const again: HTMLButtonElement | null = root.querySelector('button');
    again?.focus();
    again?.click();
    expect(reloads()).toBe(1);
    await set({ loading: true, failed: false });
    await set({ loading: false, replies: [adminReply('r1')] });
    expect(document.activeElement?.id).toBe('reply-r1');
  });

  it('gives the focus back to the button when the second reading fails too', async (): Promise<void> => {
    const { root, set }: Rendered = await render({ failed: true });
    root.querySelector<HTMLButtonElement>('button')?.focus();
    root.querySelector<HTMLButtonElement>('button')?.click();
    await set({ loading: true, failed: false });
    await set({ loading: false, failed: true });
    expect(document.activeElement).toBe(root.querySelector('button'));
  });
});
