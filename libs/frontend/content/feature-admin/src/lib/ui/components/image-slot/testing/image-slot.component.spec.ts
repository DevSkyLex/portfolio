import { Component, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { form, type FieldTree } from '@angular/forms/signals';
import { ImageSlotComponent } from '@internal/content-web-feature-admin/lib/ui/components/image-slot/image-slot.component';
import type { ImageSlotShape } from '@internal/content-web-feature-admin/lib/ui/components/image-slot/models/image-slot-shape.type';
import type { BilingualText } from '@internal/content-web-feature-admin/lib/ui/forms/project-form/models/bilingual-text.interface';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Owns the values of a slot and records what it reports.
 */
@Component({
  imports: [ImageSlotComponent],
  template: `
    <h2 id="edit-logo-label">Logo</h2>
    <content-image-slot
      name="logo"
      form="edit-form"
      uploadable
      [shape]="shape()"
      [media]="media()"
      [src]="src()"
      [alt]="described() ? texts : null"
      [mediaError]="error()"
      [uploading]="uploading()"
      (picked)="picked.push($event)"
      (removed)="media.set('')"
    />
  `,
})
class HostComponent {
  // #region Properties
  /** How the picture shows. */
  public readonly shape: WritableSignal<ImageSlotShape> = signal<ImageSlotShape>('square');

  /** Media of the picture. */
  public readonly media: WritableSignal<string> = signal<string>('');

  /** URL of the picture. */
  public readonly src: WritableSignal<string | null> = signal<string | null>('/media/logo.webp');

  /** Whether the picture takes an alternative text. */
  public readonly described: WritableSignal<boolean> = signal<boolean>(false);

  /** Error of the picture. */
  public readonly error: WritableSignal<string | null> = signal<string | null>(null);

  /** Whether a picture is being sent. */
  public readonly uploading: WritableSignal<boolean> = signal<boolean>(false);

  /** Files reported by the slot. */
  public readonly picked: File[] = [];

  /** Alternative texts. */
  public readonly texts: FieldTree<BilingualText, string | number, 'writable'> = form(
    signal<BilingualText>({ fr: 'Façade', en: '' }),
  );
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Mounts the host.
 *
 * @returns {Promise<{ fixture: ComponentFixture<HostComponent>; host: HostComponent; slot: HTMLElement }>} Handles.
 */
async function setup(): Promise<{
  fixture: ComponentFixture<HostComponent>;
  host: HostComponent;
  slot: HTMLElement;
}> {
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  await fixture.whenStable();
  const slot: HTMLElement | null = (fixture.nativeElement as HTMLElement).querySelector(
    'content-image-slot',
  );
  if (!slot) throw new Error('slot missing');
  return { fixture, host: fixture.componentInstance, slot };
}

/**
 * Function button
 *
 * @description
 * Button of the slot by visible label.
 *
 * @param {HTMLElement} slot - Slot.
 * @param {string} label - Label.
 *
 * @returns {HTMLButtonElement} Button.
 */
function button(slot: HTMLElement, label: string): HTMLButtonElement {
  const found: HTMLButtonElement | undefined = [...slot.querySelectorAll('button')].find(
    (candidate: HTMLButtonElement): boolean => candidate.textContent?.trim() === label,
  );
  if (!found) throw new Error(`${label} missing`);
  return found;
}

describe('ImageSlotComponent', (): void => {
  it('offers one drop zone without picture, and reports the chosen file', async (): Promise<void> => {
    const { host, slot } = await setup();
    const zone: HTMLButtonElement = button(slot, 'Choisir une image');
    expect(slot.querySelectorAll('button')).toHaveLength(1);
    expect(zone.dataset['slot']).toBe('logo-placeholder');
    expect(zone.getAttribute('aria-describedby')).toBe('edit-logo-label edit-logo-formats');
    const picker: HTMLInputElement | null = slot.querySelector<HTMLInputElement>('#edit-logo-file');
    if (!picker) throw new Error('picker missing');
    const file: File = new File(['png'], 'logo.png', { type: 'image/png' });
    Object.defineProperty(picker, 'files', { value: [file] });
    picker.dispatchEvent(new Event('change'));
    expect(host.picked).toEqual([file]);
  });

  it('shows a square picture whole, without an alternative text unless the form gives one', async (): Promise<void> => {
    const { fixture, host, slot } = await setup();
    host.media.set('logo');
    await fixture.whenStable();
    const image: HTMLImageElement | null = slot.querySelector('img');
    expect(image?.getAttribute('src')).toBe('/media/logo.webp');
    expect(image?.classList).toContain('size-24');
    expect(image?.classList).toContain('object-contain');
    expect(slot.querySelector('textarea')).toBeNull();

    host.described.set(true);
    await fixture.whenStable();
    const text: HTMLTextAreaElement | null = slot.querySelector('textarea');
    expect(text?.id).toBe('edit-logo-alt-fr');
    expect(text?.value).toBe('Façade');
    expect(text?.getAttribute('form')).toBe('edit-form');
  });

  it('crops a landscape picture and keeps a portrait one whole', async (): Promise<void> => {
    const { fixture, host, slot } = await setup();
    host.media.set('cover');
    host.shape.set('landscape');
    await fixture.whenStable();
    expect(slot.querySelector('img')?.classList).toContain('object-cover');
    host.shape.set('portrait');
    await fixture.whenStable();
    expect(slot.querySelector('img')?.classList).toContain('object-contain');
    expect(slot.querySelector('img')?.classList).toContain('max-h-72');
  });

  it('says when the picture cannot be shown', async (): Promise<void> => {
    const { fixture, host, slot } = await setup();
    host.media.set('logo');
    host.src.set(null);
    await fixture.whenStable();
    expect(slot.querySelector('img')).toBeNull();
    expect(slot.querySelector('[data-slot="logo-placeholder"]')?.textContent).toContain(
      'Image indisponible',
    );
    expect(button(slot, 'Remplacer')).toBeDefined();
  });

  it('describes the picker button with the error of the picture', async (): Promise<void> => {
    const { fixture, host, slot } = await setup();
    host.media.set('logo');
    host.error.set('Logo refusé.');
    await fixture.whenStable();
    expect(slot.querySelector('#edit-logo-error')?.textContent?.trim()).toBe('Logo refusé.');
    expect(button(slot, 'Remplacer').getAttribute('aria-invalid')).toBe('true');
    expect(button(slot, 'Remplacer').getAttribute('aria-describedby')).toBe(
      'edit-logo-label edit-logo-error',
    );
  });

  it('keeps the focus when the picture is removed, and takes no file while sending', async (): Promise<void> => {
    const { fixture, host, slot } = await setup();
    document.body.append(fixture.nativeElement);
    host.media.set('logo');
    await fixture.whenStable();
    const remove: HTMLButtonElement = button(slot, 'Retirer');
    remove.focus();
    remove.click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(button(slot, 'Choisir une image'));

    host.uploading.set(true);
    await fixture.whenStable();
    const picker: HTMLInputElement | null = slot.querySelector<HTMLInputElement>('#edit-logo-file');
    const opened: ReturnType<typeof vi.spyOn> = vi.spyOn(picker as HTMLInputElement, 'click');
    button(slot, 'Envoi…').click();
    expect(opened).not.toHaveBeenCalled();
  });
});
