import { Component, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { SAVE_BAR_NOTICE_MS } from '@internal/ui/lib/form-editor/constants/save-bar-notice.constants';
import { SaveBarComponent } from '@internal/ui/lib/form-editor/components/save-bar/save-bar.component';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Form whose field a running write disables, as the editors do, with its save bar.
 */
@Component({
  imports: [SaveBarComponent],
  template: `<form tabindex="-1" (submit)="submit($event)">
    <fieldset [disabled]="pending()"><input id="field" /></fieldset>
    <ui-save-bar
      newLabel="Pas encore enregistrée"
      [dirty]="dirty()"
      [creating]="creating()"
      [pending]="pending()"
      [canSave]="canSave()"
      (discarded)="dirty.set(false)"
    />
  </form>`,
})
class HostComponent {
  // #region Properties
  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Unsaved changes.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly dirty: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property creating
   * @readonly
   *
   * @description
   * New entry.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly creating: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Running write.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly pending: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property canSave
   * @readonly
   *
   * @description
   * Rule of the form.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly canSave: WritableSignal<boolean> = signal<boolean>(true);

  /**
   * Property submissions
   *
   * @description
   * Submissions of the form.
   *
   * @type {number}
   */
  public submissions: number = 0;
  // #endregion

  // #region Methods
  /**
   * Method submit
   * @method submit
   *
   * @description
   * Counts a submission and starts the write.
   *
   * @param {Event} event - Submit event.
   *
   * @returns {void}
   */
  protected submit(event: Event): void {
    event.preventDefault();
    this.submissions++;
    this.pending.set(true);
  }
  // #endregion
}

/**
 * Interface Mounted
 *
 * @description
 * Handles of a mounted save bar.
 */
interface Mounted {
  readonly fixture: ComponentFixture<HostComponent>;
  readonly host: HostComponent;
  readonly form: HTMLFormElement;
  readonly status: HTMLElement;
  readonly button: (label: string) => HTMLButtonElement | undefined;
}

/**
 * Function mount
 *
 * @description
 * Mounts the form in the document, so that it can hold the focus.
 *
 * @returns {Promise<Mounted>} Handles.
 */
async function mount(): Promise<Mounted> {
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  document.body.append(fixture.nativeElement);
  await fixture.whenStable();
  const form: HTMLFormElement | null = fixture.nativeElement.querySelector('form');
  const status: HTMLElement | null = fixture.nativeElement.querySelector(
    '[data-slot="save-status"]',
  );
  if (!form || !status) throw new Error('save bar missing');
  return {
    fixture,
    host: fixture.componentInstance,
    form,
    status,
    button: (label: string): HTMLButtonElement | undefined =>
      [...form.querySelectorAll('button')].find(
        (one: HTMLButtonElement): boolean => one.textContent?.trim().startsWith(label) ?? false,
      ),
  };
}

/**
 * Function text
 *
 * @description
 * Trimmed text of an element.
 *
 * @param {Element} element - Element.
 *
 * @returns {string} Text.
 */
const text = (element: Element): string => element.textContent?.trim() ?? '';

/**
 * Function dropFocus
 *
 * @description
 * Sends the focus to the body, as browsers do once the focused control is disabled and jsdom does not.
 *
 * @returns {void}
 */
const dropFocus = (): void => {
  const passing: HTMLButtonElement = document.createElement('button');
  document.body.append(passing);
  passing.focus();
  passing.remove();
};

/**
 * Function dropFocusOnceDisabled
 *
 * @description
 * Makes a disabled fieldset drop the focus of its field at once, as Chromium does: the field, already
 * disabled, emits `focusout` and the body is active. jsdom keeps the focus and refuses to blur the
 * field, so the event is sent by hand and the ones of the replacement are kept quiet.
 *
 * @returns {void}
 */
const dropFocusOnceDisabled = (): void => {
  const native: PropertyDescriptor | undefined = Object.getOwnPropertyDescriptor(
    HTMLFieldSetElement.prototype,
    'disabled',
  );
  vi.spyOn(HTMLFieldSetElement.prototype, 'disabled', 'set').mockImplementation(function (
    this: HTMLFieldSetElement,
    disabled: boolean,
  ): void {
    native?.set?.call(this, disabled);
    const active: Element | null = document.activeElement;
    if (!disabled || !this.contains(active)) return;
    active?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
    const quiet = (event: Event): void => event.stopImmediatePropagation();
    window.addEventListener('focusin', quiet, { capture: true });
    dropFocus();
    window.removeEventListener('focusin', quiet, { capture: true });
  });
};

describe('SaveBarComponent', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('leaves a clean form alone, keeping its status region mounted', async (): Promise<void> => {
    const { fixture, host, form, status } = await mount();
    expect(status.getAttribute('role')).toBe('status');
    expect(text(status)).toBe('');
    expect(form.querySelector('button')).toBeNull();

    host.dirty.set(true);
    await fixture.whenStable();
    expect(form.querySelector('[data-slot="save-status"]')).toBe(status);
    expect(text(status)).toBe('Modifications non enregistrées');
  });

  it('offers to discard or save changes, naming the shortcut', async (): Promise<void> => {
    const { fixture, host, form, button } = await mount();
    host.dirty.set(true);
    await fixture.whenStable();
    const save: HTMLButtonElement | undefined = button('Enregistrer');
    expect(save?.type).toBe('submit');
    expect(save?.getAttribute('aria-keyshortcuts')).toBe('Control+S');
    expect(form.querySelector('kbd')?.textContent?.trim()).toBe('Ctrl S');
    expect(button('Abandonner')?.getAttribute('aria-label')).toBe('Abandonner les modifications');
    save?.click();
    expect(host.submissions).toBe(1);
  });

  it('follows the rule of the form on its submit button', async (): Promise<void> => {
    const { fixture, host, button } = await mount();
    host.dirty.set(true);
    host.canSave.set(false);
    await fixture.whenStable();
    expect(button('Enregistrer')?.disabled).toBe(true);
    expect(button('Abandonner')?.disabled).toBe(false);
  });

  it('stays for a new entry, with nothing to discard yet', async (): Promise<void> => {
    const { fixture, host, status, button } = await mount();
    host.creating.set(true);
    await fixture.whenStable();
    expect(text(status)).toBe('Pas encore enregistrée');
    expect(button('Enregistrer')?.disabled).toBe(false);
    expect(button('Abandonner')).toBeUndefined();
  });

  it('says a save is running, then done, then leaves', async (): Promise<void> => {
    const { fixture, host, form, status, button } = await mount();
    vi.useFakeTimers();
    host.dirty.set(true);
    TestBed.tick();
    host.pending.set(true);
    TestBed.tick();
    expect(text(status)).toBe('Enregistrement…');
    expect(status?.querySelector('ui-spinner')).not.toBeNull();
    // A phone has no room for these words beside both buttons: they are only announced there.
    expect(status?.lastElementChild?.classList).toContain('@max-[30rem]:sr-only');
    expect(button('Enregistrer')?.disabled).toBe(true);
    expect(button('Abandonner')?.disabled).toBe(true);

    host.pending.set(false);
    host.dirty.set(false);
    TestBed.tick();
    expect(text(status)).toBe('Enregistré');
    expect(status?.lastElementChild?.classList).not.toContain('@max-[30rem]:sr-only');
    expect(form.querySelector('button')).toBeNull();
    vi.advanceTimersByTime(SAVE_BAR_NOTICE_MS - 1);
    TestBed.tick();
    expect(text(status)).toBe('Enregistré');
    vi.advanceTimersByTime(1);
    TestBed.tick();
    expect(text(status)).toBe('');
    fixture.destroy();
  });

  it('follows the save of a form that hides its changes while it runs', async (): Promise<void> => {
    const { fixture, host, status, button } = await mount();
    host.dirty.set(true);
    await fixture.whenStable();
    // Disabled fields do not count as changed: both signals turn in the same tick.
    host.pending.set(true);
    host.dirty.set(false);
    await fixture.whenStable();
    expect(text(status)).toBe('Enregistrement…');
    expect(button('Enregistrer')?.disabled).toBe(true);
    expect(button('Abandonner')?.disabled).toBe(true);

    host.pending.set(false);
    await fixture.whenStable();
    expect(text(status)).toBe('Enregistré');

    // The next write starts from a clean form again.
    host.pending.set(true);
    await fixture.whenStable();
    expect(text(status)).toBe('');
  });

  it('keeps the changes of a refused save that hid them', async (): Promise<void> => {
    const { fixture, host, status } = await mount();
    host.dirty.set(true);
    await fixture.whenStable();
    host.pending.set(true);
    host.dirty.set(false);
    await fixture.whenStable();
    host.pending.set(false);
    host.dirty.set(true);
    await fixture.whenStable();
    expect(text(status)).toBe('Modifications non enregistrées');
  });

  it('never says a refused save is done, not even once its changes are discarded', async (): Promise<void> => {
    const { fixture, host, status, button } = await mount();
    host.dirty.set(true);
    host.pending.set(true);
    await fixture.whenStable();
    host.pending.set(false);
    await fixture.whenStable();
    expect(text(status)).toBe('Modifications non enregistrées');
    button('Abandonner')?.click();
    await fixture.whenStable();
    expect(text(status)).toBe('');
  });

  it('ignores a write that started from a clean form', async (): Promise<void> => {
    const { fixture, host, form, status } = await mount();
    host.pending.set(true);
    await fixture.whenStable();
    expect(text(status)).toBe('');
    expect(form.querySelector('button')).toBeNull();
    host.pending.set(false);
    await fixture.whenStable();
    expect(text(status)).toBe('');
  });

  it('gives the form the focus of a button it removes', async (): Promise<void> => {
    const { fixture, host, form, button } = await mount();
    host.dirty.set(true);
    await fixture.whenStable();
    button('Abandonner')?.focus();
    button('Abandonner')?.click();
    await fixture.whenStable();
    expect(document.activeElement).toBe(form);

    host.dirty.set(true);
    await fixture.whenStable();
    button('Enregistrer')?.focus();
    button('Enregistrer')?.click();
    await fixture.whenStable();
    dropFocus();
    host.pending.set(false);
    host.dirty.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(form);
  });

  it('gives a field its focus back after a save by the keyboard', async (): Promise<void> => {
    const { fixture, host, form } = await mount();
    const field: HTMLInputElement | null = form.querySelector('#field');
    field?.focus();
    host.dirty.set(true);
    host.pending.set(true);
    await fixture.whenStable();
    dropFocus();
    expect(document.activeElement).toBe(document.body);
    host.pending.set(false);
    host.dirty.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(field);
  });

  it('gives the focus back to a field that the write itself disabled', async (): Promise<void> => {
    dropFocusOnceDisabled();
    const { fixture, host, form } = await mount();
    const field: HTMLInputElement | null = form.querySelector('#field');
    field?.focus();
    host.dirty.set(true);
    await fixture.whenStable();
    host.pending.set(true);
    await fixture.whenStable();
    expect(document.activeElement).toBe(document.body);
    host.pending.set(false);
    host.dirty.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(field);
  });

  it('does not bring back a field the user had left before the save', async (): Promise<void> => {
    dropFocusOnceDisabled();
    const { fixture, host, form } = await mount();
    const field: HTMLInputElement | null = form.querySelector('#field');
    field?.focus();
    field?.blur();
    host.dirty.set(true);
    host.pending.set(true);
    await fixture.whenStable();
    host.pending.set(false);
    host.dirty.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(document.body);
  });

  it('leaves the focus where the user moved it during the save', async (): Promise<void> => {
    const { fixture, host, form } = await mount();
    const elsewhere: HTMLButtonElement = document.createElement('button');
    document.body.append(elsewhere);
    form.querySelector<HTMLInputElement>('#field')?.focus();
    host.dirty.set(true);
    host.pending.set(true);
    await fixture.whenStable();
    elsewhere.focus();
    host.pending.set(false);
    host.dirty.set(false);
    await fixture.whenStable();
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });
});
