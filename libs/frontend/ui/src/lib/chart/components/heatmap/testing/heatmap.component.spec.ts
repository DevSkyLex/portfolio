import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { HeatmapComponent } from '@internal/ui/lib/chart/components/heatmap/heatmap.component';
import type { HeatmapRow } from '@internal/ui/lib/chart/models/chart/heatmap-row.interface';

/**
 * Constant ROWS
 *
 * @description
 * Two weekdays over two weeks: a day outside the window, a zero and three counts.
 */
const ROWS: readonly HeatmapRow[] = [
  {
    key: 'mon',
    label: 'lun.',
    cells: [null, { label: 'lundi 9', value: 8, display: '8 sessions' }],
  },
  {
    key: 'tue',
    label: 'mar.',
    cells: [
      { label: 'mardi 3', value: 0, display: '0 session' },
      { label: 'mardi 10', value: 2, display: '2 sessions' },
    ],
  },
];

/**
 * Function setup
 *
 * @description
 * Renders the heatmap with the two weekdays.
 *
 * @param {readonly HeatmapRow[]} rows - Rows.
 *
 * @returns {Promise<{ fixture: ComponentFixture<HeatmapComponent>; host: HTMLElement; grid: HTMLElement }>} Harness.
 */
async function setup(rows: readonly HeatmapRow[] = ROWS): Promise<{
  fixture: ComponentFixture<HeatmapComponent>;
  host: HTMLElement;
  grid: HTMLElement;
}> {
  const fixture: ComponentFixture<HeatmapComponent> = TestBed.createComponent(HeatmapComponent);
  fixture.componentRef.setInput('rows', rows);
  fixture.componentRef.setInput('columns', ['3 nov.', '']);
  fixture.componentRef.setInput('label', 'Sessions par jour de la semaine');
  await fixture.whenStable();
  const host: HTMLElement = fixture.nativeElement;
  const grid: HTMLElement | null = host.querySelector<HTMLElement>('[role="group"]');
  if (!grid) throw new Error('The grid is missing.');
  return { fixture, host, grid };
}

/**
 * Function slots
 *
 * @description
 * Drawn slots, row after row.
 *
 * @param {HTMLElement} host - Heatmap.
 *
 * @returns {HTMLElement[]} Slots.
 */
const slots = (host: HTMLElement): HTMLElement[] => [
  ...host.querySelectorAll<HTMLElement>('[data-slot="heatmap-cell"]'),
];

describe('HeatmapComponent', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks();
  });

  it('steps each cell between the smallest and the largest value, leaves the window out and keeps a table', async (): Promise<void> => {
    const { host, grid } = await setup();
    expect(host.getAttribute('data-slot')).toBe('heatmap');
    expect(grid.getAttribute('aria-label')).toBe('Sessions par jour de la semaine');
    expect(grid.style.gridTemplateColumns).toBe('max-content repeat(2, minmax(0, 1fr))');
    const classes: string[] = slots(host).map((slot: HTMLElement) => slot.className);
    // No value and a zero both show the empty surface, like an empty day of a contribution graph.
    expect(classes[0]).toContain('bg-surface-raised');
    expect(classes[1]).toContain('bg-chart-1/90');
    expect(classes[2]).toContain('bg-surface-raised');
    // The smallest measured value takes the first of the four steps, whatever its share of the largest.
    expect(classes[3]).toContain('bg-chart-1/46');
    // Legend from the empty square to the strongest step.
    const legend: string[] = [
      ...host.querySelectorAll<HTMLElement>('[aria-hidden="true"] .size-2\\.5'),
    ].map((swatch: HTMLElement): string => swatch.className);
    expect(legend).toHaveLength(5);
    expect(legend[0]).toContain('bg-surface-raised');
    expect(host.textContent).toContain('3 nov.');
    // A table ignores the 1 px height of sr-only: a hidden wrapper keeps a long window off the layout.
    expect(host.querySelector('table')?.parentElement?.className).toBe('sr-only');
    expect(
      [...host.querySelectorAll('tbody tr')].map((row: Element) =>
        [...row.children].map((cell: Element) => cell.textContent),
      ),
    ).toEqual([
      ['lundi 9', '8 sessions'],
      ['mardi 3', '0 session'],
      ['mardi 10', '2 sessions'],
    ]);
  });

  it('names the hovered cell in a bubble and rings it', async (): Promise<void> => {
    const { fixture, host, grid } = await setup();
    const tooltip = (): Element | null => host.querySelector('[data-slot="heatmap-tooltip"]');
    slots(host)[3]?.dispatchEvent(new PointerEvent('pointerenter'));
    await fixture.whenStable();
    expect(
      host.querySelector('[aria-live="polite"]')?.textContent?.replace(/\s+/g, ' ').trim(),
    ).toBe('2 sessions mardi 10');
    expect(tooltip()?.textContent?.replace(/\s+/g, ' ').trim()).toBe('2 sessions mardi 10');
    expect(tooltip()?.getAttribute('aria-hidden')).toBe('true');
    expect(slots(host)[3]?.className).toContain('ring-2');
    slots(host)[0]?.dispatchEvent(new PointerEvent('pointerenter'));
    await fixture.whenStable();
    expect(host.querySelector('[aria-live="polite"]')?.textContent?.trim()).toBe('');
    grid.dispatchEvent(new PointerEvent('pointerleave'));
    await fixture.whenStable();
    expect(host.querySelector('.ring-2')).toBeNull();
    expect(tooltip()).toBeNull();
  });

  it('keeps the bubble inside the frame, centred on its cell as far as the nearest side', async (): Promise<void> => {
    // jsdom lays nothing out: a 200 px frame, the cells 20 px wide at the given places.
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(20);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockReturnValue(30);
    const { fixture, host } = await setup();
    const place = async (index: number, offsetLeft: number): Promise<HTMLElement | null> => {
      const cell: HTMLElement | undefined = slots(host)[index];
      if (!cell) throw new Error('The cell is missing.');
      Object.defineProperty(cell, 'offsetLeft', { value: offsetLeft });
      cell.dispatchEvent(new PointerEvent('pointerenter'));
      await fixture.whenStable();
      return (
        host.querySelector<HTMLElement>('[data-slot="heatmap-tooltip"]')?.parentElement ?? null
      );
    };
    const left: HTMLElement | null = await place(2, 30);
    expect([left?.style.left, left?.style.width, left?.style.top]).toEqual(['0px', '80px', '30px']);
    expect(left?.classList).not.toContain('flex-row-reverse');
    // In the right half a bubble wider than its box grows to the left.
    const right: HTMLElement | null = await place(3, 180);
    expect([right?.style.left, right?.style.width]).toEqual(['180px', '20px']);
    expect(right?.classList).toContain('flex-row-reverse');
  });

  it('spans each column label to the end of the grid and thins them out in a narrow one', async (): Promise<void> => {
    // A 200 px frame, the labels 30 px wide, their columns 20 px apart.
    const slot = (element: HTMLElement): boolean =>
      element.dataset['slot'] === 'heatmap-column-label';
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(200);
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ): number {
      return slot(this) ? Number(this.style.gridArea.split(' / ')[1]) * 20 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 30, 16));
    const { fixture, host } = await setup();
    const labels = (): HTMLElement[] => [
      ...host.querySelectorAll<HTMLElement>('[data-slot="heatmap-column-label"]'),
    ];
    const shown = (): (string | undefined)[] =>
      labels()
        .filter((label: HTMLElement): boolean => !label.classList.contains('invisible'))
        .map((label: HTMLElement) => label.textContent?.trim());
    fixture.componentRef.setInput('columns', ['1', '2', '3', '4', '5', '']);
    await fixture.whenStable();
    // Only the named columns have a label, on the row under the two weekdays.
    expect(labels().map((label: HTMLElement) => label.style.gridArea)).toEqual([
      '3 / 2 / auto / -1',
      '3 / 3 / auto / -1',
      '3 / 4 / auto / -1',
      '3 / 5 / auto / -1',
      '3 / 6 / auto / -1',
    ]);
    // 30 px and an 8 px gap need two columns of 20 px.
    expect(shown()).toEqual(['1', '3', '5']);
    fixture.componentRef.setInput('columns', ['1', '', '3', '', '5', '']);
    await fixture.whenStable();
    expect(shown()).toEqual(['1', '3', '5']);
  });

  it('moves through the grid with the arrows from the latest measured day', async (): Promise<void> => {
    const { fixture, host, grid } = await setup();
    const live = (): string | undefined =>
      host.querySelector('[aria-live="polite"]')?.textContent?.replace(/\s+/g, ' ').trim();
    const key = async (name: string): Promise<KeyboardEvent> => {
      const event: KeyboardEvent = new KeyboardEvent('keydown', { key: name, cancelable: true });
      grid.dispatchEvent(event);
      await fixture.whenStable();
      return event;
    };
    grid.dispatchEvent(new FocusEvent('focus'));
    await fixture.whenStable();
    expect(live()).toBe('2 sessions mardi 10');
    expect((await key('ArrowUp')).defaultPrevented).toBe(true);
    expect(live()).toBe('8 sessions lundi 9');
    await key('ArrowUp');
    await key('ArrowLeft');
    expect(live()).toBe('');
    await key('ArrowDown');
    expect(live()).toBe('0 session mardi 3');
    await key('ArrowRight');
    await key('ArrowRight');
    expect(live()).toBe('2 sessions mardi 10');
    expect((await key('Enter')).defaultPrevented).toBe(false);
    await key('Escape');
    expect(live()).toBe('');
    expect((await key('ArrowUp')).defaultPrevented).toBe(false);
    grid.dispatchEvent(new FocusEvent('blur'));
    grid.dispatchEvent(new FocusEvent('focus'));
    await fixture.whenStable();
    grid.dispatchEvent(new FocusEvent('focus'));
    grid.dispatchEvent(new PointerEvent('pointerleave'));
    await fixture.whenStable();
    expect(live()).toBe('2 sessions mardi 10');
  });

  it('spreads close values over the ramp and draws equal ones at its strongest step', async (): Promise<void> => {
    const week = (values: readonly number[]): readonly HeatmapRow[] => [
      {
        key: 'mon',
        label: 'lun.',
        cells: values.map((value: number) => ({
          label: `${value}`,
          value,
          display: `${value} sessions`,
        })),
      },
    ];
    const { fixture, host } = await setup(week([20, 23, 26, 28]));
    const steps = (): (string | undefined)[] =>
      slots(host).map((slot: HTMLElement) => /bg-chart-1\/\d+/.exec(slot.className)?.[0]);
    expect(steps()).toEqual(['bg-chart-1/46', 'bg-chart-1/60', 'bg-chart-1/90', 'bg-chart-1/90']);
    fixture.componentRef.setInput('rows', week([5, 5]));
    await fixture.whenStable();
    expect(steps().slice(0, 2)).toEqual(['bg-chart-1/90', 'bg-chart-1/90']);
  });

  it('draws an empty window flat and dims a stale render', async (): Promise<void> => {
    const { fixture, host, grid } = await setup([
      { key: 'mon', label: 'lun.', cells: [{ label: 'lundi', value: 0, display: '0' }, null] },
    ]);
    expect(slots(host)[0]?.className).toContain('bg-surface-raised');
    fixture.componentRef.setInput('rows', [{ key: 'mon', label: 'lun.', cells: [null] }]);
    fixture.componentRef.setInput('stale', true);
    await fixture.whenStable();
    expect(host.hasAttribute('data-stale')).toBe(true);
    grid.dispatchEvent(new FocusEvent('focus'));
    await fixture.whenStable();
    expect(host.querySelector('.ring-2')).toBeNull();
  });

  it('keeps its room with a note on the empty surface when there is nothing to draw', async (): Promise<void> => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
    const fixture: ComponentFixture<HeatmapComponent> = TestBed.createComponent(HeatmapComponent);
    fixture.componentRef.setInput('rows', [{ key: 'mon', label: 'lun.', cells: [null, null] }]);
    fixture.componentRef.setInput('columns', ['', '']);
    fixture.componentRef.setInput('label', 'Sessions');
    await fixture.whenStable();
    const note: HTMLElement | null = (fixture.nativeElement as HTMLElement).querySelector('p');
    expect(note?.textContent?.trim()).toBe('Aucune donnée à afficher.');
    expect(note?.className).toContain('bg-surface-raised');
    expect(note?.className).toContain('h-40');
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('table, ul, [role="group"]'),
    ).toBeNull();
  });
});
