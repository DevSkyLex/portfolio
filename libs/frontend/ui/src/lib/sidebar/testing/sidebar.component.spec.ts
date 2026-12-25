import { BreakpointObserver, type BreakpointState } from '@angular/cdk/layout';
import { type WritableSignal, Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import {
  SidebarComponent,
  SidebarTriggerComponent,
} from '@internal/ui/lib/sidebar/sidebar.component';
import {
  SidebarContentDirective,
  SidebarGroupDirective,
  SidebarGroupLabelDirective,
  SidebarInsetDirective,
  SidebarMenuBadgeDirective,
  SidebarMenuButtonDirective,
  SidebarMenuDirective,
  SidebarMenuItemDirective,
  SidebarProviderDirective,
  SidebarRailDirective,
} from '@internal/ui/lib/sidebar/sidebar.directive';

/**
 * Component HostComponent
 * @class HostComponent
 *
 * @description
 * Renders sidebar navigation, controls and main content around a writable desktop open state.
 */
@Component({
  imports: [
    SidebarProviderDirective,
    SidebarComponent,
    SidebarTriggerComponent,
    SidebarRailDirective,
    SidebarContentDirective,
    SidebarGroupDirective,
    SidebarGroupLabelDirective,
    SidebarMenuDirective,
    SidebarMenuItemDirective,
    SidebarMenuButtonDirective,
    SidebarMenuBadgeDirective,
    SidebarInsetDirective,
  ],
  template: `<div uiSidebarProvider [(open)]="open">
    <ui-sidebar collapsible="icon">
      <div uiSidebarContent>
        <div uiSidebarGroup aria-labelledby="nav-label">
          <div id="nav-label" uiSidebarGroupLabel>Navigation</div>
          <ul uiSidebarMenu>
            <li uiSidebarMenuItem>
              <a uiSidebarMenuButton href="/inbox" isActive><span>Inbox</span></a>
              <span uiSidebarMenuBadge>4</span>
            </li>
            <li uiSidebarMenuItem>
              <a uiSidebarMenuButton href="/drafts"><span>Drafts</span></a>
            </li>
          </ul>
        </div>
      </div>
      <button uiSidebarRail aria-label="Replier"></button>
    </ui-sidebar>
    <main uiSidebarInset><ui-sidebar-trigger /></main>
  </div>`,
})
class HostComponent {
  // #region Properties
  /**
   * Property open
   * @readonly
   *
   * @description
   * Desktop expanded state bound to the sidebar provider in the fixture.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly open: WritableSignal<boolean> = signal<boolean>(true);
  // #endregion
}

/**
 * Function breakpoints
 *
 * @description
 * Provides a controlled CDK breakpoint observer state for desktop or mobile sidebar behavior.
 *
 * @param {boolean} matches - Whether the fixture should use the mobile drawer breakpoint.
 * @returns Provider definition for the controlled breakpoint observer.
 */
function breakpoints(matches: boolean): {
  provide: typeof BreakpointObserver;
  useValue: {
    observe: () => {
      subscribe: (observer: { next: (value: BreakpointState) => void }) => {
        unsubscribe: () => undefined;
      };
    };
  };
} {
  const state: BreakpointState = { matches, breakpoints: {} };
  return {
    provide: BreakpointObserver,
    useValue: {
      observe: (): {
        subscribe: (observer: { next: (value: BreakpointState) => void }) => {
          unsubscribe: () => undefined;
        };
      } => ({
        subscribe: (observer: {
          next: (value: BreakpointState) => void;
        }): { unsubscribe: () => undefined } => {
          observer.next(state);
          return { unsubscribe: (): undefined => undefined };
        },
      }),
    },
  };
}

/**
 * Function setup
 *
 * @description
 * Configures the requested viewport mode, stabilizes the fixture and returns its sidebar controls.
 *
 * @param {boolean} mobile - Whether the controlled breakpoint should select mobile behavior.
 * @returns Fixture, sidebar elements and component instance used by the specs.
 */
async function setup(mobile: boolean): Promise<{
  fixture: ComponentFixture<HostComponent>;
  element: HTMLElement;
  sidebar: HTMLElement;
  trigger: HTMLButtonElement;
  host: HostComponent;
}> {
  TestBed.configureTestingModule({ providers: [breakpoints(mobile)] });
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  await fixture.whenStable();
  const element: HTMLElement = fixture.nativeElement;
  const sidebar: HTMLElement = element.querySelector('ui-sidebar') as HTMLElement;
  const trigger: HTMLButtonElement = element.querySelector(
    'ui-sidebar-trigger button',
  ) as HTMLButtonElement;
  return { fixture, element, sidebar, trigger, host: fixture.componentInstance };
}

describe('Sidebar (desktop)', (): void => {
  it('collapses to icons from the trigger, the rail and Ctrl+B', async (): Promise<void> => {
    const { fixture, element, sidebar, trigger, host } = await setup(false);
    const container: Element | null = element.querySelector(
      `#${trigger.getAttribute('aria-controls')}`,
    );
    expect(container?.textContent).toContain('Inbox');
    expect(sidebar.getAttribute('data-state')).toBe('expanded');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(trigger.getAttribute('aria-label')).toBe('Réduire la barre latérale');
    expect(trigger.getAttribute('aria-keyshortcuts')).toBe('Control+B');

    trigger.click();
    await fixture.whenStable();
    expect(host.open()).toBe(false);
    expect(sidebar.getAttribute('data-state')).toBe('collapsed');
    expect(sidebar.getAttribute('data-collapsible')).toBe('icon');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-label')).toBe('Déployer la barre latérale');

    (element.querySelector('[uiSidebarRail]') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(host.open()).toBe(true);

    const shortcut: KeyboardEvent = new KeyboardEvent('keydown', {
      key: 'b',
      ctrlKey: true,
      cancelable: true,
    });
    document.dispatchEvent(shortcut);
    await fixture.whenStable();
    expect(shortcut.defaultPrevented).toBe(true);
    expect(host.open()).toBe(false);
  });

  it('marks the active menu entry as the current page', async (): Promise<void> => {
    const { element } = await setup(false);
    const [inbox, drafts] = Array.from(element.querySelectorAll('a[uiSidebarMenuButton]'));
    expect(inbox?.getAttribute('aria-current')).toBe('page');
    expect(inbox?.hasAttribute('data-active')).toBe(true);
    expect(drafts?.hasAttribute('aria-current')).toBe(false);
  });
});

/**
 * Component EntriesComponent
 * @class EntriesComponent
 *
 * @description
 * Menu buttons of every surface and size.
 */
@Component({
  imports: [SidebarMenuButtonDirective],
  template: `<button uiSidebarMenuButton id="plain" type="button">Messages</button>
    <button uiSidebarMenuButton id="field" type="button" variant="outline">Rechercher</button>
    <button uiSidebarMenuButton id="small" type="button" size="sm">Brouillons</button>
    <button uiSidebarMenuButton id="large" type="button" size="lg">
      <span data-slot="sidebar-menu-icon">V</span><span>Valentin Fortin</span>
    </button>`,
})
class EntriesComponent {}

describe('SidebarMenuButtonDirective', (): void => {
  /**
   * Function entries
   *
   * @description
   * Renders the entries and finds one by its id.
   *
   * @returns {Promise<(id: string) => HTMLElement>} Finder of an entry.
   */
  async function entries(): Promise<(id: string) => HTMLElement> {
    const fixture: ComponentFixture<EntriesComponent> = TestBed.createComponent(EntriesComponent);
    await fixture.whenStable();
    return (id: string): HTMLElement =>
      (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${id}`) as HTMLElement;
  }

  it('draws a plain entry, or a field-like one with the outline variant', async (): Promise<void> => {
    const entry: (id: string) => HTMLElement = await entries();
    expect(entry('plain').classList).toContain('border-transparent');
    expect(entry('plain').classList).not.toContain('bg-surface-field');
    for (const name of ['border-border-field', 'bg-surface-field', 'hover:border-border-hover']) {
      expect(entry('field').classList).toContain(name);
    }
    expect(entry('field').classList).not.toContain('border-transparent');
  });

  it('gives 32 px rows, 40 px under a finger, and two other sizes', async (): Promise<void> => {
    const entry: (id: string) => HTMLElement = await entries();
    expect(entry('plain').getAttribute('data-size')).toBe('md');
    expect(entry('plain').classList).toContain('h-8');
    expect(entry('plain').classList).toContain('pointer-coarse:h-10');
    expect(entry('small').classList).toContain('h-7');
    expect(entry('large').classList).toContain('h-10');
  });

  it('keeps the icon or the mark alone in the rail, the rest left to assistive technology', async (): Promise<void> => {
    const entry: (id: string) => HTMLElement = await entries();
    expect(entry('large').classList).toContain('group-data-[collapsible=icon]/sidebar:size-8!');
    expect(entry('large').classList).toContain(
      'group-data-[collapsible=icon]/sidebar:[&>:not(ng-icon,[data-slot=sidebar-menu-icon])]:sr-only',
    );
    // The hidden text stays the name.
    expect(entry('large').textContent).toContain('Valentin Fortin');
  });

  it('shows the selected and the open entry on a surface, never on a tint of the ink', async (): Promise<void> => {
    const entry: (id: string) => HTMLElement = await entries();
    expect(entry('plain').classList).toContain('data-active:bg-surface-selected');
    expect(entry('plain').classList).toContain('aria-expanded:bg-surface-hover');
    // Without the colour too: a weight, and a border where the system chooses the colours.
    expect(entry('plain').classList).toContain('data-active:font-semibold');
    expect(entry('plain').classList).toContain('forced-colors:data-active:border-[Highlight]');
  });
});

describe('Sidebar (mobile)', (): void => {
  it('opens the content in a modal drawer and closes it with Escape', async (): Promise<void> => {
    const { fixture, trigger, host } = await setup(true);
    const drawer = (): HTMLElement | null =>
      document.querySelector<HTMLElement>('.cdk-overlay-container [role="dialog"]');
    expect(drawer()).toBeNull();
    trigger.click();
    await fixture.whenStable();
    expect(host.open()).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(drawer()?.getAttribute('aria-label')).toBe('Barre latérale');
    expect(drawer()?.textContent).toContain('Inbox');

    drawer()?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }),
    );
    await fixture.whenStable();
    expect(drawer()).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
});
