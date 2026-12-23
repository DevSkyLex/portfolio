import { Component, signal, viewChild, type Signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import {
  DataTableFilterBarComponent,
  type DataTableFacetChange,
} from '@internal/ui/lib/data-table/components/data-table-filter-bar/data-table-filter-bar.component';
import type { DataTableFacetView } from '@internal/ui/lib/data-table/models/data-table/data-table-facet-view.interface';
import type { DataTableState } from '@internal/ui/lib/data-table/models/data-table/data-table-state.interface';

/**
 * Function facet
 *
 * @description
 * Category facet with two options.
 *
 * @param {readonly string[]} selected - Checked option values.
 * @returns {DataTableFacetView} Facet as the toolbar renders it.
 */
function facet(selected: readonly string[]): DataTableFacetView {
  return {
    id: 'category',
    label: 'Catégorie',
    options: [
      {
        value: 'engineering',
        label: 'Ingénierie',
        count: 3,
        selected: selected.includes('engineering'),
      },
      { value: 'design', label: 'Design', count: 2, selected: selected.includes('design') },
    ],
  };
}

@Component({
  imports: [DataTableFilterBarComponent],
  template: `
    <ui-data-table-filter-bar
      controls="articles"
      [size]="size()"
      [state]="state()"
      [facetViews]="facets()"
      (searchChanged)="searches.push($event)"
      (facetChanged)="changes.push($event)"
      (resetRequested)="resets = resets + 1"
    >
      <button type="button">Action</button>
    </ui-data-table-filter-bar>
  `,
})
class FilterHostComponent {
  public readonly bar: Signal<DataTableFilterBarComponent> = viewChild.required(
    DataTableFilterBarComponent,
  );
  public readonly size: WritableSignal<'sm' | 'lg'> = signal<'sm' | 'lg'>('sm');
  public readonly state: WritableSignal<Pick<DataTableState, 'search' | 'facets'>> = signal<
    Pick<DataTableState, 'search' | 'facets'>
  >({ search: '', facets: { category: ['engineering', 'design'] } });
  public readonly facets: WritableSignal<readonly DataTableFacetView[]> = signal<
    readonly DataTableFacetView[]
  >([facet(['engineering', 'design'])]);
  public readonly searches: string[] = [];
  public readonly changes: DataTableFacetChange[] = [];
  public resets: number = 0;
}

describe('DataTableFilterBarComponent', (): void => {
  it('forwards searches and chip removal without changing the caller state', async (): Promise<void> => {
    const fixture: ComponentFixture<FilterHostComponent> =
      TestBed.createComponent(FilterHostComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const search: HTMLInputElement | null = root.querySelector('input[type="search"]');
    if (!search) throw new Error('The search input is missing.');
    expect(search.getAttribute('aria-controls')).toBe('articles');
    search.value = 'Architecture';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    const remove: HTMLButtonElement | null = root.querySelector(
      'button[aria-label="Retirer le filtre Catégorie : Ingénierie"]',
    );
    if (!remove) throw new Error('The active category chip is missing.');
    remove.click();
    expect(fixture.componentInstance.searches).toEqual(['Architecture']);
    expect(fixture.componentInstance.changes).toEqual([{ id: 'category', values: ['design'] }]);
    expect(fixture.componentInstance.state().facets).toEqual({
      category: ['engineering', 'design'],
    });
    fixture.destroy();
  });

  it('offers reset and keeps projected actions inside the toolbar', async (): Promise<void> => {
    const fixture: ComponentFixture<FilterHostComponent> =
      TestBed.createComponent(FilterHostComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const toolbar: HTMLElement | null = root.querySelector('[data-slot="data-table-toolbar"]');
    expect(toolbar?.textContent).toContain('Action');
    const reset: HTMLButtonElement | null = root.querySelector('[data-slot="data-table-reset"]');
    if (!reset) throw new Error('The reset control is missing.');
    expect(reset.classList).toContain('pointer-coarse:h-10');
    reset.click();
    expect(fixture.componentInstance.resets).toBe(1);
    fixture.componentInstance.state.set({ search: '', facets: {} });
    await fixture.whenStable();
    expect(root.querySelector<HTMLElement>('[data-slot="data-table-filters"]')?.inert).toBe(true);
    expect(root.querySelector('[data-slot="data-table-reset"]')).toBeNull();
    fixture.destroy();
  });

  it('opens its second row for a chip, never for the search text alone', async (): Promise<void> => {
    const fixture: ComponentFixture<FilterHostComponent> =
      TestBed.createComponent(FilterHostComponent);
    const host: FilterHostComponent = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    const row = (): HTMLElement | null =>
      root.querySelector<HTMLElement>('[data-slot="data-table-filters"]');
    host.state.set({ search: 'nx', facets: {} });
    host.facets.set([facet([])]);
    await fixture.whenStable();
    expect(row()?.hasAttribute('data-open')).toBe(false);
    expect(row()?.inert).toBe(true);
    expect(root.querySelector('[data-slot="data-table-reset"]')).toBeNull();

    host.state.set({ search: 'nx', facets: { category: ['design'] } });
    host.facets.set([facet(['design'])]);
    await fixture.whenStable();
    expect(row()?.hasAttribute('data-open')).toBe(true);
    expect(row()?.inert).toBe(false);
    // The reset button follows the chips.
    expect(
      root
        .querySelector('[data-slot="data-table-reset"]')
        ?.previousElementSibling?.getAttribute('data-slot'),
    ).toBe('data-table-filter-chip');
    fixture.destroy();
  });

  it('clears the search from its field, with the same button in every browser', async (): Promise<void> => {
    const fixture: ComponentFixture<FilterHostComponent> =
      TestBed.createComponent(FilterHostComponent);
    const host: FilterHostComponent = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    document.body.append(root);
    const clear = (): HTMLButtonElement | null =>
      root.querySelector<HTMLButtonElement>('[data-slot="data-table-search-clear"]');
    await fixture.whenStable();
    expect(clear()).toBeNull();
    host.state.set({ search: 'nx', facets: {} });
    await fixture.whenStable();
    expect(clear()?.getAttribute('aria-label')).toBe('Effacer la recherche');
    expect(clear()?.type).toBe('button');
    const search: HTMLInputElement | null = root.querySelector('input[type="search"]');
    expect(search?.classList).toContain('[&::-webkit-search-cancel-button]:hidden');
    clear()?.focus();
    clear()?.click();
    expect(host.searches).toEqual(['']);
    expect(document.activeElement).toBe(search);
    host.state.set({ search: '', facets: {} });
    await fixture.whenStable();
    expect(search?.value).toBe('');
    expect(clear()).toBeNull();
    fixture.destroy();
  });

  it('grows its search, filter buttons and chips for a public page', async (): Promise<void> => {
    const fixture: ComponentFixture<FilterHostComponent> =
      TestBed.createComponent(FilterHostComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const classes = (selector: string): string => root.querySelector(selector)?.className ?? '';
    expect(classes('[data-slot="input-group"]')).toContain('h-8');
    // 16 px on a touch screen, against the zoom of Safari.
    expect(classes('input[type="search"]').split(' ')).toEqual(
      expect.arrayContaining(['text-[13px]', 'pointer-coarse:text-base']),
    );
    expect(classes('[data-slot="data-table-facet-filter"] button')).toContain('h-8');
    fixture.componentInstance.size.set('lg');
    await fixture.whenStable();
    expect(classes('[data-slot="input-group"]')).toContain('h-10');
    expect(classes('[data-slot="data-table-facet-filter"] button')).toContain('h-10');
    expect(classes('[data-slot="data-table-filter-chip"]')).toContain('h-8');
    expect(classes('[data-slot="data-table-reset"]').split(' ')).toEqual(
      expect.arrayContaining(['h-9', 'pointer-coarse:h-10']),
    );
  });

  it('hands the focus on before a pressed chip or the reset button goes away', async (): Promise<void> => {
    const fixture: ComponentFixture<FilterHostComponent> =
      TestBed.createComponent(FilterHostComponent);
    const root: HTMLElement = fixture.nativeElement;
    document.body.append(root);
    await fixture.whenStable();
    const select = async (values: readonly string[], search: string = ''): Promise<void> => {
      fixture.componentInstance.state.set({
        search,
        facets: values.length > 0 ? { category: values } : {},
      });
      fixture.componentInstance.facets.set([facet(values)]);
      await fixture.whenStable();
    };
    const pressed = (label: string): void => {
      const button: HTMLButtonElement | null = root.querySelector<HTMLButtonElement>(
        `button[aria-label="Retirer le filtre Catégorie : ${label}"], [data-slot="${label}"]`,
      );
      if (!button) throw new Error(`${label} is missing.`);
      button.focus();
      button.click();
    };
    const focused = (): string | null | undefined =>
      document.activeElement?.getAttribute('aria-label') ??
      document.activeElement?.textContent?.trim();

    // The next chip, else the previous one, still there once the owner has dropped the pressed one.
    pressed('Ingénierie');
    await select(['design']);
    expect(focused()).toBe('Retirer le filtre Catégorie : Design');
    await select(['engineering', 'design']);
    pressed('Design');
    await select(['engineering']);
    expect(focused()).toBe('Retirer le filtre Catégorie : Ingénierie');
    // The last chip hands it to the button of its filter, and so does the reset button.
    pressed('Ingénierie');
    await select([]);
    expect(focused()).toBe('Catégorie');
    await select(['design']);
    pressed('data-table-reset');
    await select([]);
    expect(focused()).toBe('Catégorie');
    // Without a filter button, the search field is the only control left: the reset of an empty state,
    // out of the bar, hands it the focus.
    await select([], 'nx');
    fixture.componentInstance.facets.set([]);
    await fixture.whenStable();
    fixture.componentInstance.bar().focus();
    expect(document.activeElement).toBe(root.querySelector('input[type="search"]'));
    fixture.destroy();
  });

  it('turns a dashed filter button solid with the number of checked values', async (): Promise<void> => {
    const fixture: ComponentFixture<FilterHostComponent> =
      TestBed.createComponent(FilterHostComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const button = (): HTMLButtonElement =>
      root.querySelector('[data-slot="data-table-facet-filter"] button') as HTMLButtonElement;
    for (const size of ['sm', 'lg'] as const) {
      fixture.componentInstance.size.set(size);
      fixture.componentInstance.facets.set([facet(['engineering', 'design'])]);
      await fixture.whenStable();
      expect(button().querySelector('[aria-hidden="true"]')?.textContent).toBe('2');
      expect(button().querySelector('.sr-only')?.textContent).toBe(', 2 valeurs choisies');
      expect(button().classList).toContain('border-solid');
      expect(button().classList).toContain('bg-surface-selected');
      expect(button().classList).not.toContain('border-dashed');

      fixture.componentInstance.facets.set([facet([])]);
      await fixture.whenStable();
      expect(button().textContent?.trim()).toBe('Catégorie');
      expect(button().classList).toContain('border-dashed');
      expect(button().classList).not.toContain('border-solid');
      expect(button().querySelector('svg')).toBeNull();
    }
    fixture.destroy();
  });

  it('scrolls a long facet instead of growing its popover', async (): Promise<void> => {
    const fixture: ComponentFixture<FilterHostComponent> =
      TestBed.createComponent(FilterHostComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    root.querySelector<HTMLButtonElement>('[data-slot="data-table-facet-filter"] button')?.click();
    await fixture.whenStable();
    const options: HTMLElement | null = document.querySelector(
      '[data-slot="data-table-facet-options"]',
    );
    expect(options?.className).toContain('max-h-[min(18rem,50dvh)]');
    expect(options?.className).toContain('overflow-y-auto');
  });
});
