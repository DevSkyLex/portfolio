import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { DATA_TABLE_LABELS, type DataTableFacetView } from '@vfortin/ui';
import type { Mock } from 'vitest';
import { ArticleFiltersComponent } from '@internal/content-web-feature/lib/ui/components/article-filters/article-filters.component';

const tags = (size: number, selected: readonly string[] = []): DataTableFacetView => ({
  id: 'tag',
  label: 'Technologies',
  options: Array.from({ length: size }, (_, index: number) => ({
    value: `tag-${index}`,
    label: `Tag ${index}`,
    count: size - index,
    selected: selected.includes(`tag-${index}`),
  })),
});

describe('ArticleFiltersComponent', (): void => {
  /** Whether the browser draws the pressed control: a folded or shortened list may take it away. */
  let drawn: boolean = true;

  const render = async (
    facets: readonly DataTableFacetView[],
    search: string = '',
  ): Promise<ComponentFixture<ArticleFiltersComponent>> => {
    const fixture: ComponentFixture<ArticleFiltersComponent> =
      TestBed.createComponent(ArticleFiltersComponent);
    fixture.componentRef.setInput('state', { search, facets: {} });
    fixture.componentRef.setInput('facets', facets);
    fixture.componentRef.setInput('labels', DATA_TABLE_LABELS);
    fixture.componentRef.setInput('result', '4 articles');
    fixture.componentRef.setInput('controls', 'results');
    fixture.componentRef.setInput('pictured', 'tag');
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    return fixture;
  };

  const boxes = (fixture: ComponentFixture<ArticleFiltersComponent>): HTMLInputElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>(
      'input[type="checkbox"]',
    ),
  ];

  const button = (
    fixture: ComponentFixture<ArticleFiltersComponent>,
    text: string,
  ): HTMLButtonElement | undefined =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')].find(
      (candidate: HTMLButtonElement): boolean => candidate.textContent?.includes(text) ?? false,
    );

  beforeEach((): void => {
    drawn = true;
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
      (): DOMRectList => (drawn ? [new DOMRect()] : []) as unknown as DOMRectList,
    );
  });

  afterEach((): void => {
    vi.restoreAllMocks();
  });

  it('names each choice, counts what it keeps and marks the chosen ones', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleFiltersComponent> = await render([tags(3, ['tag-1'])]);
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('legend')?.textContent?.trim()).toBe('Technologies');
    expect(boxes(fixture).map((box: HTMLInputElement): boolean => box.checked)).toEqual([
      false,
      true,
      false,
    ]);
    const lines: HTMLLabelElement[] = [...root.querySelectorAll('label')];
    expect(lines.map((line) => line.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Tag 0 3',
      // Its count is that of the page: the mark that takes it back stands there instead.
      'Tag 1',
      'Tag 2 1',
    ]);
    expect(lines.map((line) => line.querySelector(':scope > ng-icon') !== null)).toEqual([
      false,
      true,
      false,
    ]);
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe('4 articles');
    fixture.destroy();
  });

  it('sends the whole selection of a filter at each choice', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleFiltersComponent> = await render([tags(3, ['tag-1'])]);
    const changed: Mock<(change: unknown) => void> = vi.fn();
    fixture.componentInstance.facetChanged.subscribe(changed);
    boxes(fixture)[0]?.click();
    expect(changed).toHaveBeenLastCalledWith({ id: 'tag', values: ['tag-1', 'tag-0'] });
    boxes(fixture)[1]?.click();
    expect(changed).toHaveBeenLastCalledWith({ id: 'tag', values: [] });
    fixture.destroy();
  });

  it('lists the first options and the chosen ones, the others on request', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleFiltersComponent> = await render([tags(12, ['tag-10'])]);
    const names = (): (string | undefined)[] =>
      [...(fixture.nativeElement as HTMLElement).querySelectorAll('label span:first-of-type')].map(
        (name): string | undefined => name.textContent?.trim(),
      );
    expect(names()).toHaveLength(9);
    expect(names().at(-1)).toBe('Tag 10');
    const more: HTMLButtonElement | undefined = button(fixture, 'Voir les 3 autres');
    expect(more?.getAttribute('aria-expanded')).toBe('false');
    more?.click();
    await fixture.whenStable();
    expect(names()).toHaveLength(12);
    const less: HTMLButtonElement | undefined = button(fixture, 'Réduire la liste');
    expect(less?.getAttribute('aria-expanded')).toBe('true');
    less?.click();
    await fixture.whenStable();
    expect(names()).toHaveLength(9);
    fixture.destroy();
  });

  it('shows a single option left rather than a button for it', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleFiltersComponent> = await render([tags(9)]);
    expect(boxes(fixture)).toHaveLength(9);
    expect(button(fixture, 'Voir les')).toBeUndefined();
    fixture.destroy();
  });

  it('folds the list of a narrow page, the choices made left in sight', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleFiltersComponent> = await render([
      { ...tags(2), id: 'category', label: 'Catégorie' },
      tags(3, ['tag-1']),
    ]);
    const root: HTMLElement = fixture.nativeElement;
    const folded = (selector: string): boolean[] =>
      [...root.querySelectorAll(selector)].map((element): boolean =>
        element.classList.contains('@max-[64rem]/page:hidden'),
      );
    const toggle: HTMLButtonElement | undefined = button(fixture, 'Filtrer');
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(toggle?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Filtrer1, 1 valeur choisie');
    expect(folded('fieldset')).toEqual([true, false]);
    expect(folded('fieldset:last-of-type label')).toEqual([true, false, true]);
    toggle?.click();
    await fixture.whenStable();
    expect(toggle?.getAttribute('aria-expanded')).toBe('true');
    expect(folded('fieldset, label')).not.toContain(true);
    fixture.destroy();
  });

  it('gives the focus of a control that goes away to the number of articles', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleFiltersComponent> = await render([tags(3, ['tag-1'])]);
    const root: HTMLElement = fixture.nativeElement;
    const status: Element | null = root.querySelector('[role="status"]');
    const box: HTMLInputElement | undefined = boxes(fixture)[1];
    if (!box) throw new Error('The chosen option is missing.');
    const reset: Mock<() => void> = vi.fn();
    fixture.componentInstance.resetRequested.subscribe(reset);

    // Still in the list once taken back: the box keeps the focus.
    box.focus();
    box.click();
    fixture.componentRef.setInput('facets', [tags(3)]);
    await fixture.whenStable();
    expect(document.activeElement).toBe(box);

    drawn = false;
    box.click();
    fixture.componentRef.setInput('facets', [tags(3, ['tag-1'])]);
    await fixture.whenStable();
    expect(document.activeElement).toBe(status);

    box.focus();
    button(fixture, 'Réinitialiser')?.click();
    expect(reset).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(status);
    fixture.destroy();
  });

  it('empties the search and gives the focus back to its field', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleFiltersComponent> = await render([tags(3)], 'nx');
    const root: HTMLElement = fixture.nativeElement;
    const searched: Mock<(text: string) => void> = vi.fn();
    fixture.componentInstance.searchChanged.subscribe(searched);
    const field: HTMLInputElement | null = root.querySelector('input[type="search"]');
    expect(field?.value).toBe('nx');
    expect(field?.getAttribute('aria-controls')).toBe('results');
    // The text is in its field: nothing else to take back.
    expect(button(fixture, 'Réinitialiser')).toBeUndefined();
    root.querySelector<HTMLButtonElement>('[aria-label="Effacer la recherche"]')?.click();
    expect(searched).toHaveBeenCalledWith('');
    expect(document.activeElement).toBe(field);
    fixture.destroy();
  });
});
