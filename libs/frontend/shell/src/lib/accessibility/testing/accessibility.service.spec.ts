import { TestBed } from '@angular/core/testing';
import { MotionService } from '@vfortin/ui';
import { AccessibilityService } from '@internal/web-shell/lib/accessibility/accessibility.service';
import { ACCESSIBILITY_STORAGE_KEY } from '@internal/web-shell/lib/accessibility/constants/accessibility.constants';

describe('AccessibilityService', (): void => {
  const root: HTMLElement = document.documentElement;
  let contrast: EventTarget & { matches: boolean };

  beforeEach((): void => {
    contrast = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal('matchMedia', (query: string): object =>
      query.includes('contrast') ? contrast : { matches: false, addEventListener: vi.fn() },
    );
  });

  afterEach((): void => {
    localStorage.clear();
    for (const { name } of Array.from(root.attributes)) {
      if (name.startsWith('data-')) root.removeAttribute(name);
    }
    vi.unstubAllGlobals();
  });

  it('applies a setting at once, and saves it', (): void => {
    const service: AccessibilityService = TestBed.inject(AccessibilityService);
    service.set('text', '150');
    service.set('links', 'underlined');
    service.set('motion', 'less');
    TestBed.tick();
    expect(root.dataset).toMatchObject({ text: '150', links: 'underlined', motion: 'less' });
    expect(TestBed.inject(MotionService).less()).toBe(true);
    expect(JSON.parse(localStorage.getItem(ACCESSIBILITY_STORAGE_KEY) ?? '')).toEqual({
      text: '150',
      links: 'underlined',
      motion: 'less',
    });
    service.set('text', null);
    TestBed.tick();
    expect(root.hasAttribute('data-text')).toBe(false);
    expect(service.settings()).toEqual({ links: 'underlined', motion: 'less' });
  });

  it('starts from what was saved, without the values that it does not know', (): void => {
    localStorage.setItem(
      ACCESSIBILITY_STORAGE_KEY,
      JSON.stringify({ spacing: 'wide', text: '900', theme: 'x', motion: 'less' }),
    );
    const service: AccessibilityService = TestBed.inject(AccessibilityService);
    TestBed.tick();
    expect(service.settings()).toEqual({ spacing: 'wide', motion: 'less' });
    expect(root.dataset['spacing']).toBe('wide');
    expect(root.hasAttribute('data-text')).toBe(false);
  });

  it('forgets everything on a reset, but not what the device asks for', (): void => {
    const service: AccessibilityService = TestBed.inject(AccessibilityService);
    service.set('contrast', 'more');
    service.set('motion', 'less');
    contrast.dispatchEvent(Object.assign(new Event('change'), { matches: true }));
    service.reset();
    TestBed.tick();
    expect(service.changed()).toBe(false);
    expect(localStorage.getItem(ACCESSIBILITY_STORAGE_KEY)).toBeNull();
    expect(root.hasAttribute('data-motion')).toBe(false);
    expect(root.dataset['contrast']).toBe('more');
  });

  it('survives a storage that is broken or refused', (): void => {
    localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, 'null');
    expect(TestBed.inject(AccessibilityService).settings()).toEqual({});
    TestBed.resetTestingModule();
    localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, '{broken');
    const service: AccessibilityService = TestBed.inject(AccessibilityService);
    const refuse: ReturnType<typeof vi.spyOn> = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation((): void => {
        throw new Error('refused');
      });
    service.set('focus', 'strong');
    TestBed.tick();
    expect(root.dataset['focus']).toBe('strong');
    refuse.mockRestore();
  });
});
