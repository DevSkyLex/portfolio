import { Component, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { form, type FieldTree } from '@angular/forms/signals';
import type { BilingualText } from '@vfortin/content-web-data-access/admin';
import { BilingualFieldComponent } from '@internal/content-web-feature-admin/lib/ui/components/bilingual-field/bilingual-field.component';
import { bilingualText } from '@internal/content-web-feature-admin/lib/utils/bilingual-text/bilingual-text.utils';
import { sentFieldError } from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Form with an optional title of ten characters and a required sentence.
 */
@Component({
  imports: [BilingualFieldComponent],
  template: `
    <content-bilingual-field
      label="Titre"
      controlId="title"
      [texts]="page.title"
      [limit]="10"
      [placeholders]="{ fr: 'Projets', en: 'Projects' }"
    />
    <content-bilingual-field
      multiline
      required
      label="Phrase"
      controlId="lead"
      hint="Sous le titre."
      [texts]="page.lead"
      [limit]="200"
      [placeholders]="{ fr: 'Une phrase du site.', en: 'A sentence of the site.' }"
    />
  `,
})
class HostComponent {
  // #region Properties
  /**
   * Property refused
   * @readonly
   *
   * @description
   * Whether the service refused the title.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly refused: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Value of the form.
   *
   * @type {WritableSignal<{ title: BilingualText; lead: BilingualText }>}
   */
  public readonly model: WritableSignal<{ title: BilingualText; lead: BilingualText }> = signal<{
    title: BilingualText;
    lead: BilingualText;
  }>({ title: { fr: '', en: '' }, lead: { fr: 'Bonjour', en: 'Hello' } });

  /**
   * Property page
   * @readonly
   *
   * @description
   * The form.
   *
   * @type {FieldTree<{ title: BilingualText; lead: BilingualText }>}
   */
  public readonly page: FieldTree<{ title: BilingualText; lead: BilingualText }> = form(
    this.model,
    (path): void => {
      bilingualText(path.title, {
        limit: 10,
        required: false,
        serverError: (keys, value) =>
          this.refused()
            ? sentFieldError(keys, value, { title: { fr: 'Refusé', en: 'Refused' } }, [
                { field: 'title.en', message: 'Texte refusé.' },
              ])
            : null,
      });
      bilingualText(path.lead, { limit: 200, required: true, serverError: () => null });
    },
  );
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Renders the form.
 *
 * @returns {Promise<{ fixture: ComponentFixture<HostComponent>; field: (id: string) => HTMLInputElement }>} Form and access to its fields.
 */
async function setup(): Promise<{
  fixture: ComponentFixture<HostComponent>;
  field: (id: string) => HTMLInputElement;
}> {
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  await fixture.whenStable();
  const host: HTMLElement = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    field: (id: string): HTMLInputElement => {
      const element: HTMLInputElement | null = host.querySelector<HTMLInputElement>(`#${id}`);
      if (!element) throw new Error(`Field #${id} is missing`);
      return element;
    },
  };
}

/**
 * Function type
 *
 * @description
 * Writes in a field and leaves it.
 *
 * @param {HTMLInputElement} element - Field.
 * @param {string} value - Text.
 *
 * @returns {void}
 */
function type(element: HTMLInputElement, value: string): void {
  element.value = value;
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('blur'));
}

describe('BilingualFieldComponent', (): void => {
  it('names each language, says it in its markup and shows the text of the site meanwhile', async (): Promise<void> => {
    const { fixture, field } = await setup();
    expect(field('title-fr').getAttribute('aria-label')).toBe('Titre en français');
    expect(field('title-en').getAttribute('aria-label')).toBe('Titre en anglais');
    expect([field('title-fr').lang, field('title-en').lang]).toEqual(['fr', 'en']);
    expect([field('title-fr').placeholder, field('title-en').placeholder]).toEqual([
      'Projets',
      'Projects',
    ]);
    expect(field('lead-fr').tagName).toBe('TEXTAREA');
    expect(field('lead-fr').getAttribute('aria-required')).toBe('true');
    const groups: HTMLElement[] = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="group"]'),
    ];
    expect(groups.map((group) => group.getAttribute('aria-describedby'))).toEqual([
      null,
      'lead-hint',
    ]);
  });

  it('asks for the other language of an optional text, or for neither', async (): Promise<void> => {
    const { fixture, field } = await setup();
    type(field('title-fr'), 'Travaux');
    type(field('title-en'), '');
    await fixture.whenStable();
    expect(field('title-en').getAttribute('aria-invalid')).toBe('true');
    expect(field('title-en').getAttribute('aria-describedby')).toBe('title-en-error');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Ajoutez la version anglaise, ou videz le français.',
    );
    type(field('title-fr'), ' ');
    await fixture.whenStable();
    expect(fixture.componentInstance.page.title().valid()).toBe(true);
  });

  it('makes room for the whole grey text of an empty long field, and for nothing once it is filled', async (): Promise<void> => {
    const { fixture, field } = await setup();
    const host: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('#title-fr-room')).toBeNull();
    expect(host.querySelector('#lead-fr-room')).toBeNull();
    type(field('lead-fr'), '');
    await fixture.whenStable();
    const room: HTMLElement | null = host.querySelector<HTMLElement>('#lead-fr-room');
    expect(room?.textContent).toBe(field('lead-fr').getAttribute('placeholder'));
    expect(room?.getAttribute('aria-hidden')).toBe('true');
    type(field('lead-fr'), 'Bonsoir');
    await fixture.whenStable();
    expect(host.querySelector('#lead-fr-room')).toBeNull();
  });

  it('counts a one-line text near its limit only, and a long one always', async (): Promise<void> => {
    const { fixture, field } = await setup();
    const host: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('#title-fr-count')).toBeNull();
    expect(host.querySelector('#lead-fr-count')?.textContent).toContain('7 / 200');
    type(field('title-fr'), 'Travaux passés');
    await fixture.whenStable();
    expect(host.querySelector('#title-fr-count')?.textContent).toContain('14 / 10');
    expect(host.querySelector('#title-fr-error')?.textContent).toContain('10 caractères maximum.');
  });

  it('shows the refusal of the service once the form shows every error, until the text changes', async (): Promise<void> => {
    const { fixture, field } = await setup();
    const host: HTMLElement = fixture.nativeElement as HTMLElement;
    fixture.componentInstance.model.update((values) => ({
      ...values,
      title: { fr: 'Refusé', en: 'Refused' },
    }));
    fixture.componentInstance.refused.set(true);
    await fixture.whenStable();
    expect(host.querySelector('#title-en-error')).toBeNull();
    fixture.componentInstance.page().markAsTouched();
    await fixture.whenStable();
    expect(host.querySelector('#title-en-error')?.textContent).toContain('Texte refusé.');
    type(field('title-en'), 'Allowed');
    await fixture.whenStable();
    expect(host.querySelector('#title-en-error')).toBeNull();
  });
});
