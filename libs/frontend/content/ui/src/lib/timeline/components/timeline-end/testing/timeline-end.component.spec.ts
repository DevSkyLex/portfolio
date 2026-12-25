import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { TimelineEndComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-end/timeline-end.component';

describe('TimelineEndComponent', (): void => {
  it('says its date beside a decorative ring on the line', async (): Promise<void> => {
    for (const side of ['open', 'close'] as const) {
      const fixture: ComponentFixture<TimelineEndComponent> =
        TestBed.createComponent(TimelineEndComponent);
      fixture.componentRef.setInput('side', side);
      fixture.componentRef.setInput('label', '2018');
      await fixture.whenStable();
      const host: HTMLElement = fixture.nativeElement;
      expect(host.textContent.trim()).toBe('2018');
      // Not a heading: it names no part of the page.
      expect(host.querySelector('p')?.textContent).toBe('2018');
      for (const part of ['dot', 'rail', 'curve'])
        expect(host.querySelector(`content-timeline-${part}`)?.getAttribute('aria-hidden')).toBe(
          'true',
        );
    }
  });
});
