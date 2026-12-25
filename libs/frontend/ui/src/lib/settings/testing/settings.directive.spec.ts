import { Component, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { SETTINGS_IMPORTS } from '@internal/ui/lib/settings/constants/settings.imports';
import type {
  SettingsSectionLayout,
  SettingsSize,
} from '@internal/ui/lib/settings/constants/settings.variants';

/**
 * Component HostComponent
 * @class HostComponent
 *
 * @description
 * A settings page of two sections on native elements, the density of the stack and the layout of the
 * first section changed by the specs.
 */
@Component({
  imports: [SETTINGS_IMPORTS],
  template: `<div uiSettings [size]="size()" class="mt-2">
    <section uiSettingsSection [layout]="layout()" aria-labelledby="identity-title">
      <header uiSettingsHeader>
        <h2 uiSettingsTitle id="identity-title">Identité</h2>
        <p uiSettingsDescription>Nom affiché sur le site.</p>
      </header>
      <div uiSettingsFields class="gap-3"><input aria-label="Nom" /></div>
    </section>
    <section uiSettingsSection aria-labelledby="links-title">
      <h2 uiSettingsTitle id="links-title">Liens</h2>
    </section>
  </div>`,
})
class HostComponent {
  // #region Properties
  /**
   * Property size
   * @readonly
   *
   * @description
   * Density of the stack.
   *
   * @type {WritableSignal<SettingsSize>}
   */
  public readonly size: WritableSignal<SettingsSize> = signal<SettingsSize>('md');

  /**
   * Property layout
   * @readonly
   *
   * @description
   * Layout of the first section.
   *
   * @type {WritableSignal<SettingsSectionLayout>}
   */
  public readonly layout: WritableSignal<SettingsSectionLayout> =
    signal<SettingsSectionLayout>('columns');
  // #endregion
}

/**
 * Function render
 *
 * @description
 * Renders the host and finds a part by its slot.
 *
 * @returns Fixture and the first element of a slot.
 */
async function render(): Promise<{
  fixture: ComponentFixture<HostComponent>;
  part: (slot: string) => HTMLElement;
}> {
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  return {
    fixture,
    part: (slot: string): HTMLElement =>
      root.querySelector<HTMLElement>(`[data-slot="${slot}"]`) as HTMLElement,
  };
}

describe('SettingsDirective', (): void => {
  it('stacks its sections apart by a hairline, on the ground of the page', async (): Promise<void> => {
    const { part } = await render();
    const stack: HTMLElement = part('settings');
    for (const name of ['flex-col', 'divide-y', 'divide-border', 'group/settings', 'mt-2']) {
      expect(stack.classList).toContain(name);
    }
    // No box, no ground, no grain.
    expect(stack.className).not.toMatch(/(^|\s)(border|rounded\S*|bg-\S+|grain|shadow\S*)(\s|$)/);
    expect(stack.querySelectorAll(':scope > [data-slot="settings-section"]')).toHaveLength(2);
  });

  it('gives the sections and the titles the density of the stack', async (): Promise<void> => {
    const { fixture, part } = await render();
    expect(part('settings').getAttribute('data-size')).toBe('md');
    expect(part('settings').classList).toContain('[--settings-space:2rem]');
    expect(part('settings-section').classList).toContain('py-(--settings-space)');
    expect(part('settings-title').classList).toContain('text-[0.9375rem]/6');

    fixture.componentInstance.size.set('sm');
    await fixture.whenStable();
    expect(part('settings').getAttribute('data-size')).toBe('sm');
    expect(part('settings').classList).toContain('[--settings-space:1.25rem]');
    expect(part('settings').classList).not.toContain('[--settings-space:2rem]');
    expect(part('settings-title').classList).toContain('group-data-[size=sm]/settings:text-sm/6');
    expect(part('settings-description').classList).toContain(
      'group-data-[size=sm]/settings:text-[0.8125rem]/5',
    );
  });
});

describe('SettingsSectionDirective', (): void => {
  it('sets the title beside the fields in a wide stack, or keeps it above them', async (): Promise<void> => {
    const { fixture, part } = await render();
    const columns: string = '@4xl/settings:grid-cols-[18rem_minmax(0,1fr)]';
    expect(part('settings-section').classList).toContain('grid-cols-1');
    expect(part('settings-section').classList).toContain(columns);

    fixture.componentInstance.layout.set('stacked');
    await fixture.whenStable();
    expect(part('settings-section').classList).toContain('grid-cols-1');
    expect(part('settings-section').classList).not.toContain(columns);
  });

  it('keeps the native elements, so that a section is named by its heading', async (): Promise<void> => {
    const { part } = await render();
    expect(part('settings-section').tagName).toBe('SECTION');
    expect(part('settings-section').getAttribute('aria-labelledby')).toBe('identity-title');
    expect(part('settings-header').tagName).toBe('HEADER');
    expect(part('settings-title').tagName).toBe('H2');
    expect(part('settings-title').id).toBe('identity-title');
    expect(part('settings-description').tagName).toBe('P');
  });
});

describe('SettingsFieldsDirective', (): void => {
  it('stops the fields at 84rem and lets the caller change their gap', async (): Promise<void> => {
    const { part } = await render();
    const fields: HTMLElement = part('settings-fields');
    for (const name of ['w-full', 'max-w-[84rem]', 'min-w-0', 'flex-col', 'gap-3']) {
      expect(fields.classList).toContain(name);
    }
    expect(fields.classList).not.toContain('gap-5');
  });
});
