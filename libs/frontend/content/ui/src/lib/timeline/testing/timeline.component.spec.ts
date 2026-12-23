import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { TimelineStep } from '@vfortin/content-web-model';
import { TimelineComponent } from '@internal/content-web-ui/lib/timeline/timeline.component';

/** Builds a step, one year long by default. */
function step(
  id: string,
  kind: TimelineStep['kind'],
  start: number,
  end: number = start + 1,
): TimelineStep {
  return {
    id,
    kind,
    title: id,
    place: 'Ville-Exemple',
    description: 'Description.',
    start,
    end,
    dateLabel: String(Math.floor(start)),
    techs: [],
  };
}

describe('TimelineComponent', (): void => {
  async function render(): Promise<ComponentFixture<TimelineComponent>> {
    const fixture: ComponentFixture<TimelineComponent> = TestBed.createComponent(TimelineComponent);
    fixture.componentRef.setInput('steps', [
      step('xp', 'experience', 2023.5),
      step('bts', 'education', 2021),
      step('short', 'education', 2024),
      step('long', 'experience', 2024, 2027),
    ]);
    fixture.componentRef.setInput('educationLabel', 'Formation');
    fixture.componentRef.setInput('experienceLabel', 'Expérience');
    await fixture.whenStable();
    return fixture;
  }

  it('lists every step in one list, latest first, then longest first', async (): Promise<void> => {
    const host: HTMLElement = (await render()).nativeElement;
    expect(
      [...host.querySelectorAll('ol h3')].map((title: Element): string => title.textContent.trim()),
    ).toEqual(['long', 'short', 'xp', 'bts']);
  });

  it('names the kind of each step beside its dates', async (): Promise<void> => {
    const host: HTMLElement = (await render()).nativeElement;
    expect(
      [...host.querySelectorAll('ol > li > p')].map((dates: Element): string[] =>
        [...dates.children].map((line: Element): string => line.textContent.trim()),
      ),
    ).toEqual([
      ['2024', 'Expérience'],
      ['2024', 'Formation'],
      ['2023', 'Expérience'],
      ['2021', 'Formation'],
    ]);
  });
});
