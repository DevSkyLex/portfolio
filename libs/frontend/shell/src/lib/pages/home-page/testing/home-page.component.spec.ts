import { provideHttpClient } from '@angular/common/http';
import { LOCALE_ID } from '@angular/core';
import {
  DeferBlockBehavior,
  DeferBlockState,
  TestBed,
  type ComponentFixture,
  type DeferBlockFixture,
} from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideContentSnapshots } from '@vfortin/content-web-data-access';
import { HomePageComponent } from '@internal/web-shell/lib/pages/home-page/home-page.component';

/**
 * Constant snapshot
 *
 * @description
 * French snapshot without any collection: the page holds its hero and its contact.
 */
const snapshot: Record<string, unknown> = {
  locale: 'fr',
  revision: 1,
  profile: { heroIntro: '', aboutStatement: '', aboutLead: '', facts: [] },
  projects: [],
  timeline: [],
  skills: [],
  legal: {
    notice: {
      updatedOn: '2026-11-02',
      document: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
    privacy: {
      updatedOn: '2026-11-02',
      document: { type: 'doc', content: [{ type: 'paragraph' }] },
    },
  },
};

describe('HomePageComponent', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks();
  });

  it('keeps the height of the placeholder until the contact is laid out', async (): Promise<void> => {
    // jsdom lays nothing out: the height is the moment the browser would have measured the contact.
    const height: ReturnType<typeof vi.spyOn> = vi
      .spyOn(HTMLElement.prototype, 'offsetHeight', 'get')
      .mockReturnValue(0);
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: LOCALE_ID, useValue: 'fr' },
        provideContentSnapshots({ fr: snapshot, en: { ...snapshot, locale: 'en' } }),
      ],
    });
    const fixture: ComponentFixture<HomePageComponent> = TestBed.createComponent(HomePageComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const end: HTMLElement | null | undefined = root.querySelector('#contact')?.parentElement;
    expect(end?.className).toBe('min-h-screen');

    height.mockReturnValue(636);
    const [contact]: DeferBlockFixture[] = await fixture.getDeferBlocks();
    await contact?.render(DeferBlockState.Complete);
    await fixture.whenStable();
    expect(end?.querySelector('contact-section')).not.toBeNull();
    expect(end?.className).toBe('');
  });
});
