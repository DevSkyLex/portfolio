import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { Mock, VitestUtils } from 'vitest';
import type { TimelineStep } from '@vfortin/content-web-model';
import { logo, step } from '@internal/content-web-ui/lib/timeline/testing/timeline-steps';
import { TimelineComponent } from '@internal/content-web-ui/lib/timeline/timeline.component';

/** A job with two trainings, then an older one. */
const STEPS: readonly TimelineStep[] = [
  step('old', 'experience', 2020, 2021),
  step('school', 'education', 2023, 2024, logo('school')),
  step('job', 'experience', 2023, 2027, logo('job')),
  step('master', 'education', 2024, 2026),
];

/** Paths of the curves that leave the trunk and come back to it, on a wide page then on a phone. */
const FORKS: readonly string[] = ['M0 0C0 102 204 94 204 196', 'M0 0C0 33 22 31 22 64'];
const JOINS: readonly string[] = ['M204 0C204 102 0 94 0 196', 'M22 0C22 33 0 31 0 64'];

async function render(
  steps: readonly TimelineStep[] = STEPS,
): Promise<ComponentFixture<TimelineComponent>> {
  const fixture: ComponentFixture<TimelineComponent> = TestBed.createComponent(TimelineComponent);
  fixture.componentRef.setInput('steps', steps);
  fixture.componentRef.setInput('educationLabel', 'Formation');
  fixture.componentRef.setInput('experienceLabel', 'Expérience');
  fixture.componentRef.setInput('todayLabel', 'Aujourd’hui');
  await fixture.whenStable();
  return fixture;
}

/** Titles of each list, in the order of the page. */
function titles(host: HTMLElement): string[][] {
  return [...host.querySelectorAll('ol[role="list"]')].map((list: Element): string[] =>
    [...list.querySelectorAll('h3')].map((title: Element): string => title.textContent.trim()),
  );
}

/** Ink over the pale track of every line. */
function stroke(fixture: ComponentFixture<TimelineComponent>): string {
  return (fixture.nativeElement as HTMLElement).style.getPropertyValue('--stroke');
}

describe('TimelineComponent', (): void => {
  afterEach((): VitestUtils => vi.unstubAllGlobals());

  it('reads the experiences of a period, then the trainings held during them', async (): Promise<void> => {
    const host: HTMLElement = (await render()).nativeElement;
    expect(titles(host)).toEqual([['job'], ['master', 'school'], ['old']]);
    expect(host.querySelector('li')?.textContent).toContain('Expérience, 2023');
    expect(host.querySelectorAll('ol')[1]?.textContent).toContain('Formation, 2024');
  });

  it('goes from today back to the year of the first step', async (): Promise<void> => {
    const steps: readonly TimelineStep[] = [
      step('job', 'experience', 2021 + 8 / 12, 2027),
      step('school', 'education', 2018 + 8 / 12, 2024),
    ];
    const host: HTMLElement = (await render(steps)).nativeElement;
    expect(host.firstElementChild?.textContent.trim()).toBe('Aujourd’hui');
    expect(host.lastElementChild?.textContent.trim()).toBe('2018');
    expect((await render([])).nativeElement.textContent.trim()).toBe('');
  });

  it('says the words of the owner beside the ring at the top', async (): Promise<void> => {
    const fixture: ComponentFixture<TimelineComponent> = await render();
    fixture.componentRef.setInput('today', 'En ce moment');
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.firstElementChild?.textContent.trim()).toBe('En ce moment');
  });

  it('hides the graph from assistive technologies', async (): Promise<void> => {
    const host: HTMLElement = (await render()).nativeElement;
    for (const part of host.querySelectorAll('svg, img, [data-line], [data-light]'))
      expect(part.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('leaves the trunk and comes back to it around the trainings held during a job', async (): Promise<void> => {
    const host: HTMLElement = (await render()).nativeElement;
    // Each is drawn twice, its track then its ink.
    for (const path of [...FORKS, ...JOINS])
      expect(host.querySelectorAll(`path[d="${path}"]`)).toHaveLength(2);
  });

  it('draws no branch for steps of one kind', async (): Promise<void> => {
    for (const kind of ['experience', 'education'] as const) {
      const host: HTMLElement = (await render([step('a', kind, 2024), step('b', kind, 2022)]))
        .nativeElement;
      expect(titles(host)).toEqual([['a'], ['b']]);
      for (const path of [...FORKS, ...JOINS])
        expect(host.querySelector(`path[d="${path}"]`)).toBeNull();
    }
    expect(titles((await render([step('a', 'education', 2024)])).nativeElement)).toEqual([['a']]);
  });

  describe('in the window', (): void => {
    const animate: Mock = vi.fn();
    let show: () => void;

    /** Puts the section out of sight. */
    function stub(reduced: boolean): void {
      vi.stubGlobal('matchMedia', (): { matches: boolean } => ({ matches: reduced }));
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          public constructor(callback: IntersectionObserverCallback) {
            show = (): void =>
              callback([{ isIntersecting: true } as IntersectionObserverEntry], {
                disconnect: (): void => undefined,
              } as IntersectionObserver);
          }
          public observe(): void {
            return undefined;
          }
          public disconnect(): void {
            return undefined;
          }
        },
      );
      // Each part of the graph 10 px under the one before it, in a graph of 1000 px.
      let parts: number = 0;
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ): DOMRect {
        return (
          this.matches('[data-line], [data-light]')
            ? { top: 10 * parts++, height: 100 }
            : { top: 0, height: 1000 }
        ) as DOMRect;
      });
      Object.assign(Element.prototype, { animate });
    }

    beforeEach((): void => void animate.mockClear());

    afterEach((): void => {
      vi.restoreAllMocks();
      Reflect.deleteProperty(Element.prototype, 'animate');
    });

    it('stays pale until it shows, then draws one ink from the top to the bottom', async (): Promise<void> => {
      stub(false);
      const fixture: ComponentFixture<TimelineComponent> = await render();
      expect(stroke(fixture)).toBe('transparent');
      show();
      await fixture.whenStable();
      expect(stroke(fixture)).toBe('var(--brand)');
      expect(fixture.nativeElement.querySelectorAll('[style*="--stroke"]')).toHaveLength(0);
      const runs: KeyframeAnimationOptions[] = animate.mock.calls.map(
        ([, options]: unknown[]): KeyframeAnimationOptions => options as KeyframeAnimationOptions,
      );
      expect(runs.length).toBeGreaterThan(10);
      for (const [at, { delay, duration }] of runs.entries()) {
        expect(delay).toBeCloseTo(15 * at);
        expect(Number(delay) + 150).toBeLessThanOrEqual(1500);
        // A tenth of the 1.5 s for a line of a tenth of the graph; a key fades in.
        expect([150, 400]).toContain(duration);
      }
    });

    it('takes its ink without a drawing when motion is reduced', async (): Promise<void> => {
      stub(true);
      const fixture: ComponentFixture<TimelineComponent> = await render();
      show();
      await fixture.whenStable();
      expect(stroke(fixture)).toBe('var(--brand)');
      expect(animate).not.toHaveBeenCalled();
    });
  });
});
