import { Component, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FormField, disabled, form, type FieldTree } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';
import { ComboboxComponent, type ComboboxEntry } from '@vfortin/ui';
import { TechPickerComponent } from '@internal/content-web-feature-admin/lib/ui/components/tech-picker/tech-picker.component';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Form holding one list of technologies, three at most.
 */
@Component({
  imports: [FormField, TechPickerComponent],
  template: `<label for="techs">Technologies</label
    ><content-tech-picker controlId="techs" [limit]="3" [lead]="1" [formField]="page.techs" />`,
})
class HostComponent {
  // #region Properties
  /**
   * Property locked
   * @readonly
   *
   * @description
   * Whether the form disables the list.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly locked: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Value of the form.
   *
   * @type {WritableSignal<{ techs: readonly string[] }>}
   */
  public readonly model: WritableSignal<{ techs: readonly string[] }> = signal<{
    techs: readonly string[];
  }>({ techs: ['angular', 'left-the-catalogue'] });

  /**
   * Property page
   * @readonly
   *
   * @description
   * The form.
   *
   * @type {FieldTree<{ techs: readonly string[] }>}
   */
  public readonly page: FieldTree<{ techs: readonly string[] }> = form(this.model, (path): void => {
    disabled(path.techs, (): boolean => this.locked());
  });
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Renders the form.
 *
 * @returns {Promise<{ fixture: ComponentFixture<HostComponent>; host: HTMLElement; search: ComboboxComponent<string> }>} Form, element and search.
 */
async function setup(): Promise<{
  fixture: ComponentFixture<HostComponent>;
  host: HTMLElement;
  search: ComboboxComponent<string>;
}> {
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  document.body.append(fixture.nativeElement as HTMLElement);
  await fixture.whenStable();
  return {
    fixture,
    host: fixture.nativeElement as HTMLElement,
    search: fixture.debugElement.query(By.directive(ComboboxComponent))
      .componentInstance as ComboboxComponent<string>,
  };
}

/**
 * Function buttons
 *
 * @description
 * Buttons of the pills.
 *
 * @param {HTMLElement} host - Element of the form.
 * @param {'move' | 'remove'} kind - Button of each pill.
 *
 * @returns {HTMLButtonElement[]} The buttons, in the order of the list.
 */
function buttons(host: HTMLElement, kind: 'move' | 'remove'): HTMLButtonElement[] {
  return [...host.querySelectorAll<HTMLButtonElement>(`[data-slot="tech-picker-${kind}"]`)];
}

describe('TechPickerComponent', (): void => {
  afterEach((): void => document.body.replaceChildren());

  it('lists the chosen technologies by name, and offers the others of the catalogue', async (): Promise<void> => {
    const { host, search } = await setup();
    expect(buttons(host, 'move').map((button) => button.textContent?.trim())).toEqual([
      'Angular',
      'left-the-catalogue',
    ]);
    expect(buttons(host, 'move')[0]?.getAttribute('aria-label')).toBe('Déplacer Angular');
    expect(host.querySelector<HTMLInputElement>('input')?.id).toBe('techs');
    const offered: string[] = (search.entries() ?? []).map(
      (entry: ComboboxEntry<string>): string => entry.value,
    );
    expect(offered).toContain('react');
    expect(offered).not.toContain('angular');
    // The first technology alone is named by the page: the next ones are muted.
    const items: string[] = [
      ...host.querySelectorAll<HTMLElement>('[data-slot="tech-picker-item"]'),
    ].map((item: HTMLElement): string => item.className);
    expect(items[0]).toContain('bg-surface-selected');
    expect(items[1]).toContain('text-fg-muted');
  });

  it('adds a technology once, up to the limit, where the last one takes the focus of the search', async (): Promise<void> => {
    const { fixture, host, search } = await setup();
    host.querySelector<HTMLInputElement>('input')?.focus();
    search.value.set('react');
    search.value.set('react');
    search.value.set('svelte');
    await fixture.whenStable();
    expect(fixture.componentInstance.model().techs).toEqual([
      'angular',
      'left-the-catalogue',
      'react',
    ]);
    expect(fixture.componentInstance.page.techs().dirty()).toBe(true);
    expect(host.querySelector<HTMLInputElement>('input')?.disabled).toBe(true);
    expect(document.activeElement).toBe(buttons(host, 'remove')[2]);
    expect(host.textContent).toContain('3 / 3');
  });

  it('moves a technology with the side arrows and keeps the focus on it', async (): Promise<void> => {
    const { fixture, host } = await setup();
    buttons(host, 'move')[1]?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
    );
    await fixture.whenStable();
    expect(fixture.componentInstance.model().techs).toEqual(['left-the-catalogue', 'angular']);
    expect(document.activeElement).toBe(buttons(host, 'move')[0]);
  });

  it('takes a technology away, then focuses its neighbour or the search', async (): Promise<void> => {
    const { fixture, host } = await setup();
    buttons(host, 'remove')[0]?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.model().techs).toEqual(['left-the-catalogue']);
    expect(document.activeElement).toBe(buttons(host, 'remove')[0]);
    buttons(host, 'remove')[0]?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.model().techs).toEqual([]);
    expect(document.activeElement?.id).toBe('techs');
  });

  it('changes nothing while the form is disabled', async (): Promise<void> => {
    const { fixture, host, search } = await setup();
    fixture.componentInstance.locked.set(true);
    await fixture.whenStable();
    search.value.set('react');
    expect(buttons(host, 'remove').every((button) => button.disabled)).toBe(true);
    expect(fixture.componentInstance.model().techs).toHaveLength(2);
  });
});
