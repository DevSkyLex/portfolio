import { Component, signal, type Signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter, RouterLink } from '@angular/router';
import { PAGE_HEADER_IMPORTS } from '@internal/ui/lib/page-header/constants/page-header.imports';
import type { SidebarControl } from '@internal/ui/lib/sidebar/models/sidebar/sidebar-control.interface';
import { SIDEBAR_CONTROL } from '@internal/ui/lib/sidebar/tokens/sidebar-control/sidebar-control.token';
import {
  TabsDirective,
  TabsListDirective,
  TabsTriggerDirective,
} from '@internal/ui/lib/tabs/tabs.directive';

/**
 * Constant sidebar
 *
 * @description
 * Expanded sidebar of an application layout, which the header's trigger toggles.
 *
 * @type {SidebarControl}
 */
const sidebar: SidebarControl = {
  expanded: signal<boolean>(true),
  available: signal<boolean>(true),
  controls: signal<string | null>('app-sidebar'),
  shortcut: signal<readonly string[]>([]),
  toggle: (): void => undefined,
};

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Renders a page header with its slots in a scrambled order, the back link and the tabs optional.
 */
@Component({
  imports: [
    PAGE_HEADER_IMPORTS,
    RouterLink,
    TabsDirective,
    TabsListDirective,
    TabsTriggerDirective,
  ],
  template: `
    <div uiTabs [(value)]="tab">
      <ui-page-header class="bg-surface-sunk">
        <div uiPageHeaderActions id="actions"><button type="button">Publier</button></div>
        <p uiPageHeaderMeta id="meta">version 4</p>
        <h1 uiPageHeaderTitle id="title" class="text-fg-muted">Library Trails</h1>
        @if (extras()) {
          <a uiPageHeaderBack id="back" routerLink="/articles">Articles</a>
        }
        @if (extras()) {
          <div uiPageHeaderTabs id="tabs">
            <div uiTabsList aria-label="Langue">
              <button uiTabsTrigger="fr">Français</button>
              <button uiTabsTrigger="en">Anglais</button>
            </div>
          </div>
        }
      </ui-page-header>
    </div>
  `,
})
class HostComponent {
  // #region Properties
  /**
   * Property extras
   * @readonly
   *
   * @description
   * Whether the header holds a back link and tabs, changed by the specs.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly extras: WritableSignal<boolean> = signal<boolean>(true);

  /**
   * Property tab
   * @readonly
   *
   * @description
   * Selected tab.
   *
   * @type {WritableSignal<string>}
   */
  public readonly tab: WritableSignal<string> = signal<string>('en');
  // #endregion
}

describe('PageHeaderComponent', (): void => {
  /**
   * Function render
   *
   * @description
   * Creates the host fixture, inside a layout with a sidebar or not, and waits for its first render.
   *
   * @param {SidebarControl | null} control - Sidebar of the layout, if any.
   * @returns {Promise<{ fixture: ComponentFixture<HostComponent>; header: HTMLElement }>} Fixture and header host.
   */
  const render = async (
    control: SidebarControl | null = null,
  ): Promise<{ fixture: ComponentFixture<HostComponent>; header: HTMLElement }> => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        ...(control ? [{ provide: SIDEBAR_CONTROL, useValue: control }] : []),
      ],
    });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const header: HTMLElement = fixture.nativeElement.querySelector('ui-page-header');
    return { fixture, header };
  };

  it('orders the sidebar trigger, the back link and its chevron, the heading, the actions, then the tabs', async (): Promise<void> => {
    const { fixture, header } = await render(sidebar);
    const row: Element | null = header.firstElementChild;
    const parts = (): string[] =>
      [...(row?.children ?? [])].map(
        (child: Element): string =>
          child.id || child.getAttribute('data-slot') || child.tagName.toLowerCase(),
      );
    expect(parts()).toEqual([
      'sidebar-trigger',
      'back',
      'page-header-separator',
      'page-header-heading',
      'actions',
    ]);
    expect(
      [...header.querySelectorAll('[data-slot="page-header-heading"] > *')].map(
        (child: Element): string => child.id,
      ),
    ).toEqual(['title', 'meta']);
    expect(header.lastElementChild?.id).toBe('tabs');
    expect(row?.querySelector('button')?.getAttribute('aria-label')).toBe(
      'Réduire la barre latérale',
    );

    // Without a parent list there is no chevron either.
    fixture.componentInstance.extras.set(false);
    await fixture.whenStable();
    expect(parts()).toEqual(['sidebar-trigger', 'page-header-heading', 'actions']);
    expect(header.children).toHaveLength(1);
  });

  it('draws no sidebar button outside a layout that provides one', async (): Promise<void> => {
    const { header } = await render();
    expect(header.querySelector('ui-sidebar-trigger button')).toBeNull();
  });

  it('sticks to the top as one 56 px bar with a bottom hairline', async (): Promise<void> => {
    const { header } = await render();
    expect(header.getAttribute('data-slot')).toBe('page-header');
    for (const name of ['sticky', 'top-0', 'z-20', 'border-b'])
      expect(header.classList).toContain(name);
    // The caller's surface replaces the default one.
    expect(header.classList).toContain('bg-surface-sunk');
    expect(header.classList).not.toContain('bg-surface');
    // The hairline is the 56th pixel.
    expect(header.firstElementChild?.classList).toContain('min-h-[calc(3.5rem-1px)]');
  });

  it('shows its hairline once the page has scrolled under it, and no longer at the top', async (): Promise<void> => {
    const { fixture, header } = await render();
    const scroll = async (top: number): Promise<void> => {
      vi.spyOn(window, 'scrollY', 'get').mockReturnValue(top);
      window.dispatchEvent(new Event('scroll'));
      await fixture.whenStable();
    };
    expect(header.classList).toContain('border-transparent');
    expect(header.classList).toContain('data-scrolled:border-border');
    expect(header.hasAttribute('data-scrolled')).toBe(false);
    await scroll(1);
    expect(header.hasAttribute('data-scrolled')).toBe(true);
    await scroll(0);
    expect(header.hasAttribute('data-scrolled')).toBe(false);
    vi.restoreAllMocks();
  });

  it('keeps the title and the meta on one truncated line each, the meta going under a title that leaves it no room', async (): Promise<void> => {
    const { header } = await render();
    const title: HTMLElement | null = header.querySelector('#title');
    expect(title?.getAttribute('data-slot')).toBe('page-header-title');
    expect(title?.classList).toContain('font-display');
    // Two lines of 26 and 20 px stand in the height of the bar.
    // Not `text-d3/6.5`, which would drop the weight and the letter spacing of the token.
    expect(title?.classList).toContain('text-d3');
    expect(title?.classList).toContain('leading-6.5');
    expect(title?.classList).toContain('truncate');
    expect(title?.classList).toContain('text-fg-muted');
    expect(title?.classList).not.toContain('text-fg');
    const meta: HTMLElement | null = header.querySelector('#meta');
    expect(meta?.getAttribute('data-slot')).toBe('page-header-meta');
    expect(meta?.parentElement).toBe(title?.parentElement);
    expect(meta?.parentElement?.classList).toContain('flex-wrap');
    expect(meta?.parentElement?.classList).toContain('@max-[640px]:flex-nowrap');
    expect(meta?.classList).toContain('truncate');
    expect(header.querySelector('#actions')?.getAttribute('data-slot')).toBe('page-header-actions');
  });

  it('keeps the name of the back link when a narrow page only shows its arrow', async (): Promise<void> => {
    const { header } = await render();
    const back: HTMLAnchorElement | null = header.querySelector('a#back');
    expect(back?.getAttribute('data-slot')).toBe('page-header-back');
    expect(back?.getAttribute('href')).toBe('/articles');
    expect(back?.textContent?.trim()).toBe('Articles');
    expect(back?.lastElementChild?.classList).toContain('@max-[640px]:sr-only');
    // The box of the arrow, not the icon: an ng-icon's own display wins over a utility.
    const arrow: Element | null | undefined = back?.querySelector(
      '[data-slot="page-header-back-arrow"]',
    );
    expect(arrow?.getAttribute('aria-hidden')).toBe('true');
    expect(arrow?.classList).toContain('hidden');
    expect(arrow?.classList).toContain('@max-[640px]:flex');
  });
});

describe('PageHeaderTabsDirective', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(Element.prototype, 'scrollTo');
  });

  /**
   * Function layOut
   *
   * @description
   * jsdom lays nothing out: gives the row a 200 px viewport over `content` px, and the tabs 160 px each
   * from its start, then records the scrolls.
   *
   * @param {number} content - Width of the row's content.
   * @returns {ScrollToOptions[]} Scrolls requested, in order.
   */
  const layOut = (content: number): ScrollToOptions[] => {
    const scrolls: ScrollToOptions[] = [];
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(200);
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(content);
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ): DOMRect {
      if (this.getAttribute('role') !== 'tab') return new DOMRect(0, 0, 200, 40);
      return new DOMRect(this.textContent === 'Anglais' ? 160 : 0, 0, 160, 40);
    });
    Object.defineProperty(Element.prototype, 'scrollTo', {
      configurable: true,
      value: (options: ScrollToOptions): void => {
        scrolls.push(options);
      },
    });
    return scrolls;
  };

  /**
   * Function open
   *
   * @description
   * Renders the host with its second tab selected.
   *
   * @returns {Promise<ComponentFixture<HostComponent>>} Host fixture.
   */
  const open = async (): Promise<ComponentFixture<HostComponent>> => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    return fixture;
  };

  it('scrolls sideways without a scrollbar and leaves the hairline to the bar', async (): Promise<void> => {
    const fixture: ComponentFixture<HostComponent> = await open();
    const row: HTMLElement = fixture.nativeElement.querySelector('#tabs');
    expect(row.getAttribute('data-slot')).toBe('page-header-tabs');
    for (const name of [
      'h-10',
      'min-w-0',
      'overflow-x-auto',
      '[scrollbar-width:none]!',
      '[&_[data-slot=tabs-list]]:border-b-0',
    ])
      expect(row.classList).toContain(name);
    const selected: Signal<string> = fixture.componentInstance.tab;
    expect(row.querySelector('[aria-selected="true"]')?.textContent).toBe('Anglais');
    expect(selected()).toBe('en');
  });

  it('centres the selected tab at once, then at each change', async (): Promise<void> => {
    const scrolls: ScrollToOptions[] = layOut(320);
    const fixture: ComponentFixture<HostComponent> = await open();
    // Middle of the second tab (240) over the middle of the row (100).
    expect(scrolls).toEqual([{ left: 140, behavior: 'instant' }]);

    fixture.componentInstance.tab.set('fr');
    await fixture.whenStable();
    // Mutation records are delivered in a microtask.
    await Promise.resolve();
    expect(scrolls.at(-1)).toEqual({ left: -20, behavior: 'auto' });

    const count: number = scrolls.length;
    fixture.destroy();
    expect(scrolls).toHaveLength(count);
  });

  it('does not move a row that fits', async (): Promise<void> => {
    const scrolls: ScrollToOptions[] = layOut(200);
    const fixture: ComponentFixture<HostComponent> = await open();
    fixture.componentInstance.tab.set('fr');
    await fixture.whenStable();
    await Promise.resolve();
    expect(scrolls).toEqual([]);
  });
});
