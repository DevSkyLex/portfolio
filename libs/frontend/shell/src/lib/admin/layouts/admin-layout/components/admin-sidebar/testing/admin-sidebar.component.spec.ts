import { ChangeDetectionStrategy, Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AdminSidebarComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/components/admin-sidebar/admin-sidebar.component';
import { ADMIN_LINK_GROUPS } from '@internal/web-shell/lib/admin/layouts/admin-layout/constants/admin-links.constants';

/**
 * Component PageComponent
 * @class PageComponent
 *
 * @description
 * Empty routed page: only the current address matters to the sidebar.
 */
@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class PageComponent {}

/**
 * Function render
 *
 * @description
 * Renders the sidebar on an admin address, as the layout's panel or side sheet does.
 *
 * @param {Readonly<Record<string, unknown>>} inputs - Inputs beside the sections and the site link.
 * @param {string} url - Current address.
 *
 * @returns Fixture and host element.
 */
async function render(
  inputs: Readonly<Record<string, unknown>> = {},
  url: string = '/admin/articles',
): Promise<{ fixture: ComponentFixture<AdminSidebarComponent>; root: HTMLElement }> {
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: '**', component: PageComponent }])],
  });
  await TestBed.inject<Router>(Router).navigateByUrl(url);
  const fixture: ComponentFixture<AdminSidebarComponent> =
    TestBed.createComponent(AdminSidebarComponent);
  const given: Readonly<Record<string, unknown>> = {
    groups: ADMIN_LINK_GROUPS,
    siteHref: '/fr/',
    ...inputs,
  };
  for (const [name, value] of Object.entries(given)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  return { fixture, root: fixture.nativeElement as HTMLElement };
}

/**
 * Function words
 *
 * @description
 * Text of an element as its accessible name reads it, spaces collapsed.
 *
 * @param {Element | null | undefined} element - Element to read.
 *
 * @returns {string | undefined} Text.
 */
function words(element: Element | null | undefined): string | undefined {
  return element?.textContent?.replace(/\s+/g, ' ').trim();
}

/**
 * Function tip
 *
 * @description
 * Focuses an entry, reads its tooltip, then leaves it.
 *
 * @param {ComponentFixture<AdminSidebarComponent>} fixture - Rendered sidebar.
 * @param {Element | null} element - Entry.
 *
 * @returns {Promise<string | null>} Text of the tooltip before its keycaps, `null` without one.
 */
async function tip(
  fixture: ComponentFixture<AdminSidebarComponent>,
  element: Element | null,
): Promise<string | null> {
  element?.dispatchEvent(new FocusEvent('focusin'));
  await fixture.whenStable();
  const text: string | null =
    document.querySelector('[role="tooltip"]')?.firstChild?.textContent?.trim() ?? null;
  element?.dispatchEvent(new FocusEvent('focusout'));
  await fixture.whenStable();
  return text;
}

describe('AdminSidebarComponent', (): void => {
  it('names its navigation and each titled group, and marks the current section only', async (): Promise<void> => {
    const { root } = await render();
    const nav: HTMLElement | null = root.querySelector('nav');
    expect(nav?.getAttribute('aria-label')).toBe('Administration');
    const groups: HTMLElement[] = [...(nav?.querySelectorAll<HTMLElement>('[role="group"]') ?? [])];
    expect(
      groups.map((group): string | undefined => {
        const id: string | null = group.getAttribute('aria-labelledby');
        return id ? words(root.querySelector(`#${id}`)) : undefined;
      }),
    ).toEqual([undefined, 'Contenu', 'Réglages']);
    expect(groups.map((group): number => group.querySelectorAll('ul > li > a').length)).toEqual([
      2, 5, 6,
    ]);
    expect([...root.querySelectorAll('a[aria-current="page"]')].map(words)).toEqual(['Articles']);
    // Every entry has a decorative icon.
    for (const entry of root.querySelectorAll('nav a')) {
      expect(entry.querySelector('ng-icon')?.getAttribute('aria-hidden')).toBe('true');
    }
  });

  it('moves the current page with the address', async (): Promise<void> => {
    const { fixture, root } = await render();
    await TestBed.inject<Router>(Router).navigateByUrl('/admin/faq');
    await fixture.whenStable();
    expect([...root.querySelectorAll('a[aria-current="page"]')].map(words)).toEqual(['FAQ']);
  });

  it('puts the unread count in the name of the messages entry, its figure hidden and capped', async (): Promise<void> => {
    const { fixture, root } = await render({ unread: 2 });
    const entry: HTMLElement | null = root.querySelector('a[href="/admin/messages"]');
    const badge = (): HTMLElement | null =>
      root.querySelector<HTMLElement>('[data-slot="sidebar-menu-badge"]');
    expect(words(entry)).toBe('Messages 2 non lus');
    expect(words(badge())).toBe('2');
    expect(badge()?.getAttribute('aria-hidden')).toBe('true');
    expect(entry?.parentElement?.contains(badge())).toBe(true);
    // On its entry only.
    expect(root.querySelectorAll('[data-slot="sidebar-menu-badge"]')).toHaveLength(1);

    fixture.componentRef.setInput('unread', 1);
    await fixture.whenStable();
    expect(words(entry)).toBe('Messages 1 non lu');

    fixture.componentRef.setInput('unread', 140);
    await fixture.whenStable();
    expect(words(entry)).toBe('Messages 140 non lus');
    expect(words(badge())).toBe('99+');

    fixture.componentRef.setInput('unread', 0);
    await fixture.whenStable();
    expect(words(entry)).toBe('Messages');
    expect(badge()).toBeNull();
    expect(root.querySelector('[data-slot="sidebar-unread-dot"]')).toBeNull();
  });

  it('asks for the palette from a field-like search entry that announces its shortcut', async (): Promise<void> => {
    const { fixture, root } = await render();
    let requests: number = 0;
    fixture.componentInstance.searchRequested.subscribe((): void => {
      requests += 1;
    });
    const search: HTMLButtonElement | undefined = [
      ...root.querySelectorAll<HTMLButtonElement>('[data-slot="sidebar-content"] button'),
    ].find((button) => button.textContent?.includes('Rechercher'));
    expect(search?.getAttribute('aria-keyshortcuts')).toBe('Control+K');
    expect(search?.classList).toContain('bg-surface-field');
    // The caps are for the eyes: the name stays « Rechercher ».
    const caps: HTMLElement | null | undefined = search?.querySelector('kbd');
    expect(words(caps)).toBe('Ctrl K');
    expect(caps?.getAttribute('aria-hidden')).toBe('true');
    search?.click();
    expect(requests).toBe(1);
  });

  it('opens the public site of the build in a new tab, outside the navigation', async (): Promise<void> => {
    const { root } = await render({ siteHref: '/en/' });
    const link: HTMLAnchorElement | null = root.querySelector('a[target="_blank"]');
    expect(words(link)).toBe('Voir le site');
    expect(link?.getAttribute('href')).toBe('/en/');
    expect(link?.getAttribute('rel')).toBe('noopener');
    expect(link?.closest('nav')).toBeNull();
    expect(link?.closest('[data-slot="sidebar-footer"]')).not.toBeNull();
  });

  it('scrolls the sections between a head and a foot that stay in place', async (): Promise<void> => {
    const { root } = await render();
    const content: HTMLElement | null = root.querySelector('[data-slot="sidebar-content"]');
    for (const name of ['min-h-0', 'flex-1', 'overflow-y-auto']) {
      expect(content?.classList).toContain(name);
    }
    // In the rail too, on a low window.
    expect(content?.className).not.toContain('overflow-hidden');
    expect(content?.querySelector('nav')).not.toBeNull();
    expect(content?.querySelector('[data-slot="sidebar-header"]')).toBeNull();
    expect(content?.querySelector('a[target="_blank"]')).toBeNull();
    // As high as the bar of the page, one hairline across both.
    const header: HTMLElement | null = root.querySelector('[data-slot="sidebar-header"]');
    expect(header?.classList).toContain('h-14');
    expect(header?.classList).toContain('border-b');
  });

  it('names every icon of the rail in a tooltip beside it, and none once expanded', async (): Promise<void> => {
    const { fixture, root } = await render({ rail: true, unread: 3 });
    const entries: Readonly<Record<string, string>> = {
      '[data-slot="sidebar-header"] button': 'Valentin Fortin',
      '[data-slot="sidebar-content"] button': 'Rechercher',
      'a[href="/admin/articles"]': 'Articles',
      'a[href="/admin/messages"]': 'Messages',
      'a[target="_blank"]': 'Voir le site',
    };
    for (const [selector, name] of Object.entries(entries)) {
      const element: Element | null = root.querySelector(selector);
      expect(await tip(fixture, element)).toBe(name);
      // The label stays in the entry: it is its accessible name.
      expect(element?.textContent).toContain(name);
    }
    // The dot on the corner of the icon stands for the hidden figure.
    const dot: HTMLElement | null = root.querySelector('[data-slot="sidebar-unread-dot"]');
    expect(dot?.getAttribute('aria-hidden')).toBe('true');
    expect(dot?.classList).toContain('group-data-[collapsible=icon]/sidebar:block');

    fixture.componentRef.setInput('rail', false);
    await fixture.whenStable();
    for (const selector of Object.keys(entries)) {
      expect(await tip(fixture, root.querySelector(selector))).toBeNull();
    }
  });

  it('passes on what the workspace menu asks for', async (): Promise<void> => {
    const { fixture, root } = await render();
    const asked: string[] = [];
    fixture.componentInstance.shortcutsRequested.subscribe((): void => {
      asked.push('shortcuts');
    });
    fixture.componentInstance.logoutRequested.subscribe((): void => {
      asked.push('logout');
    });
    for (const label of ['Raccourcis clavier', 'Se déconnecter']) {
      root.querySelector<HTMLButtonElement>('[data-slot="sidebar-header"] button')?.click();
      await fixture.whenStable();
      [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')]
        .find((item) => item.textContent?.includes(label))
        ?.click();
      await fixture.whenStable();
    }
    expect(asked).toEqual(['shortcuts', 'logout']);
  });
});
