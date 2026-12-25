import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { TimelineStep } from '@vfortin/content-web-model';
import { TimelineEntryComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-entry/timeline-entry.component';
import { logo, step } from '@internal/content-web-ui/lib/timeline/testing/timeline-steps';

async function render(
  value: TimelineStep,
  inputs: Readonly<Record<string, unknown>> = {},
): Promise<HTMLElement> {
  const fixture: ComponentFixture<TimelineEntryComponent> =
    TestBed.createComponent(TimelineEntryComponent);
  fixture.componentRef.setInput('step', value);
  fixture.componentRef.setInput('kind', 'Formation');
  for (const [name, input] of Object.entries(inputs)) fixture.componentRef.setInput(name, input);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('TimelineEntryComponent', (): void => {
  it('says the title, the place, the kind with the dates, the text and the technologies', async (): Promise<void> => {
    const host: HTMLElement = await render({
      ...step('Licence', 'education', 2021),
      techs: ['angular'],
    });
    expect(host.querySelector('h3')?.textContent).toBe('Licence');
    expect(
      [...host.querySelectorAll('p')].map((line: Element): string => line.textContent.trim()),
    ).toEqual(['Ville-Exemple', 'Formation, 2021', 'Description.']);
    expect(host.querySelector('content-tech-list')?.textContent).toContain('Angular');
  });

  it('carries its logo on a key, or a plain dot without one', async (): Promise<void> => {
    const printed: HTMLElement = await render(
      step('Licence', 'education', 2021, 2022, logo('school')),
    );
    expect(printed.querySelector('content-timeline-key')).not.toBeNull();
    expect(printed.querySelector('content-timeline-dot')).toBeNull();
    const plain: HTMLElement = await render(step('Licence', 'education', 2021));
    expect(plain.querySelector('content-timeline-key')).toBeNull();
    expect(plain.querySelector('content-timeline-dot')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws the line of its step: where it stands, how it leaves and how it comes back', async (): Promise<void> => {
    const rail = (host: HTMLElement): DOMTokenList | undefined =>
      host.querySelector('content-timeline-rail')?.classList;
    const value: TimelineStep = step('Licence', 'education', 2021);
    const branch: HTMLElement = await render(value, {
      line: 'branch',
      side: 'end',
      head: 'fork',
      tail: 'join',
    });
    expect(rail(branch)).toContain('left-[22px]');
    expect(rail(branch)).toContain('bottom-[77px]');
    const trunk: HTMLElement = await render(value, { head: 'split', tail: 'through' });
    expect(rail(trunk)).toContain('left-0');
    expect(rail(trunk)).not.toContain('bottom-[77px]');
  });
});
