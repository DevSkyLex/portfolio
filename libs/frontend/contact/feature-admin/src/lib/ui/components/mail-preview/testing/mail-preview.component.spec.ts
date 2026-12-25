import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { rendered } from '@internal/contact-web-feature-admin/lib/testing/mails';
import { MailPreviewComponent } from '@internal/contact-web-feature-admin/lib/ui/components/mail-preview/mail-preview.component';

/**
 * Interface Rendered
 * @interface Rendered
 *
 * @description
 * Rendered preview with what it asks for.
 */
interface Rendered {
  readonly root: HTMLElement;
  readonly retries: () => number;
  readonly tests: () => number;
  readonly set: (inputs: Record<string, unknown>) => Promise<void>;
}

/**
 * Function render
 *
 * @description
 * Renders the preview of a mail that can be sent, in the page, so that the focus is real.
 *
 * @param {Record<string, unknown>} [inputs] - Changed inputs.
 *
 * @returns {Promise<Rendered>} Rendered component.
 */
async function render(inputs: Record<string, unknown> = {}): Promise<Rendered> {
  const fixture: ComponentFixture<MailPreviewComponent> =
    TestBed.createComponent(MailPreviewComponent);
  const set = async (values: Record<string, unknown>): Promise<void> => {
    for (const [name, value] of Object.entries(values)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
  };
  let retries: number = 0;
  let tests: number = 0;
  fixture.componentInstance.retried.subscribe((): void => {
    retries++;
  });
  fixture.componentInstance.testRequested.subscribe((): void => {
    tests++;
  });
  await set({
    mail: rendered('Votre devis', 'Bonjour,\n\nVoici mon tarif.'),
    locale: 'fr',
    valid: true,
    notifyTo: 'boite@exemple.test',
    ...inputs,
  });
  return {
    root: fixture.nativeElement as HTMLElement,
    retries: (): number => retries,
    tests: (): number => tests,
    set,
  };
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
 * Function button
 *
 * @description
 * Button of the preview by its words.
 *
 * @param {Element} root - Preview.
 * @param {string} label - Words of the button.
 *
 * @returns {HTMLButtonElement} Button.
 */
function button(root: Element, label: string): HTMLButtonElement {
  const found: HTMLButtonElement | undefined = [
    ...root.querySelectorAll<HTMLButtonElement>('button'),
  ].find((candidate: HTMLButtonElement): boolean => candidate.textContent?.trim() === label);
  if (!found) throw new Error(`« ${label} » missing`);
  return found;
}

/**
 * Function frameDocument
 *
 * @description
 * Document of the newest frame.
 *
 * @param {Element} root - Preview.
 *
 * @returns {string | undefined} HTML, `undefined` without a frame.
 */
const frameDocument = (root: Element): string | undefined =>
  [...root.querySelectorAll('iframe')].at(-1)?.srcdoc;

describe('MailPreviewComponent', (): void => {
  afterEach((): void => {
    document.documentElement.removeAttribute('data-theme');
  });

  it('shows the subject, then the mail in the colours of the administration', async (): Promise<void> => {
    document.documentElement.setAttribute('data-theme', 'light');
    const { root, set }: Rendered = await render();
    expect(text(root, '[data-slot="mail-subject"]')).toBe('Votre devis');
    expect(frameDocument(root)).toContain('color-scheme:light}');
    // The theme can change while the page is open.
    document.documentElement.setAttribute('data-theme', 'dark');
    await Promise.resolve();
    await set({});
    expect(frameDocument(root)).toContain('color-scheme:dark}');
  });

  it('gives the frame, which nothing can measure, the height of the texts it holds', async (): Promise<void> => {
    const { root }: Rendered = await render({
      mail: rendered('Objet', 'Bonjour,\n\nUne marque :\n-- \nla mienne.'),
    });
    const texts: (string | null)[] = [
      ...root.querySelectorAll('[aria-hidden="true"].invisible p'),
    ].map((paragraph: Element): string | null => paragraph.textContent);
    // The footer comes after the last mark, that a message may hold too.
    expect(texts).toEqual([
      'Bonjour,',
      'Une marque :\n-- \nla mienne.',
      'Portfolio\nhttps://exemple.test',
    ]);
  });

  it('shows a mail without a footer as it is', async (): Promise<void> => {
    const { root }: Rendered = await render({
      mail: { ...rendered('Objet', 'Bonjour'), text: 'Bonjour' },
    });
    expect(root.querySelectorAll('.invisible p')[0]?.textContent).toBe('Bonjour');
    expect(root.querySelectorAll('.invisible p')[1]?.textContent).toBe('');
  });

  it('switches to the plain text and back', async (): Promise<void> => {
    const { root, set }: Rendered = await render();
    button(root, 'Texte brut').click();
    await set({});
    expect(root.querySelector('[data-slot="mail-text"]')?.textContent).toBe(
      'Bonjour,\n\nVoici mon tarif.\n\n-- \nPortfolio\nhttps://exemple.test\n',
    );
    expect(root.querySelector('iframe')).toBeNull();
    button(root, 'Mise en page').click();
    await set({});
    expect(root.querySelector('[data-slot="mail-text"]')).toBeNull();
    expect(root.querySelector('iframe')).not.toBeNull();
  });

  it('says in which language the example is, when the mail has two', async (): Promise<void> => {
    const { root, set }: Rendered = await render();
    expect(text(root, '[role="status"]')).toBe('En français, avec un message d’exemple.');
    await set({ locale: 'en' });
    expect(text(root, '[role="status"]')).toBe('En anglais, avec un message d’exemple.');
    await set({ locale: null });
    expect(text(root, '[role="status"]')).toBe('Avec un message d’exemple.');
  });

  it('keeps the last correct mail during an error, and sends nothing', async (): Promise<void> => {
    const { root, tests }: Rendered = await render({ valid: false, stale: true });
    expect(text(root, '[role="status"]')).toBe(
      'Le texte a une erreur : voici sa dernière version correcte.',
    );
    expect(text(root, '[data-slot="mail-subject"]')).toBe('Votre devis');
    const test: HTMLButtonElement = button(root, 'M’envoyer un test');
    expect(test.getAttribute('aria-disabled')).toBe('true');
    test.click();
    expect(tests()).toBe(0);
  });

  it('says what it waits for when there is no mail to show', async (): Promise<void> => {
    const { root, set }: Rendered = await render({ mail: null });
    expect(root.querySelector('[data-slot="skeleton"]')).not.toBeNull();
    await set({ valid: false, stale: true });
    expect(root.querySelector('[data-slot="skeleton"]')).toBeNull();
    expect(root.textContent).toContain(
      'L’aperçu apparaît dès que l’objet et le message sont écrits, sans erreur.',
    );
    await set({ stale: false, failure: 'Le service ne répond pas.' });
    expect(root.querySelector('[data-slot="skeleton"]')).toBeNull();
    expect(root.textContent).not.toContain('L’aperçu apparaît');
  });

  it('asks for a failed rendering again, once at a time, then keeps the focus', async (): Promise<void> => {
    const { root, retries, set }: Rendered = await render({ failure: 'Le service ne répond pas.' });
    expect(text(root, '[role="status"]')).toBe(
      'L’aperçu n’est pas à jour. Le service ne répond pas.',
    );
    const retry: HTMLButtonElement = button(root, 'Réessayer');
    retry.focus();
    retry.click();
    expect(retries()).toBe(1);
    await set({ rendering: true });
    expect(retry.getAttribute('aria-busy')).toBe('true');
    retry.click();
    expect(retries()).toBe(1);
    await set({ rendering: false, failure: null });
    expect(root.contains(retry)).toBe(false);
    expect(document.activeElement).toBe(root.querySelector('aside'));
  });

  it('leaves the focus where it is when the button was not the one in use', async (): Promise<void> => {
    const { root, set }: Rendered = await render({ failure: 'Le service ne répond pas.' });
    const test: HTMLButtonElement = button(root, 'M’envoyer un test');
    test.focus();
    await set({ failure: null });
    expect(document.activeElement).toBe(test);
  });

  it('sends one test at a time, to the address it names', async (): Promise<void> => {
    const { root, tests, set }: Rendered = await render();
    const test: HTMLButtonElement = button(root, 'M’envoyer un test');
    expect(text(root, '#mail-test-note')).toBe(
      'À boite@exemple.test, cinq fois par heure au plus.',
    );
    expect(test.getAttribute('aria-describedby')).toBe('mail-test-note');
    test.click();
    expect(tests()).toBe(1);
    await set({ testing: true });
    expect(test.getAttribute('aria-busy')).toBe('true');
    test.click();
    expect(tests()).toBe(1);
  });
});
