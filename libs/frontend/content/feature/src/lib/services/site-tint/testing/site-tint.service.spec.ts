import type { Mock } from 'vitest';
import { TestBed } from '@angular/core/testing';
import type { SiteContentService } from '@vfortin/content-web-data-access';
import { huedTechs } from '@vfortin/content-web-ui';
import { SiteTintService } from '@internal/content-web-feature/lib/services/site-tint/site-tint.service';

describe('SiteTintService', (): void => {
  const root: HTMLElement = document.documentElement;

  /** What the design tokens read on the root. */
  function read(): string[] {
    return [
      root.getAttribute('data-tint') ?? '',
      root.style.getPropertyValue('--tint-from'),
      root.style.getPropertyValue('--tint-to'),
    ];
  }

  /** Content whose only skill holds these technologies. */
  function content(...techs: string[]): SiteContentService {
    return {
      site: () => ({ heroTechs: [] }),
      skills: () => [
        { id: 'one', domain: '', usage: '', techs: techs.map((key) => ({ key, language: null })) },
      ],
    } as unknown as SiteContentService;
  }

  afterEach((): void => {
    vi.restoreAllMocks();
    root.removeAttribute('data-tint');
    root.removeAttribute('style');
  });

  it('lends the hues of a technology to the site, which keeps them once the key is let go', (): void => {
    const service: SiteTintService = TestBed.inject(SiteTintService);
    expect(service.tech()).toBeNull();
    expect(service.hues()).toBeNull();
    expect(read()).toEqual(['', '', '']);
    service.keep('symfony');
    expect(read()).toEqual(['symfony', 'var(--fg)', 'var(--fg)']);
    service.keep('postgresql');
    expect([service.tech(), service.kept()]).toEqual(['postgresql', 'postgresql']);
    expect(read()).toEqual(['postgresql', '#4169e1', '#4169e1']);
    service.keep(null);
    expect([service.tech(), service.kept()]).toEqual(['postgresql', null]);
    expect(read()).toEqual(['postgresql', '#4169e1', '#4169e1']);
    // The pad puts another key down by itself.
    service.lend('nestjs');
    expect([service.tech(), service.kept()]).toEqual(['nestjs', null]);
    expect(read()).toEqual(['nestjs', '#e0234e', '#e0234e']);
  });

  it('draws one of the technologies that have a key and a hue, then leaves the choice to the reader', (): void => {
    const random: Mock<() => number> = vi.spyOn(Math, 'random');
    const service: SiteTintService = TestBed.inject(SiteTintService);
    random.mockReturnValue(0.99);
    service.start(content('angular', 'postgres', 'sql', 'symfony'));
    expect(service.tech()).toBe('postgresql');
    expect(service.hues()).toEqual(['#4169e1', '#4169e1']);
    service.keep('angular');
    service.start(content('postgres'));
    expect(service.tech()).toBe('angular');
    service.keep(null);
    service.start(content('postgres'));
    expect([service.tech(), service.kept()]).toEqual(['angular', null]);
  });

  it('has a colour, but no key down, when the content names no technology with a logo', (): void => {
    const service: SiteTintService = TestBed.inject(SiteTintService);
    service.start(content('sql'));
    expect(huedTechs()).toContain(service.tech());
    expect(service.kept()).toBeNull();
  });

  it('draws a neutral technology when there is no other', (): void => {
    const service: SiteTintService = TestBed.inject(SiteTintService);
    service.start(content('symfony'));
    expect(service.tech()).toBe('symfony');
  });

  it('keeps in the browser the technology that the server drew', (): void => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    root.setAttribute('data-tint', 'postgresql');
    const service: SiteTintService = TestBed.inject(SiteTintService);
    service.start(content('angular', 'postgres'));
    expect(service.tech()).toBe('postgresql');
  });

  it('draws again when the page names a technology that the content no longer has', (): void => {
    root.setAttribute('data-tint', 'docker');
    const service: SiteTintService = TestBed.inject(SiteTintService);
    service.start(content('angular'));
    expect(service.tech()).toBe('angular');
  });

  it('has a colour without the content, then takes the one of a main technology', (): void => {
    const random: Mock<() => number> = vi.spyOn(Math, 'random').mockReturnValue(0);
    const service: SiteTintService = TestBed.inject(SiteTintService);
    service.start(null);
    const [first]: readonly string[] = huedTechs();
    expect([service.tech(), service.kept()]).toEqual([first, null]);
    random.mockReturnValue(0.99);
    service.start(null);
    expect(service.tech()).toBe(first);
    service.start(content('angular'));
    expect([service.tech(), service.kept()]).toEqual(['angular', 'angular']);
  });
});
