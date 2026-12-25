import { Component, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FoldRowComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/fold-row/fold-row.component';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * List holding one row and what it folds.
 */
@Component({
  imports: [FoldRowComponent],
  template: `<content-fold-row
    rowId="row"
    name="Projets"
    summary="Menu : Travaux"
    [failed]="failed()"
    [(open)]="open"
    ><input id="field"
  /></content-fold-row>`,
})
class HostComponent {
  // #region Properties
  /**
   * Property open
   * @readonly
   *
   * @description
   * Whether the row is open.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly open: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Whether a field of the row shows an error.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly failed: WritableSignal<boolean> = signal<boolean>(false);
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Renders the list.
 *
 * @returns {Promise<{ fixture: ComponentFixture<HostComponent>; toggle: HTMLButtonElement; text: () => string | undefined }>} Handles.
 */
async function setup(): Promise<{
  fixture: ComponentFixture<HostComponent>;
  toggle: HTMLButtonElement;
  text: () => string | undefined;
}> {
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  const toggle: HTMLButtonElement | null = root.querySelector<HTMLButtonElement>('#row-toggle');
  if (!toggle) throw new Error('toggle missing');
  return {
    fixture,
    toggle,
    text: (): string | undefined => toggle.textContent?.replace(/\s+/g, ' ').trim(),
  };
}

describe('FoldRowComponent', (): void => {
  it('is one button that reads the name and the summary, and unfolds the group of that name', async (): Promise<void> => {
    const { fixture, toggle, text } = await setup();
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(text()).toBe('Projets Menu : Travaux');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    const group: Element | null = root.querySelector('[role="group"]');
    expect(toggle.getAttribute('aria-controls')).toBe(group?.id);
    expect(root.querySelector(`#${group?.getAttribute('aria-labelledby')}`)?.textContent).toBe(
      'Projets',
    );
    expect(root.querySelector('#field')?.closest('[role="group"]')).toBe(group);
    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(fixture.componentInstance.open()).toBe(true);
  });

  it('says that something is left to correct as long as its errors are folded away', async (): Promise<void> => {
    const { fixture, text } = await setup();
    fixture.componentInstance.failed.set(true);
    await fixture.whenStable();
    expect(text()).toBe('Projets À corriger');
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
    expect(text()).toBe('Projets Menu : Travaux');
  });
});
