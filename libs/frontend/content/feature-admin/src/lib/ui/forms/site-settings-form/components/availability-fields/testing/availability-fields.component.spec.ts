import { Component, LOCALE_ID, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { form, type FieldTree } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';
import type { BilingualText } from '@vfortin/content-web-data-access/admin';
import { DatePickerComponent } from '@vfortin/ui';
import { AvailabilityFieldsComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/availability-fields/availability-fields.component';

/** Values of the fields. */
interface Availability {
  text: BilingualText;
  until: string;
}

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Form of the availability.
 */
@Component({
  imports: [AvailabilityFieldsComponent],
  template: `<content-availability-fields [texts]="page.text" [until]="page.until" />`,
})
class HostComponent {
  // #region Properties
  /** Values of the form. */
  public readonly model: WritableSignal<Availability> = signal<Availability>({
    text: { fr: '', en: '' },
    until: '',
  });

  /** The form. */
  public readonly page: FieldTree<Availability, string | number, 'writable'> = form(this.model);
  // #endregion
}

/**
 * Interface Opened
 *
 * @description
 * Harness of the rendered fields.
 */
interface Opened {
  readonly host: HostComponent;
  readonly root: HTMLElement;
  readonly picker: DatePickerComponent;
  readonly state: () => string | undefined;
  readonly lines: () => (string | null)[][];
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Renders the fields in the French administration.
 *
 * @param {Availability} values - Values.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(values: Availability): Promise<Opened> {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  fixture.componentInstance.model.set(values);
  const settle = async (): Promise<void> => {
    await fixture.whenStable();
  };
  await settle();
  return {
    host: fixture.componentInstance,
    root,
    picker: fixture.debugElement.query(By.directive(DatePickerComponent))
      .componentInstance as DatePickerComponent,
    state: (): string | undefined =>
      root.querySelector('#edit-site-until-state')?.textContent?.trim(),
    lines: (): (string | null)[][] =>
      [...root.querySelectorAll('[data-slot="availability-preview"] [lang]')].map(
        (line: Element): (string | null)[] => [line.getAttribute('lang'), line.textContent],
      ),
    settle,
  };
}

/** A line written in both languages. */
const LINE: BilingualText = { fr: 'Disponible en mars', en: 'Available in March' };

describe('AvailabilityFieldsComponent', (): void => {
  afterEach((): void => document.body.replaceChildren());

  it('previews the line of each language as it is written, and nothing without text', async (): Promise<void> => {
    const { host, lines, settle } = await open({ text: { fr: '', en: '' }, until: '' });
    expect(lines()).toEqual([]);
    host.page.text.fr().value.set(' Disponible ');
    await settle();
    expect(lines()).toEqual([['fr', 'Disponible']]);
    host.page.text.en().value.set('Available');
    await settle();
    expect(lines()).toEqual([
      ['fr', 'Disponible'],
      ['en', 'Available'],
    ]);
  });

  it('stores the day that the owner picks, whatever the time zone', async (): Promise<void> => {
    const { host, picker, settle } = await open({ text: LINE, until: '2999-03-31' });
    expect([
      picker.value()?.getFullYear(),
      picker.value()?.getMonth(),
      picker.value()?.getDate(),
    ]).toEqual([2999, 2, 31]);
    picker.value.set(new Date(2999, 9, 25));
    await settle();
    expect(host.model().until).toBe('2999-10-25');
    expect(host.page.until().dirty()).toBe(true);
  });

  it('says that a past date hides the line, and stops previewing it', async (): Promise<void> => {
    const { state, lines } = await open({ text: LINE, until: '2020-01-31' });
    expect(state()).toBe('Cette date est passée\u00a0: le site n’affiche plus la ligne.');
    expect(lines()).toEqual([]);
  });

  it('says that a date alone is not saved, then removes it and gives its button back to the picker', async (): Promise<void> => {
    const { host, root, state, settle } = await open({
      text: { fr: '', en: '' },
      until: '2999-03-31',
    });
    expect(state()).toBe('Ajoutez un texte\u00a0: une date seule n’est pas enregistrée.');
    const trigger: HTMLElement | null = root.querySelector<HTMLElement>('#edit-site-until');
    expect(trigger?.getAttribute('aria-describedby')?.split(' ')).toContain(
      'edit-site-until-state',
    );
    const clear: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(
      (button: HTMLButtonElement): boolean => button.textContent?.trim() === 'Retirer la date',
    );
    clear?.focus();
    clear?.click();
    await settle();
    expect(host.model().until).toBe('');
    expect(state()).toBe('');
    expect(document.activeElement).toBe(trigger);
    expect(root.textContent).not.toContain('Retirer la date');
  });
});
