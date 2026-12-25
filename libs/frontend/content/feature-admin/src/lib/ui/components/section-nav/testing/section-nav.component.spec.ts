import type { MockInstance } from 'vitest';
import { Location } from '@angular/common';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SectionLink } from '@internal/content-web-feature-admin/lib/models/section-link/section-link.interface';
import { SectionNavComponent } from '@internal/content-web-feature-admin/lib/ui/components/section-nav/section-nav.component';

/** Sections of the tested form. */
const SECTIONS: readonly SectionLink[] = [
  { id: 'first', title: 'Présentation' },
  { id: 'second', title: 'Article' },
  { id: 'third', title: 'Référencement' },
];

/** Mounted navigation and its page. */
interface Harness {
  readonly fixture: ComponentFixture<SectionNavComponent>;
  readonly links: () => HTMLAnchorElement[];
  readonly current: () => string[];
  readonly scrollTo: (tops: readonly number[], type?: string) => Promise<void>;
}

describe('SectionNavComponent', (): void => {
  let headings: HTMLElement[] = [];

  beforeEach((): void => {
    headings = SECTIONS.map(({ id }: SectionLink): HTMLElement => {
      const heading: HTMLElement = document.createElement('h2');
      heading.id = id;
      heading.tabIndex = -1;
      document.body.append(heading);
      return heading;
    });
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    vi.spyOn(TestBed.inject<Location>(Location), 'path').mockReturnValue('/admin/articles/a');
  });

  afterEach((): void => {
    for (const heading of headings) heading.remove();
    vi.restoreAllMocks();
  });

  /**
   * Function mount
   *
   * @description
   * Renders the navigation of the three sections, their headings at the given distances from the top
   * of the window (jsdom lays nothing out).
   *
   * @param {readonly number[]} tops - Top of each heading in pixels.
   *
   * @returns {Promise<Harness>} Links and scroll helpers.
   */
  const mount = async (tops: readonly number[]): Promise<Harness> => {
    let positions: readonly number[] = tops;
    headings.forEach((heading: HTMLElement, index: number): void => {
      vi.spyOn(heading, 'getBoundingClientRect').mockImplementation(
        (): DOMRect => new DOMRect(0, positions[index] ?? 0, 100, 20),
      );
    });
    const fixture: ComponentFixture<SectionNavComponent> =
      TestBed.createComponent(SectionNavComponent);
    fixture.componentRef.setInput('sections', SECTIONS);
    fixture.componentRef.setInput('label', 'Sections de l’article');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    const links = (): HTMLAnchorElement[] => [...root.querySelectorAll<HTMLAnchorElement>('a')];
    return {
      fixture,
      links,
      current: (): string[] =>
        links()
          .filter((link: HTMLAnchorElement): boolean => link.hasAttribute('aria-current'))
          .map((link: HTMLAnchorElement): string => link.textContent.trim()),
      scrollTo: async (next: readonly number[], type: string = 'scroll'): Promise<void> => {
        positions = next;
        window.dispatchEvent(new Event(type));
        await fixture.whenStable();
      },
    };
  };

  it('is a named navigation of plain links to the sections of the page', async (): Promise<void> => {
    const { fixture, links } = await mount([128, 600, 1200]);
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('Sections de l’article');
    expect(root.querySelector('[role="tab"], [role="tablist"]')).toBeNull();
    // The whole address: a bare fragment would resolve against the application's `base`.
    expect(
      links().map((link: HTMLAnchorElement): string | null => link.getAttribute('href')),
    ).toEqual(['/admin/articles/a#first', '/admin/articles/a#second', '/admin/articles/a#third']);
  });

  it('marks the section in view as the page scrolls', async (): Promise<void> => {
    const { links, current, scrollTo } = await mount([300, 900, 1500]);
    // Before any heading is reached, the first one.
    expect(current()).toEqual(['Présentation']);
    expect(links()[0]?.getAttribute('aria-current')).toBe('location');
    await scrollTo([-500, 128, 700]);
    expect(current()).toEqual(['Article']);
    await scrollTo([-1200, -572, 128]);
    expect(current()).toEqual(['Référencement']);
    await scrollTo([128, 728, 1328], 'resize');
    expect(current()).toEqual(['Présentation']);
  });

  it('marks the last section at the end of the page, where its heading cannot reach the top', async (): Promise<void> => {
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2000);
    const scrollY: MockInstance<() => number> = vi
      .spyOn(window, 'scrollY', 'get')
      .mockReturnValue(0);
    const { current, scrollTo } = await mount([128, 600, 1700]);
    expect(current()).toEqual(['Présentation']);
    scrollY.mockReturnValue(2000 - window.innerHeight);
    await scrollTo([-1000, -528, 572]);
    expect(current()).toEqual(['Référencement']);
  });

  it('scrolls to a section and focuses its heading, without touching the address or the history', async (): Promise<void> => {
    const { fixture, links, current, scrollTo } = await mount([128, 600, 1200]);
    const [, , third] = headings;
    if (!third) throw new Error('heading missing');
    const scroll: MockInstance<HTMLElement['scrollIntoView']> = vi.spyOn(third, 'scrollIntoView');
    const { length } = window.history;
    const { href } = window.location;
    const click: MouseEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    links()[2]?.dispatchEvent(click);
    await fixture.whenStable();
    expect(click.defaultPrevented).toBe(true);
    // No `behavior`: the document's own rule decides, so reduced motion jumps.
    expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    expect(document.activeElement).toBe(third);
    expect(window.history.length).toBe(length);
    expect(window.location.href).toBe(href);
    expect(current()).toEqual(['Référencement']);
    // The sections the scroll passes do not light up; once it ends, the position decides again.
    await scrollTo([-472, 0, 600]);
    expect(current()).toEqual(['Référencement']);
    window.dispatchEvent(new Event('scrollend'));
    await scrollTo([-472, 0, 600]);
    expect(current()).toEqual(['Article']);
  });

  it('leaves a modified click to the browser', async (): Promise<void> => {
    const { links } = await mount([128, 600, 1200]);
    const [, second] = headings;
    if (!second) throw new Error('heading missing');
    const scroll: MockInstance<HTMLElement['scrollIntoView']> = vi.spyOn(second, 'scrollIntoView');
    let prevented: boolean = true;
    // jsdom cannot open the tab: the outer listener reads the event, then stops it.
    const stop = (event: Event): void => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener('click', stop);
    document.body.append(links()[1]?.closest('content-section-nav, div') ?? '');
    links()[1]?.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }),
    );
    document.removeEventListener('click', stop);
    expect(prevented).toBe(false);
    expect(scroll).not.toHaveBeenCalled();
  });

  it('stops following the page once destroyed', async (): Promise<void> => {
    const { fixture } = await mount([128, 600, 1200]);
    const [first] = headings;
    fixture.destroy();
    vi.mocked(first as HTMLElement).getBoundingClientRect.mockClear();
    window.dispatchEvent(new Event('scroll'));
    expect((first as HTMLElement).getBoundingClientRect).not.toHaveBeenCalled();
  });
});
