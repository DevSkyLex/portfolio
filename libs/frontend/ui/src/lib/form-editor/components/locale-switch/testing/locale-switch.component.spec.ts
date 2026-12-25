import { Component, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { ContentLocale } from '@internal/ui/lib/form-editor/models/content-locale/content-locale.type';
import type { LocaleFieldState } from '@internal/ui/lib/form-editor/models/locale-field-state/locale-field-state.type';
import { LocaleSwitchComponent } from '@internal/ui/lib/form-editor/components/locale-switch/locale-switch.component';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Binds the shown language and the states of a toggle.
 */
@Component({
  imports: [LocaleSwitchComponent],
  template: `<ui-locale-switch label="Intitulé" [states]="states()" [(value)]="shown" />`,
})
class HostComponent {
  // #region Properties
  /**
   * Property shown
   * @readonly
   *
   * @description
   * Shown language.
   *
   * @type {WritableSignal<ContentLocale>}
   */
  public readonly shown: WritableSignal<ContentLocale> = signal<ContentLocale>('fr');

  /**
   * Property states
   * @readonly
   *
   * @description
   * Language states.
   *
   * @type {WritableSignal<Readonly<Record<ContentLocale, LocaleFieldState>>>}
   */
  public readonly states: WritableSignal<Readonly<Record<ContentLocale, LocaleFieldState>>> =
    signal<Readonly<Record<ContentLocale, LocaleFieldState>>>({ fr: 'filled', en: 'empty' });
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Mounts the host and returns its two language buttons.
 *
 * @returns {Promise<{ fixture: ComponentFixture<HostComponent>; fr: HTMLButtonElement; en: HTMLButtonElement }>} Handles.
 */
async function setup(): Promise<{
  fixture: ComponentFixture<HostComponent>;
  fr: HTMLButtonElement;
  en: HTMLButtonElement;
}> {
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  await fixture.whenStable();
  const [fr, en] = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
  if (!fr || !en) throw new Error('language buttons missing');
  return { fixture, fr, en };
}

/**
 * Function name
 *
 * @description
 * Accessible name of a button: its text without the parts hidden from screen readers, spaces
 * collapsed.
 *
 * @param {HTMLElement} button - Button.
 *
 * @returns {string} Text.
 */
const name = (button: HTMLElement): string =>
  [...button.children]
    .filter((part: Element): boolean => part.getAttribute('aria-hidden') !== 'true')
    .map((part: Element): string => part.textContent ?? '')
    .join('')
    .trim();

/**
 * Function text
 *
 * @description
 * Visible text of a button.
 *
 * @param {HTMLElement} button - Button.
 *
 * @returns {string | undefined} Text.
 */
const text = (button: HTMLElement): string | undefined =>
  button.querySelector('[aria-hidden="true"]')?.textContent?.trim();

describe('LocaleSwitchComponent', (): void => {
  it('shows FR and EN, the shown one pressed, named in full and dotted by its state', async (): Promise<void> => {
    const { fixture, fr, en } = await setup();
    const group: HTMLElement | null = fixture.nativeElement.querySelector('[role="group"]');
    expect(group?.getAttribute('aria-label')).toBe('Langue du champ Intitulé');
    expect([text(fr), text(en)]).toEqual(['FR', 'EN']);
    expect(fr.getAttribute('aria-pressed')).toBe('true');
    expect(en.getAttribute('aria-pressed')).toBe('false');
    expect(name(fr)).toBe('Français');
    expect(name(en)).toBe('English, à compléter');
    expect(en.querySelector('[lang="en"]')?.textContent).toBe('English');
    expect(en.querySelector('.size-1\\.5')?.className).toContain('bg-warning-ink');
    expect(fr.querySelector('.size-1\\.5')).toBeNull();

    fixture.componentInstance.states.set({ fr: 'error', en: 'filled' });
    await fixture.whenStable();
    expect(name(fr)).toBe('Français, à corriger');
    expect(fr.querySelector('.size-1\\.5')?.className).toContain('bg-danger-ink');
    expect(en.querySelector('.size-1\\.5')).toBeNull();
  });

  it('switches the language, sliding the thumb, and always keeps one shown', async (): Promise<void> => {
    const { fixture, en } = await setup();
    const thumb: HTMLElement | null = fixture.nativeElement.querySelector(
      '[role="group"] > span[aria-hidden="true"]',
    );
    expect(thumb?.style.transform).toBe('translateX(0%)');
    expect(thumb?.className).toContain('transition-transform');
    expect(thumb?.className).toContain('motion-reduce:transition-none');
    en.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.shown()).toBe('en');
    expect(en.getAttribute('aria-pressed')).toBe('true');
    expect(thumb?.style.transform).toBe('translateX(100%)');
    en.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.shown()).toBe('en');
  });

  it('names the language and its state in the tooltip', async (): Promise<void> => {
    const { fixture, en } = await setup();
    en.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    await fixture.whenStable();
    expect(document.querySelector('[role="tooltip"]')?.textContent?.trim()).toBe(
      'English\u00a0: à compléter',
    );
    fixture.destroy();
  });

  it('is a 28 px pill without a border, with a 40 px target on a touch screen', async (): Promise<void> => {
    const { fixture, fr } = await setup();
    const group: HTMLElement = fixture.nativeElement.querySelector('[role="group"]');
    expect(group.classList).toContain('h-7');
    expect(group.classList).toContain('rounded-full');
    expect(group.className).not.toMatch(/\bborder/);
    expect(fr.classList).toContain('h-6');
    expect(fr.classList).not.toContain('h-9');
    expect(fr.classList).toContain('text-[13px]/5');
    expect(fr.classList).toContain('pointer-coarse:after:-top-3');
    expect(fr.classList).toContain('pointer-coarse:after:-bottom-1.5');
  });
});
