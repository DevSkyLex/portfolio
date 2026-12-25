import type { MockInstance } from 'vitest';
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, LOCALE_ID } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AdminWorkspaceMenuComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/components/admin-workspace-menu/admin-workspace-menu.component';
import { ThemeService } from '@internal/web-shell/lib/theme/theme.service';

/**
 * Component PageComponent
 * @class PageComponent
 *
 * @description
 * Empty routed page: only the current address matters to the language switch.
 */
@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class PageComponent {}

/**
 * Function watchNavigation
 *
 * @description
 * Gives the menu a document whose `location.assign` is recorded (jsdom's own is not configurable) and
 * otherwise forwards to the real document, its methods bound to it.
 *
 * @returns {string[]} Addresses the menu loaded, in order.
 */
function watchNavigation(): string[] {
  const loaded: string[] = [];
  const location: Pick<Location, 'assign'> = {
    assign: (url: string | URL): void => {
      loaded.push(String(url));
    },
  };
  const proxy: Document = new Proxy<Document>(document, {
    get: (target: Document, property: string | symbol): unknown => {
      if (property === 'location') return location;
      const value: unknown = Reflect.get(target, property);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
  TestBed.overrideComponent(AdminWorkspaceMenuComponent, {
    add: { providers: [{ provide: DOCUMENT, useValue: proxy }] },
  });
  return loaded;
}

/**
 * Function render
 *
 * @description
 * Renders the head of the sidebar on an admin address, in the given build language.
 *
 * @param {'fr' | 'en'} locale - Language of the build.
 * @param {string} url - Current address.
 *
 * @returns Fixture and trigger of the menu.
 */
async function render(
  locale: 'fr' | 'en' = 'fr',
  url: string = '/admin/articles',
): Promise<{
  fixture: ComponentFixture<AdminWorkspaceMenuComponent>;
  trigger: HTMLButtonElement;
}> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: '**', component: PageComponent }]),
      { provide: LOCALE_ID, useValue: locale },
    ],
  });
  await TestBed.inject<Router>(Router).navigateByUrl(url);
  const fixture: ComponentFixture<AdminWorkspaceMenuComponent> = TestBed.createComponent(
    AdminWorkspaceMenuComponent,
  );
  await fixture.whenStable();
  const trigger: HTMLButtonElement = (fixture.nativeElement as HTMLElement).querySelector(
    'button',
  ) as HTMLButtonElement;
  return { fixture, trigger };
}

/**
 * Function open
 *
 * @description
 * Opens the menu and returns it.
 *
 * @param {ComponentFixture<AdminWorkspaceMenuComponent>} fixture - Rendered head.
 * @param {HTMLButtonElement} trigger - Trigger of the menu.
 *
 * @returns {Promise<HTMLElement>} Menu panel.
 */
async function open(
  fixture: ComponentFixture<AdminWorkspaceMenuComponent>,
  trigger: HTMLButtonElement,
): Promise<HTMLElement> {
  trigger.click();
  await fixture.whenStable();
  return document.querySelector<HTMLElement>('[role="menu"]') as HTMLElement;
}

/**
 * Function item
 *
 * @description
 * Finds an entry of the open menu by its text.
 *
 * @param {HTMLElement} menu - Menu panel.
 * @param {string} text - Text of the entry.
 *
 * @returns {HTMLElement | undefined} The entry.
 */
function item(menu: HTMLElement, text: string): HTMLElement | undefined {
  return [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((entry) =>
    entry.textContent?.includes(text),
  );
}

/**
 * Function group
 *
 * @description
 * Finds the radio group of the menu named by a title.
 *
 * @param {HTMLElement} menu - Menu panel.
 * @param {string} name - Title of the group.
 *
 * @returns {HTMLElement[]} Radio items of the group.
 */
function group(menu: HTMLElement, name: string): HTMLElement[] {
  const found: HTMLElement | undefined = [...menu.querySelectorAll<HTMLElement>('[role="group"]')]
    .filter((element) => element.hasAttribute('aria-labelledby'))
    .find(
      (element) =>
        document.getElementById(element.getAttribute('aria-labelledby') ?? '')?.textContent ===
        name,
    );
  return [...(found?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
}

describe('AdminWorkspaceMenuComponent', (): void => {
  afterEach((): void => {
    TestBed.resetTestingModule();
    document.querySelector('.cdk-overlay-container')?.remove();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('is a menu button named after the site, its mark and chevron left out of the name', async (): Promise<void> => {
    const { fixture, trigger } = await render();
    expect(trigger.textContent?.trim()).toBe('Valentin Fortin');
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.querySelector('app-site-logo')?.getAttribute('aria-hidden')).toBe('true');
    expect(trigger.querySelector('ng-icon')?.closest('[aria-hidden="true"]')).not.toBeNull();

    await open(fixture, trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('shows the name in a tooltip only in the rail', async (): Promise<void> => {
    const { fixture, trigger } = await render();
    const tip = async (): Promise<string | null> => {
      trigger.dispatchEvent(new FocusEvent('focusin'));
      await fixture.whenStable();
      const text: string | null =
        document.querySelector('[role="tooltip"]')?.textContent?.trim() ?? null;
      trigger.dispatchEvent(new FocusEvent('focusout'));
      await fixture.whenStable();
      return text;
    };
    expect(await tip()).toBeNull();
    fixture.componentRef.setInput('rail', true);
    await fixture.whenStable();
    expect(await tip()).toBe('Valentin Fortin');
  });

  it('checks the current theme and applies another one from the trigger', async (): Promise<void> => {
    const { fixture, trigger } = await render();
    const set: MockInstance<ThemeService['set']> = vi
      .spyOn(TestBed.inject<ThemeService>(ThemeService), 'set')
      .mockImplementation((): void => undefined);
    const menu: HTMLElement = await open(fixture, trigger);
    const themes: HTMLElement[] = group(menu, 'Thème');
    expect(themes.map((entry) => entry.textContent?.trim())).toEqual([
      'Système',
      'Sombre',
      'Clair',
    ]);
    // Dark is the preference of a viewer who chose none.
    expect(themes.map((entry) => entry.getAttribute('aria-checked'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    themes[2]?.click();
    await fixture.whenStable();
    expect(set).toHaveBeenCalledExactlyOnceWith('light', trigger);
  });

  it('offers the languages in their own language, without a flag, the build one checked', async (): Promise<void> => {
    const { fixture, trigger } = await render();
    const languages: HTMLElement[] = group(await open(fixture, trigger), 'Langue');
    expect(languages.map((entry) => entry.textContent?.trim())).toEqual(['Français', 'English']);
    expect(languages.map((entry) => entry.getAttribute('lang'))).toEqual(['fr', 'en']);
    expect(languages.map((entry) => entry.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    // The only icon is the check of the current choice.
    expect(
      languages.every((entry) =>
        [...entry.querySelectorAll('ng-icon')].every(
          (icon) => icon.closest('ui-dropdown-menu-item-indicator') !== null,
        ),
      ),
    ).toBe(true);
  });

  it('loads the same admin address from the English build, and nothing for the current one', async (): Promise<void> => {
    const loaded: string[] = watchNavigation();
    const { fixture, trigger } = await render('fr', '/admin/articles?statut=publie');
    group(await open(fixture, trigger), 'Langue')[0]?.click();
    await fixture.whenStable();
    expect(loaded).toEqual([]);

    group(await open(fixture, trigger), 'Langue')[1]?.click();
    await fixture.whenStable();
    expect(loaded).toEqual(['/en/admin/articles?statut=publie']);
  });

  it('goes back to the French build from the English one', async (): Promise<void> => {
    const loaded: string[] = watchNavigation();
    const { fixture, trigger } = await render('en', '/admin/messages');
    const languages: HTMLElement[] = group(await open(fixture, trigger), 'Langue');
    expect(languages.map((entry) => entry.getAttribute('aria-checked'))).toEqual(['false', 'true']);
    languages[0]?.click();
    await fixture.whenStable();
    expect(loaded).toEqual(['/fr/admin/messages']);
  });

  it('asks for the keyboard shortcuts, shown with their key, and for the logout', async (): Promise<void> => {
    const { fixture, trigger } = await render();
    const asked: string[] = [];
    fixture.componentInstance.shortcutsRequested.subscribe((): void => {
      asked.push('shortcuts');
    });
    fixture.componentInstance.logoutRequested.subscribe((): void => {
      asked.push('logout');
    });
    let menu: HTMLElement = await open(fixture, trigger);
    const shortcuts: HTMLElement | undefined = item(menu, 'Raccourcis clavier');
    expect(shortcuts?.querySelector('[data-slot="dropdown-menu-shortcut"]')?.textContent).toBe('?');
    shortcuts?.click();
    await fixture.whenStable();
    expect(document.querySelector('[role="menu"]')).toBeNull();

    menu = await open(fixture, trigger);
    expect(item(menu, 'Se déconnecter')?.textContent?.trim()).toBe('Se déconnecter');
    item(menu, 'Se déconnecter')?.click();
    await fixture.whenStable();
    expect(asked).toEqual(['shortcuts', 'logout']);
  });
});
