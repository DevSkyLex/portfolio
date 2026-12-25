import type { Mock } from 'vitest';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SiteTintService } from '@vfortin/content-web-feature';
import { siteTintGuard } from '@internal/web-shell/lib/http/guards/site-tint/site-tint.guard';
import { provideWebShell } from '@internal/web-shell/lib/provide-web-shell';

const DOC: { readonly type: 'doc'; readonly content: readonly object[] } = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

/** Snapshot whose technologies are Angular and NestJS. */
const snapshot: Record<string, unknown> = {
  locale: 'fr',
  revision: 1,
  profile: { heroIntro: 'Intro.', aboutStatement: 'Phrase.', aboutLead: 'Lead.', facts: [] },
  projects: [],
  timeline: [],
  skills: [
    {
      id: 'web',
      domain: 'Web',
      techs: [
        { key: 'angular', language: null },
        { key: 'nestjs', language: null },
      ],
      usage: '',
    },
  ],
  legal: {
    notice: { updatedOn: '2026-11-02', document: DOC },
    privacy: { updatedOn: '2026-11-02', document: DOC },
  },
};

describe('siteTintGuard', (): void => {
  afterEach((): void => {
    document.documentElement.removeAttribute('data-tint');
    document.documentElement.removeAttribute('style');
  });

  it('gives a page its colour without asking for the content that it does not have', (): void => {
    const load: Mock<() => Promise<never>> = vi.fn((): Promise<never> =>
      Promise.reject(new Error('Unavailable')),
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'fr' },
        provideWebShell({ contentSnapshot: load }),
      ],
    });
    const passed: unknown = TestBed.runInInjectionContext((): unknown =>
      siteTintGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot),
    );
    expect(passed).toBe(true);
    expect(TestBed.inject(SiteTintService).tech()).not.toBeNull();
    expect(load).not.toHaveBeenCalled();
  });

  it('takes the colour from the content as soon as it is there, without another page load', async (): Promise<void> => {
    const load: Mock<() => Promise<Record<string, unknown>>> = vi
      .fn<() => Promise<Record<string, unknown>>>()
      .mockRejectedValueOnce(new Error('Unavailable'))
      .mockResolvedValue(snapshot);
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'fr' },
        provideWebShell({ contentSnapshot: load }),
      ],
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/error/503');
    const tint: SiteTintService = TestBed.inject(SiteTintService);
    expect(tint.tech()).not.toBeNull();
    expect(tint.kept()).toBeNull();
    await harness.navigateByUrl('/');
    expect(['angular', 'nestjs']).toContain(tint.kept());
    expect(tint.tech()).toBe(tint.kept());
  });

  it('leaves the pages to answer for a content that cannot be read', async (): Promise<void> => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'fr' },
        provideWebShell({
          contentSnapshot: (): Promise<Record<string, unknown>> =>
            Promise.resolve({ ...snapshot, profile: undefined }),
        }),
      ],
    });
    const harness: RouterTestingHarness = await RouterTestingHarness.create('/unknown');
    expect(harness.routeNativeElement?.ownerDocument.querySelector('h1')?.textContent).toContain(
      'Page introuvable',
    );
    expect(TestBed.inject(SiteTintService).tech()).not.toBeNull();
  });
});
