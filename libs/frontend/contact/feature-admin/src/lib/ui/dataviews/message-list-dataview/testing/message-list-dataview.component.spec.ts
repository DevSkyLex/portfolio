import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { MockInstance } from 'vitest';
import type { AdminMessage } from '@vfortin/contact-web-data-access';
import { VISITOR } from '@internal/contact-web-feature-admin/lib/testing/conversations';
import { MessageListDataviewComponent } from '@internal/contact-web-feature-admin/lib/ui/dataviews/message-list-dataview/message-list-dataview.component';

registerLocaleData(localeFr);

/**
 * Interface Pages
 * @interface Pages
 *
 * @description
 * List of two pages with those that it asked for.
 */
interface Pages {
  readonly root: HTMLElement;
  readonly asked: readonly number[];
  readonly set: (inputs: Record<string, unknown>) => Promise<void>;
}

/**
 * Function pages
 *
 * @description
 * Renders one of two pages in the document, so that the focus is real.
 *
 * @param {number} page - Page shown first.
 *
 * @returns {Promise<Pages>} Rendered list.
 */
async function pages(page: number): Promise<Pages> {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture: ComponentFixture<MessageListDataviewComponent> = TestBed.createComponent(
    MessageListDataviewComponent,
  );
  const asked: number[] = [];
  fixture.componentInstance.pageChange.subscribe((next: number): void => {
    asked.push(next);
  });
  const set = async (inputs: Record<string, unknown>): Promise<void> => {
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  };
  await set({ messages: [VISITOR], label: 'Tous les messages', page, pages: 2 });
  return { root: fixture.nativeElement as HTMLElement, asked, set };
}

/**
 * Function rows
 *
 * @description
 * Renders a list and gives the buttons of its rows.
 *
 * @param {readonly AdminMessage[]} messages - Messages.
 * @param {readonly string[]} [drafts] - Messages that have a draft.
 *
 * @returns {Promise<HTMLButtonElement[]>} Rows, in order.
 */
async function rows(
  messages: readonly AdminMessage[],
  drafts: readonly string[] = [],
): Promise<HTMLButtonElement[]> {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture: ComponentFixture<MessageListDataviewComponent> = TestBed.createComponent(
    MessageListDataviewComponent,
  );
  fixture.componentRef.setInput('messages', messages);
  fixture.componentRef.setInput('label', 'Tous les messages');
  fixture.componentRef.setInput('selectedId', messages[0]?.id ?? null);
  fixture.componentRef.setInput('drafts', new Set<string>(drafts));
  await fixture.whenStable();
  return [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('li button'),
  ];
}

/**
 * Function text
 *
 * @description
 * Everything that a screen reader says of a row, on one line.
 *
 * @param {HTMLElement | undefined} row - Row.
 *
 * @returns {string | undefined} Text.
 */
const text = (row: HTMLElement | undefined): string | undefined =>
  row?.textContent?.replace(/\s+/g, ' ').trim();

describe('MessageListDataviewComponent', (): void => {
  beforeEach((): void => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-05T12:00:00.000Z') });
  });

  afterEach((): void => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('tells in words the messages that are unread and those that were answered', async (): Promise<void> => {
    const [unread, read, answered] = await rows([
      { ...VISITOR, status: 'received' },
      { ...VISITOR, id: 'm2' },
      { ...VISITOR, id: 'm3', answeredAt: '2026-11-03T10:00:00.000Z' },
    ]);
    expect(text(unread)).toMatch(/^Non lu ?Camille Martin/);
    expect(unread?.querySelector('[data-slot="unread-dot"]')).not.toBeNull();
    expect(unread?.querySelector('[data-slot="answered-mark"]')).toBeNull();

    expect(text(read)).toMatch(/^Camille Martin/);
    expect(read?.querySelector('[data-slot="answered-mark"]')).toBeNull();

    expect(text(answered)).toMatch(/^Camille Martin ?Répondu/);
    expect(
      answered?.querySelector('[data-slot="answered-mark"]')?.getAttribute('aria-hidden'),
    ).toBe('true');
  });

  it('marks the messages for which a text is waiting', async (): Promise<void> => {
    const [written, untouched] = await rows([VISITOR, { ...VISITOR, id: 'm2' }], ['m1']);
    expect(written?.querySelector('[data-slot="draft-mark"]')?.textContent?.trim()).toBe(
      'Brouillon',
    );
    expect(untouched?.querySelector('[data-slot="draft-mark"]')).toBeNull();
  });

  it('keeps the focus on the button of an end of the pages, whose press asks for nothing', async (): Promise<void> => {
    const { root, asked, set }: Pages = await pages(1);
    const [previous, next] = [...root.querySelectorAll<HTMLButtonElement>('nav button')];
    expect(previous?.getAttribute('aria-disabled')).toBe('true');
    previous?.click();
    next?.focus();
    next?.click();
    expect(asked).toEqual([2]);

    await set({ page: 2, messages: [{ ...VISITOR, id: 'm2' }] });
    expect(document.activeElement).toBe(next);
    expect(next?.getAttribute('aria-disabled')).toBe('true');
    next?.click();
    previous?.click();
    expect(asked).toEqual([2, 1]);
  });

  it('starts another page, or another filter, at its first message', async (): Promise<void> => {
    const { root, set }: Pages = await pages(1);
    const pane: Element | null = root.firstElementChild;
    const scrolled: MockInstance<Window['scrollTo']> = vi
      .spyOn(window, 'scrollTo')
      .mockImplementation((): void => undefined);
    const end = (): void => {
      if (pane) pane.scrollTop = 900;
    };
    end();
    // The same rows with a new state stay where they are, and so do those that wait for the next ones.
    await set({ messages: [{ ...VISITOR, status: 'read' }] });
    await set({ page: 2 });
    expect(pane?.scrollTop).toBe(900);
    expect(scrolled).not.toHaveBeenCalled();
    await set({ messages: [{ ...VISITOR, id: 'm2' }] });
    expect(pane?.scrollTop).toBe(0);
    expect(scrolled).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'instant' });

    end();
    await set({ page: 1, label: 'Messages non lus' });
    await set({ messages: [VISITOR] });
    expect(pane?.scrollTop).toBe(0);
  });

  it('writes the dates as the message and its replies do', async (): Promise<void> => {
    const [row] = await rows([VISITOR]);
    const time: HTMLTimeElement | null | undefined = row?.querySelector('time');
    expect(time?.getAttribute('datetime')).toBe(VISITOR.receivedAt);
    expect(time?.textContent).toMatch(/^2 nov\. à \d{2}:\d{2}$/);
  });
});
