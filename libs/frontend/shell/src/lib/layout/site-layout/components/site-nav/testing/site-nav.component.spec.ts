import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { SiteNavComponent } from '@internal/web-shell/lib/layout/site-layout/components/site-nav/site-nav.component';

/** Page that the router shows. */
@Component({ template: '' })
class PageComponent {}

describe('SiteNavComponent', (): void => {
  let fixture: ComponentFixture<SiteNavComponent>;
  let host: HTMLElement;

  beforeEach(async (): Promise<void> => {
    // jsdom lays nothing out: each entry is 60 px wide, 90 px after the one before.
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(60);
    vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
      this: HTMLElement,
    ): number {
      const entry: Element | null = this.closest('li');
      return 90 * [...(entry?.parentElement?.children ?? [])].indexOf(entry as Element);
    });
    TestBed.configureTestingModule({
      imports: [SiteNavComponent],
      providers: [
        provideRouter([
          { path: '', component: PageComponent },
          { path: 'articles', component: PageComponent },
        ]),
      ],
    });
    fixture = TestBed.createComponent(SiteNavComponent);
    fixture.componentRef.setInput('sections', [
      { fragment: 'projects', label: 'Projets' },
      { fragment: 'about', label: 'À propos' },
    ]);
    fixture.componentRef.setInput('active', null);
    fixture.componentRef.setInput('articlesLabel', 'Articles');
    await fixture.whenStable();
    host = fixture.nativeElement as HTMLElement;
  });

  afterEach((): void => {
    vi.restoreAllMocks();
  });

  /** Bar under the current entry. */
  const mark = (): HTMLElement | null => host.querySelector('[data-slot="nav-mark"]');

  it('names each entry once, whatever rolls under the pointer', (): void => {
    const links: HTMLAnchorElement[] = [...host.querySelectorAll('a')];
    expect(
      links.map((link: HTMLAnchorElement): string | null => link.getAttribute('href')),
    ).toEqual(['/#projects', '/#about', '/articles']);
    expect(links.map((link: HTMLAnchorElement): string => link.textContent?.trim() ?? '')).toEqual([
      'Projets',
      'À propos',
      'Articles',
    ]);
    expect(host.querySelectorAll('[aria-hidden="true"][data-word]')).toHaveLength(3);
  });

  it('slides one bar to the section being read, and takes it away when there is none', async (): Promise<void> => {
    expect(mark()).toBeNull();
    fixture.componentRef.setInput('active', 'projects');
    await fixture.whenStable();
    const bar: HTMLElement | null = mark();
    expect(bar?.style.translate).toBe('0px 0px');
    expect(bar?.style.scale).toBe('60 1');
    fixture.componentRef.setInput('active', 'about');
    await fixture.whenStable();
    expect(mark()).toBe(bar);
    expect(bar?.style.translate).toBe('90px 0px');
    expect(host.querySelectorAll('[aria-current="true"]')).toHaveLength(1);
    fixture.componentRef.setInput('active', null);
    await fixture.whenStable();
    expect(mark()).toBeNull();
  });

  it('lets long names take a second line, the bar under the one of its entry', async (): Promise<void> => {
    const list: HTMLElement | null = host.querySelector('ul');
    expect(list?.classList.contains('flex-wrap')).toBe(false);
    // Lines of 36 px: the articles stand alone on the second one.
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
      this: HTMLElement,
    ): number {
      return this === list ? 72 : 36;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ): number {
      return this.getAttribute('href') === '/articles' ? 36 : 0;
    });
    fixture.componentRef.setInput('wraps', true);
    fixture.componentRef.setInput('active', 'about');
    await fixture.whenStable();
    expect(list?.classList.contains('flex-wrap')).toBe(true);
    expect(mark()?.style.translate).toBe('90px -36px');
    fixture.componentRef.setInput('active', null);
    await TestBed.inject(Router).navigateByUrl('/articles');
    await vi.waitFor(async (): Promise<void> => {
      await fixture.whenStable();
      expect(mark()?.style.translate).toBe('180px 0px');
    });
  });

  it('marks the articles page', async (): Promise<void> => {
    await TestBed.inject(Router).navigateByUrl('/articles');
    await vi.waitFor(async (): Promise<void> => {
      await fixture.whenStable();
      expect(mark()?.style.translate).toBe('180px 0px');
    });
  });
});
