import { registerLocaleData } from '@angular/common';
import localeFr from '@angular/common/locales/fr';
import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { AdminMessage } from '@vfortin/contact-web-data-access';
import { VISITOR } from '@internal/contact-web-feature-admin/lib/testing/conversations';
import { MessageDetailComponent } from '@internal/contact-web-feature-admin/lib/ui/components/message-detail/message-detail.component';

registerLocaleData(localeFr);

/**
 * Interface Rendered
 * @interface Rendered
 *
 * @description
 * Message in the page with what it asks for.
 */
interface Rendered {
  readonly root: HTMLElement;
  readonly asked: string[];
  readonly set: (inputs: Record<string, unknown>) => Promise<void>;
}

/**
 * Function render
 *
 * @description
 * Renders a message in the document, so that the focus is real.
 *
 * @param {AdminMessage} [message] - Message.
 *
 * @returns {Promise<Rendered>} Rendered message.
 */
async function render(message: AdminMessage = VISITOR): Promise<Rendered> {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture: ComponentFixture<MessageDetailComponent> =
    TestBed.createComponent(MessageDetailComponent);
  const { componentInstance: detail, componentRef } = fixture;
  const asked: string[] = [];
  detail.replyRequested.subscribe((): unknown => asked.push('reply'));
  detail.copyRequested.subscribe((): unknown => asked.push('copy'));
  detail.archiveRequested.subscribe((): unknown => asked.push('archive'));
  detail.removeRequested.subscribe((): unknown => asked.push('remove'));
  const set = async (values: Record<string, unknown>): Promise<void> => {
    for (const [name, value] of Object.entries(values)) componentRef.setInput(name, value);
    await fixture.whenStable();
  };
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  await set({ message });
  return { root, asked, set };
}

/**
 * Function part
 *
 * @description
 * Part of the message by the name of its slot.
 *
 * @param {HTMLElement} root - Message.
 * @param {string} slot - Name.
 *
 * @returns {HTMLElement} Part.
 */
function part(root: HTMLElement, slot: string): HTMLElement {
  const found: HTMLElement | null = root.querySelector(`[data-slot="${slot}"]`);
  if (!found) throw new Error(`${slot} missing`);
  return found;
}

/**
 * Function buttons
 *
 * @description
 * Buttons of a part.
 *
 * @param {HTMLElement} root - Message.
 * @param {string} slot - Name of the part.
 *
 * @returns {HTMLButtonElement[]} Buttons, in order.
 */
const buttons = (root: HTMLElement, slot: string): HTMLButtonElement[] => [
  ...part(root, slot).querySelectorAll<HTMLButtonElement>('button'),
];

describe('MessageDetailComponent', (): void => {
  afterEach((): void => {
    document.body.replaceChildren();
    document.querySelector('.cdk-overlay-container')?.replaceChildren();
  });

  it('starts another message at its top, and leaves the reader in place when the same one changes', async (): Promise<void> => {
    const { root, set }: Rendered = await render();
    const scroll: HTMLElement = part(root, 'message-scroll');
    scroll.scrollTop = 240;
    await set({ message: { ...VISITOR, status: 'archived', version: 3 } });
    expect(scroll.scrollTop).toBe(240);
    await set({ message: { ...VISITOR, id: 'm2' } });
    expect(scroll.scrollTop).toBe(0);
  });

  it('gives a word to each action of the message, and waits for the write in progress', async (): Promise<void> => {
    const { root, asked, set }: Rendered = await render();
    const [archive, remove, more] = buttons(root, 'message-actions');
    expect([archive, remove].map((button) => button?.textContent?.trim())).toEqual([
      'Archiver',
      'Supprimer',
    ]);
    expect(more?.getAttribute('aria-label')).toBe('Autres actions');
    archive?.click();
    remove?.click();
    expect(asked).toEqual(['archive', 'remove']);

    await set({ writing: true });
    archive?.click();
    remove?.click();
    expect(archive?.getAttribute('aria-disabled')).toBe('true');
    expect(asked).toHaveLength(2);

    // An archived message is not archived again, and can still be answered.
    await set({ writing: false, message: { ...VISITOR, status: 'archived' } });
    expect(buttons(root, 'message-actions')[0]?.textContent?.trim()).toBe('Supprimer');
    buttons(root, 'message-foot')[0]?.click();
    expect(asked.at(-1)).toBe('reply');
  });

  it('keeps the mail program and the address in the menu', async (): Promise<void> => {
    const { root, asked }: Rendered = await render();
    buttons(root, 'message-actions')[2]?.click();
    const [mail, copy] = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    expect(mail?.textContent?.trim()).toBe('Répondre depuis ma messagerie');
    expect(mail?.getAttribute('href')).toBe('mailto:camille@exemple.test');
    expect(copy?.textContent?.trim()).toBe('Copier l’adresse');
    copy?.click();
    expect(asked).toEqual(['copy']);
  });

  it('opens the mail program on the address alone, whatever the visitor typed in it', async (): Promise<void> => {
    const email: string = 'camille%40client.test?bcc=other%40evil.test&body=Bonjour&x=@evil.test';
    const { root }: Rendered = await render({ ...VISITOR, email });
    buttons(root, 'message-actions')[2]?.click();
    const links: HTMLAnchorElement[] = [
      ...document.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]'),
    ];
    expect(links).toHaveLength(2);
    for (const link of links) {
      const { pathname, search }: URL = new URL(link.href);
      expect(decodeURIComponent(pathname)).toBe(email);
      expect(search).toBe('');
    }
  });

  it('offers to take up a text left for the message', async (): Promise<void> => {
    const { root, asked, set }: Rendered = await render();
    const [reply] = buttons(root, 'message-foot');
    expect(reply?.textContent).toContain('Répondre');
    expect(reply?.getAttribute('aria-keyshortcuts')).toBe('R');
    await set({ draft: true });
    expect(reply?.textContent).toContain('Reprendre le brouillon');
    reply?.click();
    expect(asked).toEqual(['reply']);
  });

  it('gives the focus back to the action when the reply closes, on the same message only', async (): Promise<void> => {
    const { root, set }: Rendered = await render();
    await set({ composing: true });
    expect(buttons(root, 'message-foot')).toHaveLength(0);
    await set({ composing: false });
    expect(document.activeElement).toBe(buttons(root, 'message-foot')[0]);

    // Closed because another message opened: the focus stays with what opened it.
    (document.activeElement as HTMLElement).blur();
    await set({ composing: true });
    await set({ composing: false, message: { ...VISITOR, id: 'm2' } });
    expect(document.activeElement).toBe(document.body);
  });
});
