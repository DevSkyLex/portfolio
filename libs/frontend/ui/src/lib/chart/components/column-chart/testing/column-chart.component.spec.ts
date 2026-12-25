import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ColumnChartComponent } from '@internal/ui/lib/chart/components/column-chart/column-chart.component';
import type { ChartPoint } from '@internal/ui/lib/chart/models/chart/chart-point.interface';

/**
 * Constant POINTS
 *
 * @description
 * Four days of clicks, one of them without any.
 */
const POINTS: readonly ChartPoint[] = [
  { label: '1 nov.', value: 4, display: '4' },
  { label: '2 nov.', value: 12, display: '12' },
  { label: '3 nov.', value: 0, display: '0' },
  { label: '4 nov.', value: 7, display: '7' },
];

/**
 * Function setup
 *
 * @description
 * Renders the chart with the four days, in the French build.
 *
 * @param {readonly ChartPoint[]} points - Values.
 *
 * @returns {Promise<{ fixture: ComponentFixture<ColumnChartComponent>; host: HTMLElement; plot: HTMLElement }>} Harness.
 */
async function setup(points: readonly ChartPoint[] = POINTS): Promise<{
  fixture: ComponentFixture<ColumnChartComponent>;
  host: HTMLElement;
  plot: HTMLElement;
}> {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture: ComponentFixture<ColumnChartComponent> =
    TestBed.createComponent(ColumnChartComponent);
  fixture.componentRef.setInput('points', points);
  fixture.componentRef.setInput('label', 'Clics par jour');
  fixture.componentRef.setInput('valueHeader', 'Clics');
  await fixture.whenStable();
  const host: HTMLElement = fixture.nativeElement;
  const plot: HTMLElement | null = host.querySelector<HTMLElement>('[role="group"]');
  if (!plot) throw new Error('The plot is missing.');
  return { fixture, host, plot };
}

/**
 * Function columns
 *
 * @description
 * Drawn columns, in x order; a zero leaves its slot empty.
 *
 * @param {HTMLElement} host - Chart.
 *
 * @returns {HTMLElement[]} Columns.
 */
const columns = (host: HTMLElement): HTMLElement[] => [
  ...host.querySelectorAll<HTMLElement>('.rounded-t-xs'),
];

describe('ColumnChartComponent', (): void => {
  it('draws one column per day from the zero baseline and keeps every value in a table', async (): Promise<void> => {
    const { host, plot } = await setup();
    expect(host.getAttribute('data-slot')).toBe('column-chart');
    expect(plot.getAttribute('aria-label')).toBe('Clics par jour');
    // Ceiling 15: 4 → 26.67 %, 12 → 80 %, 0 drawn as nothing, 7 → 46.67 %.
    const heights: number[] = columns(host).map((column: HTMLElement) =>
      Number.parseFloat(column.style.height),
    );
    expect(heights).toHaveLength(3);
    expect(heights[0]).toBeCloseTo(26.667, 2);
    expect(heights[1]).toBe(80);
    expect(heights[2]).toBeCloseTo(46.667, 2);
    expect(columns(host)[0]?.className).toContain('bg-chart-1');
    expect(host.querySelector('.gap-0\\.5')).not.toBeNull();
    expect(
      [...host.querySelectorAll('table tbody tr')].map((row: Element) =>
        [...row.children].map((cell: Element) => cell.textContent),
      ),
    ).toEqual([
      ['1 nov.', '4'],
      ['2 nov.', '12'],
      ['3 nov.', '0'],
      ['4 nov.', '7'],
    ]);
    expect(
      [...host.querySelectorAll(':scope > div[aria-hidden="true"] > span')].map(
        (label: Element) => label.textContent,
      ),
    ).toEqual(['1 nov.', '3 nov.', '4 nov.']);
  });

  it('keeps the column under the pointer and dims the others, with its value first', async (): Promise<void> => {
    const { fixture, host, plot } = await setup();
    plot.getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 200, 144);
    plot.dispatchEvent(new PointerEvent('pointermove', { clientX: 60 }));
    await fixture.whenStable();
    expect(
      columns(host).map((column: HTMLElement) => column.className.includes('opacity-40')),
    ).toEqual([true, false, true]);
    const tooltip: Element | null = host.querySelector('.shadow-float');
    expect([...(tooltip?.children ?? [])].map((span: Element) => span.textContent)).toEqual([
      '12',
      '2 nov.',
    ]);
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe('2 nov., 12');
    plot.dispatchEvent(new PointerEvent('pointermove', { clientX: 500 }));
    await fixture.whenStable();
    expect(host.querySelector('[aria-live="polite"]')?.textContent).toBe('4 nov., 7');
    plot.dispatchEvent(new PointerEvent('pointerleave'));
    await fixture.whenStable();
    expect(host.querySelector('.shadow-float')).toBeNull();
  });

  it('anchors the bubble on its column, running inwards near the edges of the plot', async (): Promise<void> => {
    const { fixture, host, plot } = await setup();
    plot.getBoundingClientRect = (): DOMRect => new DOMRect(0, 0, 200, 144);
    const bubble = async (clientX: number): Promise<{ left: string; shift: string[] }> => {
      plot.dispatchEvent(new PointerEvent('pointermove', { clientX }));
      await fixture.whenStable();
      const tooltip: HTMLElement | null = host.querySelector<HTMLElement>('.shadow-float');
      return {
        left: tooltip?.style.left ?? '',
        shift: [...(tooltip?.classList ?? [])].filter((name) => /^-?translate-x-/.test(name)),
      };
    };
    expect(await bubble(10)).toEqual({ left: '12.5%', shift: ['translate-x-0'] });
    expect(await bubble(60)).toEqual({ left: '37.5%', shift: ['-translate-x-1/2'] });
    expect(await bubble(190)).toEqual({ left: '87.5%', shift: ['-translate-x-full'] });
  });

  it('walks the columns with the keyboard from the latest day', async (): Promise<void> => {
    const { fixture, host, plot } = await setup();
    const live = (): string | null | undefined =>
      host.querySelector('[aria-live="polite"]')?.textContent;
    const key = async (name: string): Promise<KeyboardEvent> => {
      const event: KeyboardEvent = new KeyboardEvent('keydown', { key: name, cancelable: true });
      plot.dispatchEvent(event);
      await fixture.whenStable();
      return event;
    };
    plot.dispatchEvent(new FocusEvent('focus'));
    await fixture.whenStable();
    expect(live()).toBe('4 nov., 7');
    expect((await key('ArrowLeft')).defaultPrevented).toBe(true);
    expect(live()).toBe('3 nov., 0');
    await key('Home');
    expect(live()).toBe('1 nov., 4');
    await key('End');
    await key('ArrowRight');
    expect(live()).toBe('4 nov., 7');
    expect((await key('a')).defaultPrevented).toBe(false);
    await key('Escape');
    expect(live()).toBe('');
    await key('ArrowRight');
    plot.dispatchEvent(new PointerEvent('pointerleave'));
    await fixture.whenStable();
    expect(live()).toBe('4 nov., 7');
    plot.dispatchEvent(new FocusEvent('blur'));
    await fixture.whenStable();
    expect(live()).toBe('');
  });

  it('names a column under it up to a week, and the ends of the axis past it', async (): Promise<void> => {
    const { fixture, host } = await setup();
    const lefts = (): string[] =>
      [...host.querySelectorAll<HTMLElement>(':scope > div[aria-hidden="true"] > span')].map(
        (label: HTMLElement): string => label.style.left,
      );
    expect(lefts()).toEqual(['12.5%', '62.5%', '87.5%']);
    fixture.componentRef.setInput(
      'points',
      Array.from({ length: 9 }, (_: unknown, index: number) => ({
        label: `${index + 1}`,
        value: index,
        display: `${index}`,
      })),
    );
    await fixture.whenStable();
    expect(lefts()).toEqual(['0%', '50%', '100%']);
  });

  it('narrows the gap past 45 columns, drops it for a year, dims a stale render and takes a tone and tick format', async (): Promise<void> => {
    const many: ChartPoint[] = Array.from({ length: 46 }, (_: unknown, index: number) => ({
      label: `${index + 1}`,
      value: index,
      display: `${index}`,
    }));
    const { fixture, host } = await setup(many);
    expect(host.querySelector('.gap-px')).not.toBeNull();
    fixture.componentRef.setInput(
      'points',
      Array.from({ length: 365 }, (_: unknown, index: number) => ({
        label: `${index + 1}`,
        value: index,
        display: `${index}`,
      })),
    );
    await fixture.whenStable();
    expect(host.querySelector('.gap-px')).toBeNull();
    expect(host.querySelector('.gap-0')).not.toBeNull();
    fixture.componentRef.setInput('stale', true);
    fixture.componentRef.setInput('tone', 'chart-2');
    fixture.componentRef.setInput('formatTick', (value: number): string => `${value} u`);
    await fixture.whenStable();
    expect(host.hasAttribute('data-stale')).toBe(true);
    expect(columns(host)[0]?.className).toContain('bg-chart-2');
    expect(host.querySelector('[aria-hidden="true"] > span.tabular-nums')?.textContent).toBe('0 u');
  });

  it('caps the width of a column and grows the plot when tall, its empty note included', async (): Promise<void> => {
    const { fixture, host, plot } = await setup();
    expect(columns(host)[0]?.className).toContain('max-w-6');
    expect(plot.className).toContain('h-36');
    fixture.componentRef.setInput('size', 'tall');
    await fixture.whenStable();
    expect(plot.className).toContain('h-64');
    expect(plot.className).not.toContain('h-36');
    fixture.componentRef.setInput('points', []);
    await fixture.whenStable();
    expect(host.querySelector('p')?.className).toContain('h-71');
  });

  it('keeps its room with a note on the empty surface when there is nothing to draw', async (): Promise<void> => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
    const fixture: ComponentFixture<ColumnChartComponent> =
      TestBed.createComponent(ColumnChartComponent);
    fixture.componentRef.setInput('points', []);
    fixture.componentRef.setInput('label', 'Clics par jour');
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[role="group"]')).toBeNull();
    expect(host.querySelector('table')).toBeNull();
    const note: HTMLElement | null = host.querySelector('p');
    expect(note?.textContent?.trim()).toBe('Aucune donnée à afficher.');
    expect(note?.className).toContain('bg-surface-hover');
    expect(note?.className).toContain('h-43');
    fixture.componentRef.setInput('emptyLabel', 'Aucun clic sur la période.');
    await fixture.whenStable();
    expect(host.querySelector('p')?.textContent?.trim()).toBe('Aucun clic sur la période.');
  });
});
