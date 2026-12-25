import { Component, LOCALE_ID, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { AdminMedia } from '@vfortin/content-web-data-access/admin';
import { siteDocument } from '@internal/content-web-feature-admin/lib/testing/site-settings';
import { DocumentSlotComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/document-slot/document-slot.component';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Owns the file of a slot and records what it reports.
 */
@Component({
  imports: [DocumentSlotComponent],
  template: `<content-document-slot
    name="cv"
    label="CV en anglais"
    hint="Sans lui, le CV français."
    [media]="media()"
    [document]="file()"
    [error]="error()"
    [uploading]="uploading()"
    (picked)="picked.push($event)"
    (removed)="media.set('')"
  />`,
})
class HostComponent {
  // #region Properties
  /** Media of the file. */
  public readonly media: WritableSignal<string> = signal<string>('');

  /** The file, unknown until the page has read it. */
  public readonly file: WritableSignal<AdminMedia | null> = signal<AdminMedia | null>(null);

  /** Error of the file. */
  public readonly error: WritableSignal<string | null> = signal<string | null>(null);

  /** Whether a file is being sent. */
  public readonly uploading: WritableSignal<boolean> = signal<boolean>(false);

  /** Files reported by the slot. */
  public readonly picked: File[] = [];
  // #endregion
}

/**
 * Interface Opened
 *
 * @description
 * Harness of the rendered slot.
 */
interface Opened {
  readonly host: HostComponent;
  readonly root: HTMLElement;
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Renders the slot in the French administration.
 *
 * @param {string} [media=''] - Its file.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(media: string = ''): Promise<Opened> {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  fixture.componentInstance.media.set(media);
  if (media) fixture.componentInstance.file.set(siteDocument(media));
  const settle = async (): Promise<void> => {
    await fixture.whenStable();
  };
  await settle();
  return { host: fixture.componentInstance, root, settle };
}

/**
 * Function button
 *
 * @description
 * Button of the slot by its text.
 *
 * @param {HTMLElement} root - Slot.
 * @param {string} label - Text.
 *
 * @returns {HTMLButtonElement} Button.
 */
function button(root: HTMLElement, label: string): HTMLButtonElement {
  const found: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(
    (candidate: HTMLButtonElement): boolean => candidate.textContent?.trim() === label,
  );
  if (!found) throw new Error(`${label} missing`);
  return found;
}

/**
 * Function described
 *
 * @description
 * Texts that describe an element.
 *
 * @param {HTMLElement} element - Element.
 *
 * @returns {(string | undefined)[]} Texts, in their order.
 */
const described = (element: HTMLElement): (string | undefined)[] =>
  (element.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id: string): string | undefined =>
      document.getElementById(id)?.textContent?.replace(/\s+/g, ' ').trim(),
    );

/**
 * Function dragged
 *
 * @description
 * Drag event over the drop zone, as a file manager sends it.
 *
 * @param {string} type - Event.
 * @param {File[]} files - Dragged files.
 *
 * @returns {Event} The event.
 */
function dragged(type: string, files: File[]): Event {
  const event: Event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', {
    value: { types: files.length > 0 ? ['Files'] : ['text/plain'], files, dropEffect: 'copy' },
  });
  return event;
}

/** A PDF of the owner. */
const PDF: File = new File(['%PDF'], 'cv.pdf', { type: 'application/pdf' });

describe('DocumentSlotComponent', (): void => {
  afterEach((): void => document.body.replaceChildren());

  it('offers one drop zone, described by what it is for and what it takes', async (): Promise<void> => {
    const { host, root } = await open();
    const zone: HTMLButtonElement = button(root, 'Choisir un PDF');
    expect(root.querySelectorAll('button')).toHaveLength(1);
    expect(described(zone)).toEqual([
      'CV en anglais',
      'PDF, 5 Mo au plus. Sans lui, le CV français.',
    ]);
    const picker: HTMLInputElement | null = root.querySelector('#edit-cv-file');
    if (!picker) throw new Error('picker missing');
    expect(picker.accept).toBe('application/pdf');
    const opened: ReturnType<typeof vi.spyOn> = vi.spyOn(picker, 'click');
    zone.click();
    expect(opened).toHaveBeenCalledOnce();
    Object.defineProperty(picker, 'files', { value: [PDF] });
    picker.dispatchEvent(new Event('change'));
    expect(host.picked).toEqual([PDF]);
  });

  it('takes a dropped file, and leaves to the browser what is not one', async (): Promise<void> => {
    const { host, root, settle } = await open();
    const zone: HTMLButtonElement = button(root, 'Choisir un PDF');
    const text: Event = dragged('dragover', []);
    zone.dispatchEvent(text);
    expect(text.defaultPrevented).toBe(false);
    const over: Event = dragged('dragover', [PDF]);
    zone.dispatchEvent(over);
    await settle();
    expect(over.defaultPrevented).toBe(true);
    expect(zone.hasAttribute('data-dragging')).toBe(true);
    zone.dispatchEvent(dragged('drop', [PDF]));
    await settle();
    expect(zone.hasAttribute('data-dragging')).toBe(false);
    expect(host.picked).toEqual([PDF]);
  });

  it('takes no other file while it sends one, and says that it does', async (): Promise<void> => {
    const { host, root, settle } = await open();
    host.uploading.set(true);
    await settle();
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('Envoi…');
    // Still focusable: the owner stays where they were.
    const zone: HTMLButtonElement = button(root, 'Envoi…');
    expect(zone.disabled).toBe(false);
    expect(zone.getAttribute('aria-disabled')).toBe('true');
    zone.dispatchEvent(dragged('drop', [PDF]));
    expect(host.picked).toEqual([]);
  });

  it('names its file, with its size, and opens it in a new tab', async (): Promise<void> => {
    const { host, root, settle } = await open('stored');
    expect(root.querySelector('p')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('PDF, 185 ko');
    const link: HTMLAnchorElement | null = root.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/media/stored.pdf');
    expect([link?.target, link?.rel]).toEqual(['_blank', 'noopener']);
    expect(link?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Ouvrir CV en anglais, dans un nouvel onglet',
    );
    expect(described(button(root, 'Remplacer'))).toEqual(['CV en anglais']);
    // A media that the page does not know can still be replaced or removed.
    host.file.set(null);
    await settle();
    expect(root.textContent).toContain('Fichier indisponible');
    expect(root.querySelector('a')).toBeNull();
    expect(button(root, 'Remplacer')).toBeDefined();
  });

  it('keeps the focus in the slot when the removed file takes its button away', async (): Promise<void> => {
    const { root, settle } = await open('stored');
    const remove: HTMLButtonElement = button(root, 'Retirer');
    remove.focus();
    remove.click();
    await settle();
    expect(document.activeElement).toBe(button(root, 'Choisir un PDF'));
  });

  it('ties a refusal to the button that corrects it', async (): Promise<void> => {
    const { host, root, settle } = await open('stored');
    host.error.set('Ce fichier n’est plus utilisable.');
    await settle();
    const replace: HTMLButtonElement = button(root, 'Remplacer');
    expect(replace.getAttribute('aria-invalid')).toBe('true');
    expect(described(replace)).toEqual(['CV en anglais', 'Ce fichier n’est plus utilisable.']);
  });
});
