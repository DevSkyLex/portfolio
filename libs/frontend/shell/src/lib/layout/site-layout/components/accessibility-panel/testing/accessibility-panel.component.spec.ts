import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { SiteLinksService } from '@vfortin/content-web-data-access';
import { AccessibilityService } from '@internal/web-shell/lib/accessibility/accessibility.service';
import { AccessibilityPanelComponent } from '@internal/web-shell/lib/layout/site-layout/components/accessibility-panel/accessibility-panel.component';

describe('AccessibilityPanelComponent', (): void => {
  const root: HTMLElement = document.documentElement;
  let reduced: boolean;
  let fixture: ComponentFixture<AccessibilityPanelComponent>;

  beforeEach((): void => {
    reduced = false;
    vi.stubGlobal('matchMedia', (query: string): object => ({
      matches: query.includes('motion') && reduced,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  });

  afterEach((): void => {
    fixture.destroy();
    TestBed.resetTestingModule();
    localStorage.clear();
    for (const { name } of Array.from(root.attributes)) {
      if (name.startsWith('data-')) root.removeAttribute(name);
    }
    vi.unstubAllGlobals();
  });

  async function open(opener: HTMLElement | null = null): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      imports: [AccessibilityPanelComponent],
      providers: [
        {
          provide: SiteLinksService,
          useValue: { email: (): object => ({ href: 'mailto:owner@example.test' }) },
        },
      ],
    });
    TestBed.inject(AccessibilityService).open(opener);
    fixture = TestBed.createComponent(AccessibilityPanelComponent);
    await fixture.whenStable();
    const dialog: HTMLElement | null = document.querySelector('[role="dialog"]');
    if (!dialog) throw new Error('No dialog');
    return dialog;
  }

  function control(dialog: HTMLElement, name: string): HTMLButtonElement {
    const found: HTMLButtonElement | undefined = Array.from(
      dialog.querySelectorAll<HTMLButtonElement>('button'),
    ).find(
      (button: HTMLButtonElement): boolean =>
        (button.getAttribute('aria-label') ?? button.textContent ?? '').trim() === name,
    );
    if (!found) throw new Error(`No control "${name}"`);
    return found;
  }

  it('opens with its first request, and applies each setting at once', async (): Promise<void> => {
    const dialog: HTMLElement = await open();
    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy();
    control(dialog, 'Réduire les animations').click();
    control(dialog, 'Très grande').click();
    control(dialog, 'Clair').click();
    await fixture.whenStable();
    expect(root.dataset).toMatchObject({ motion: 'less', text: '150', theme: 'light' });
    expect(control(dialog, 'Réduire les animations').getAttribute('aria-checked')).toBe('true');
  });

  it('goes back to the design in one press, and says it', async (): Promise<void> => {
    const dialog: HTMLElement = await open();
    const notice: HTMLElement | null = dialog.querySelector('[role="status"]');
    expect(notice?.textContent).toBe('');
    control(dialog, 'Souligner les liens').click();
    control(dialog, 'Clair').click();
    await fixture.whenStable();
    control(dialog, 'Rétablir les réglages par défaut').click();
    await fixture.whenStable();
    expect(root.hasAttribute('data-links')).toBe(false);
    expect(root.dataset['theme']).toBe('dark');
    expect(control(dialog, 'Souligner les liens').getAttribute('aria-checked')).toBe('false');
    expect(notice?.textContent).toBe('Réglages par défaut rétablis.');
    // No longer true with the next change, and said again by the next press.
    control(dialog, 'Souligner les liens').click();
    await fixture.whenStable();
    expect(notice?.textContent).toBe('');
    control(dialog, 'Rétablir les réglages par défaut').click();
    await fixture.whenStable();
    expect(notice?.textContent).toBe('Réglages par défaut rétablis.');
  });

  it('shows on, and keeps, what the device already asks for', async (): Promise<void> => {
    reduced = true;
    const dialog: HTMLElement = await open();
    const motion: HTMLButtonElement = control(dialog, 'Réduire les animations');
    expect(motion.getAttribute('aria-checked')).toBe('true');
    expect(motion.disabled).toBe(true);
    expect(dialog.textContent).toContain('Votre appareil le demande déjà.');
  });

  it('opens again when it is asked for once more', async (): Promise<void> => {
    const dialog: HTMLElement = await open();
    control(dialog, 'Fermer').click();
    await vi.waitFor((): void => expect(document.querySelector('[role="dialog"]')).toBeNull());
    TestBed.inject(AccessibilityService).open();
    await fixture.whenStable();
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it('gives the focus to the button that opened it, which Safari does not focus', async (): Promise<void> => {
    const opener: HTMLButtonElement = document.createElement('button');
    vi.spyOn(opener, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    document.body.append(opener);
    const dialog: HTMLElement = await open(opener);
    control(dialog, 'Fermer').click();
    await vi.waitFor((): void => expect(document.activeElement).toBe(opener));
    opener.remove();
  });
});
