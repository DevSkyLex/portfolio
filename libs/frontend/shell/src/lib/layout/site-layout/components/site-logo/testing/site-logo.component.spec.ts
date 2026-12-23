import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { SiteLogoComponent } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/site-logo.component';

describe('SiteLogoComponent', () => {
  let fixture: ComponentFixture<SiteLogoComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [SiteLogoComponent] });
    fixture = TestBed.createComponent(SiteLogoComponent);
    fixture.detectChanges();
    host = fixture.nativeElement as HTMLElement;
  });

  it('is hidden from assistive technologies, the surrounding link naming the site', () => {
    expect(host.getAttribute('aria-hidden')).toBe('true');
  });

  /** Fill classes of the shapes drawn, top to bottom. */
  function fills(): string[] {
    return Array.from(host.querySelectorAll('path')).map(
      (path: SVGPathElement): string => path.getAttribute('class') ?? '',
    );
  }

  it('draws three bands by default, the mark of the favicon', () => {
    expect(fills()).toEqual(['fill-aurora-pink', 'fill-aurora-violet', 'fill-aurora-cyan']);
  });

  it('draws the five shapes of its four bands when it is large', () => {
    fixture.componentRef.setInput('full', true);
    fixture.detectChanges();
    expect(fills()).toEqual([
      'fill-aurora-pink',
      'fill-aurora-violet',
      'fill-aurora-violet',
      'fill-aurora-blue',
      'fill-aurora-cyan',
    ]);
  });
});
