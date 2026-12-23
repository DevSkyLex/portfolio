import type { Subscription } from 'rxjs';
import { DOCUMENT } from '@angular/common';
import {
  type Signal,
  type WritableSignal,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  LOCALE_ID,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideConstruction,
  lucideMenu,
  lucideMonitor,
  lucideMoon,
  lucideSun,
  lucideX,
} from '@ng-icons/lucide';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  PageSeoService,
  SiteLinksService,
  SiteSectionsService,
} from '@vfortin/content-web-data-access';
import {
  ButtonDirective,
  MenuSelectComponent,
  MenuSelectIconDirective,
  type MenuSelectOption,
  ProfileIconComponent,
  ToastService,
  ToasterComponent,
} from '@vfortin/ui';
import {
  SPY_BOTTOM,
  SPY_TOP,
} from '@internal/web-shell/lib/layout/site-layout/constants/scroll-spy.constants';
import { SITE_DESCRIPTION } from '@internal/web-shell/lib/layout/site-layout/constants/site-description.constants';
import type { Language } from '@internal/web-shell/lib/layout/site-layout/models/language/language.type';
import { MaintenancePreviewService } from '@internal/web-shell/lib/maintenance-preview/maintenance-preview.service';
import type { NavItem } from '@internal/web-shell/lib/layout/site-layout/models/nav-item/nav-item.interface';
import { leafRoute } from '@internal/web-shell/lib/layout/site-layout/utils/leaf-route/leaf-route.utils';
import { ConsentService } from '@internal/web-shell/lib/consent/consent.service';
import { ConsentBannerComponent } from '@internal/web-shell/lib/layout/site-layout/components/consent-banner/consent-banner.component';
import { SiteLogoComponent } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/site-logo.component';
import type { ThemeMode } from '@internal/web-shell/lib/theme/models/theme-mode/theme-mode.type';
import { ThemeService } from '@internal/web-shell/lib/theme/theme.service';

/**
 * Component SiteLayoutComponent
 * @class SiteLayoutComponent
 *
 * @description
 * Provides the public site header, responsive navigation, routed content, and footer. It tracks the
 * active section; routes marked with minimal footer data fill the window, the footer at its bottom.
 * After hydration it reads the cookie choice; the consent banner is a deferred block loaded only when
 * a choice is needed or « Gérer les cookies » is used (D48), so prerendered pages never contain it.
 */
@Component({
  selector: 'app-site-layout',
  imports: [
    ButtonDirective,
    ConsentBannerComponent,
    MenuSelectComponent,
    MenuSelectIconDirective,
    NgIcon,
    ProfileIconComponent,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    SiteLogoComponent,
    ToasterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './site-layout.component.html',
  host: {
    id: 'top',
    // Page container (mockup .ob-cq): breakpoints follow its width, the scrollbar excluded.
    class: '@container',
    '[class]': "minimal() ? 'flex min-h-screen flex-col' : 'block'",
  },
})
export class SiteLayoutComponent {
  // #region Properties
  /**
   * Property sections
   * @readonly
   *
   * @description
   * Optional home sections the content snapshot fills, the projects alone on a page rendered without it.
   *
   * @type {SiteSectionsService}
   */
  private readonly sections: SiteSectionsService = inject<SiteSectionsService>(SiteSectionsService);

  /**
   * Property nav
   * @readonly
   *
   * @description
   * Localized sections of the home page in page order, every one an anchor followed by the scroll spy;
   * all but the contact are listed only while the snapshot fills them (their section does not exist
   * otherwise). The questions have no entry: the footer links to their page. The header splits the list:
   * the sections, then the articles page, then the contact as its action.
   *
   * @type {Signal<readonly NavItem[]>}
   */
  protected readonly nav: Signal<readonly NavItem[]> = computed<readonly NavItem[]>(
    (): readonly NavItem[] => {
      const optional: readonly string[] = this.sections.optional();
      return [
        {
          fragment: 'projects',
          label: $localize`:@@nav.projects:Projets`,
          optional: true,
        },
        {
          fragment: 'skills',
          label: $localize`:@@nav.work:Ce que je fais`,
          optional: true,
        },
        {
          fragment: 'about',
          label: $localize`:@@nav.about:À propos`,
          optional: true,
        },
        {
          fragment: 'journey',
          label: $localize`:@@nav.timeline:Parcours`,
          optional: true,
        },
        {
          fragment: 'contact',
          label: $localize`:@@nav.contact:Contact`,
        },
      ].filter((item: NavItem): boolean => !item.optional || optional.includes(item.fragment));
    },
  );

  /** Sections of the home page listed before the articles page: every one but the contact. */
  protected readonly homeSections: Signal<readonly NavItem[]> = computed<readonly NavItem[]>(
    (): readonly NavItem[] =>
      this.nav().filter((item: NavItem): boolean => item.fragment !== 'contact'),
  );

  /** The contact section, the last entry of every navigation and the header's action. */
  protected readonly contact: Signal<NavItem | undefined> = computed<NavItem | undefined>(
    (): NavItem | undefined =>
      this.nav().find((item: NavItem): boolean => item.fragment === 'contact'),
  );

  /** Whether the questions have a page to link to. */
  protected readonly hasFaq: Signal<boolean> = computed<boolean>((): boolean =>
    this.sections.optional().includes('faq'),
  );

  /** Label of the articles page, the one entry of the navigation that is a page of its own (D58). */
  protected readonly articlesLabel: string = $localize`:@@nav.articles:Articles`;

  /**
   * Property links
   * @readonly
   *
   * @description
   * Public links of the content snapshot (e-mail and profiles, in the mobile menu), empty on a page
   * rendered without the snapshot (error pages).
   *
   * @type {SiteLinksService}
   */
  protected readonly links: SiteLinksService = inject<SiteLinksService>(SiteLinksService);

  /** The administrator's preview through a maintenance, which shows a banner above the header. */
  protected readonly maintenancePreview: MaintenancePreviewService =
    inject<MaintenancePreviewService>(MaintenancePreviewService);

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icons of the menu buttons and of the maintenance preview.
   */
  protected readonly icons: {
    readonly maintenance: typeof lucideConstruction;
    readonly menu: typeof lucideMenu;
    readonly close: typeof lucideX;
  } = {
    maintenance: lucideConstruction,
    menu: lucideMenu,
    close: lucideX,
  } as const;

  /**
   * Property themeIcons
   * @readonly
   *
   * @description
   * Icon map keyed by the three theme preference options.
   *
   * @type {Readonly<Record<string, string>>}
   */
  protected readonly themeIcons: Readonly<Record<string, string>> = {
    system: lucideMonitor,
    dark: lucideMoon,
    light: lucideSun,
  };

  /**
   * Property languages
   * @readonly
   *
   * @description
   * Language choices labeled in their own language for the locale selector.
   *
   * @type {readonly MenuSelectOption<Language>[]}
   */
  protected readonly languages: readonly MenuSelectOption<Language>[] = [
    { value: 'fr', label: 'Français', lang: 'fr' },
    { value: 'en', label: 'English', lang: 'en' },
  ];

  /**
   * Property themes
   * @readonly
   *
   * @description
   * Localized appearance preferences exposed by the theme selector.
   *
   * @type {readonly MenuSelectOption<ThemeMode>[]}
   */
  protected readonly themes: readonly MenuSelectOption<ThemeMode>[] = [
    { value: 'system', label: $localize`:@@layout.themeSystem:Système` },
    { value: 'dark', label: $localize`:@@layout.themeDark:Sombre` },
    { value: 'light', label: $localize`:@@layout.themeLight:Clair` },
  ];

  /** Classes of the header links. */
  protected readonly navLink: string =
    'inline-flex h-9 items-center rounded-xs text-[15px]/5 text-fg-muted transition-colors duration-(--dur-pop) ease-orbit hover:text-fg aria-[current=true]:text-fg motion-reduce:transition-none';

  /** Classes of the mobile menu links. */
  protected readonly menuLink: string =
    'flex min-h-14 items-center font-display text-[28px]/9 font-semibold tracking-[-0.03em] text-fg';

  /** Classes of the language and theme options of the mobile menu. */
  protected readonly menuToggle: string =
    'inline-flex h-9 cursor-pointer items-center rounded-full px-4 text-[14px]/5 font-medium text-fg-muted transition-colors duration-(--dur-pop) ease-orbit hover:text-fg aria-pressed:bg-surface-selected aria-pressed:text-fg motion-reduce:transition-none';

  /** Classes of the footer links, tall enough for a finger. */
  protected readonly link: string =
    'inline-flex min-h-8 items-center rounded-xs transition-colors duration-(--dur-pop) ease-orbit hover:text-fg aria-[current=page]:text-fg motion-reduce:transition-none';

  /**
   * Property theme
   * @readonly
   *
   * @description
   * Theme state and update operations used by the appearance menu.
   *
   * @type {ThemeService}
   */
  protected readonly theme: ThemeService = inject<ThemeService>(ThemeService);

  /**
   * Property consent
   * @readonly
   *
   * @description
   * Cookie choice: shows the banner and the « Gérer les cookies » link when the audience measurement
   * is configured (D48).
   *
   * @type {ConsentService}
   */
  protected readonly consent: ConsentService = inject<ConsentService>(ConsentService);

  /**
   * Property toasts
   * @readonly
   *
   * @description
   * Catalogue toasts raised by the public sections (the contact form).
   *
   * @type {ToastService}
   */
  private readonly toasts: ToastService = inject<ToastService>(ToastService);

  /**
   * Property toasting
   * @readonly
   *
   * @description
   * Whether a toast has been shown: the toaster is a deferred block loaded with the first one, so it
   * stays out of the initial bundle. It sits here, outside the sections, because a transformed ancestor
   * (a reveal in progress) would turn its fixed position into a scrolling one.
   *
   * @type {Signal<boolean>}
   */
  protected readonly toasting: Signal<boolean> = computed<boolean>(
    () => this.toasts.toasts().length > 0,
  );

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Supported locale normalized from Angular's locale identifier.
   *
   * @type {Language}
   */
  protected readonly locale: Language = inject<string>(LOCALE_ID).startsWith('en') ? 'en' : 'fr';

  /**
   * Property minimal
   * @readonly
   *
   * @description
   * Whether the active page fills the window on its own, as the error pages do.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly minimal: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property year
   * @readonly
   *
   * @description
   * Current year shown in the footer.
   *
   * @type {number}
   */
  protected readonly year: number = new Date().getFullYear();

  /**
   * Property active
   * @readonly
   *
   * @description
   * Section currently intersecting the scroll-spy reading band, retained until another section takes over.
   *
   * @type {WritableSignal<string | null>}
   */
  protected readonly active: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property menuOpen
   * @readonly
   *
   * @description
   * Whether the mobile navigation dialog is currently open.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly menuOpen: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property menu
   * @readonly
   *
   * @description
   * Required mobile navigation dialog controlled with the native modal API.
   *
   * @type {Signal<ElementRef<HTMLDialogElement>>}
   */
  private readonly menu: Signal<ElementRef<HTMLDialogElement>> =
    viewChild.required<ElementRef<HTMLDialogElement>>('menu');

  /**
   * Property menuButton
   * @readonly
   *
   * @description
   * Optional menu trigger used to restore keyboard focus after the dialog closes.
   *
   * @type {Signal<ElementRef<HTMLButtonElement> | undefined>}
   */
  private readonly menuButton: Signal<ElementRef<HTMLButtonElement> | undefined> =
    viewChild<ElementRef<HTMLButtonElement>>('menuButton');

  /**
   * Property document
   * @readonly
   *
   * @description
   * Browser document used for scroll, focus, and locale navigation behavior.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property router
   * @readonly
   *
   * @description
   * Router observed for footer metadata and navigation changes.
   *
   * @type {Router}
   */
  private readonly router: Router = inject<Router>(Router);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Sets localized page metadata, tracks route and scroll state in the browser, and unregisters all
   * listeners and subscriptions when the layout is destroyed.
   */
  public constructor() {
    inject<PageSeoService>(PageSeoService).setSiteDescription(SITE_DESCRIPTION);
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    const router: Router = this.router;

    // Also on the server: the prerendered error pages carry the reduced footer.
    const footer: Subscription = router.events.subscribe((event) => {
      if (event instanceof NavigationEnd)
        this.minimal.set(leafRoute(router.routerState.snapshot.root).data['footer'] === 'minimal');
    });
    destroyRef.onDestroy(() => footer.unsubscribe());
    afterNextRender(() => {
      const view: (Window & typeof globalThis) | null = this.document.defaultView;
      if (!view) return;
      // After hydration only: the stored choice never shapes the prerendered page (D48).
      this.consent.restore();
      let frame: number = 0;
      /**
       * Function schedule
       *
       * @description
       * Coalesces scroll and resize events into one animation-frame update.
       *
       * @returns {void} Requests an animation frame only when one is not already pending.
       */
      const schedule = (): void => {
        if (!frame) frame = view.requestAnimationFrame(update);
      };
      /**
       * Function update
       *
       * @description
       * Closes an open mobile dialog at desktop width and updates the current section.
       *
       * @returns {void} Writes the derived scroll state to signals.
       */
      const update = (): void => {
        frame = 0;
        // The menu only exists below 1024px: a modal left open on a wider window would block the page.
        if (this.document.documentElement.clientWidth >= 1024) this.closeMenu();
        this.spy(view);
      };
      const navigation: Subscription = router.events.subscribe((event) => {
        if (!(event instanceof NavigationEnd)) return;
        this.active.set(null);
        this.closeMenu();
        schedule();
      });
      view.addEventListener('scroll', schedule, { passive: true });
      view.addEventListener('resize', schedule);
      update();
      destroyRef.onDestroy(() => {
        if (frame) view.cancelAnimationFrame(frame);
        navigation.unsubscribe();
        view.removeEventListener('scroll', schedule);
        view.removeEventListener('resize', schedule);
        this.lockScroll(false);
      });
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method switchLanguage
   * @method switchLanguage
   *
   * @description
   * Loads the equivalent path under the selected locale prefix; a full document load switches between
   * the separately built French and English site outputs.
   *
   * @param {Language} language - Locale selected by the visitor.
   *
   * @returns {void} Does nothing for the active locale; otherwise starts full-document navigation to the selected locale.
   */
  protected switchLanguage(language: Language): void {
    if (language === this.locale) return;
    const path: string = this.router.url;
    this.document.location.assign(`/${language}${path}`);
  }

  /**
   * Method openMenu
   * @method openMenu
   *
   * @description
   * Opens the native modal menu, records its open state, and locks document scrolling.
   *
   * @returns {void} Opens the dialog and prevents background scrolling.
   */
  protected openMenu(): void {
    this.menu().nativeElement.showModal();
    this.menuOpen.set(true);
    this.lockScroll(true);
  }

  /**
   * Method closeMenu
   * @method closeMenu
   *
   * @description
   * Closes the mobile dialog when open; its close event handles state, scroll, and focus cleanup.
   *
   * @returns {void} Requests dialog closure when the menu is currently open.
   */
  protected closeMenu(): void {
    if (this.menuOpen()) this.menu().nativeElement.close();
  }

  /**
   * Method menuClosed
   * @method menuClosed
   *
   * @description
   * Clears modal state, unlocks document scrolling, and restores focus to the menu trigger.
   *
   * @returns {void} Restores page scrolling and keyboard focus after dialog closure.
   */
  protected menuClosed(): void {
    this.menuOpen.set(false);
    this.lockScroll(false);
    this.menuButton()?.nativeElement.focus();
  }

  /**
   * Method spy
   * @method spy
   *
   * @description
   * Updates the active navigation section when its element intersects the reading band. Elements are
   * looked up on each scroll because deferred sections replace placeholders after hydration. The
   * questions are followed without an entry, so that no other link stays marked while they are read.
   *
   * @param {Window} view - Browser window supplying viewport dimensions for the reading band.
   *
   * @returns {void} Updates the active section when one intersects the reading band.
   */
  private spy(view: Window): void {
    const root: HTMLElement = this.document.documentElement;
    if (root.scrollHeight <= view.innerHeight + 40) return;
    const top: number = view.innerHeight * SPY_TOP;
    const bottom: number = view.innerHeight * SPY_BOTTOM;
    const fragments: readonly string[] = [
      ...this.nav().map((item: NavItem): string => item.fragment),
      'faq',
    ];
    for (const fragment of fragments) {
      const rect: DOMRect | undefined = this.document
        .getElementById(fragment)
        ?.getBoundingClientRect();
      if (rect && rect.top < bottom && rect.bottom > top) {
        this.active.set(fragment);
        return;
      }
    }
  }

  /**
   * Method lockScroll
   * @method lockScroll
   *
   * @description
   * Prevents background document scrolling while the modal navigation is open.
   *
   * @param {boolean} locked - Whether to disable root scrolling.
   *
   * @returns {void} Sets the document root overflow style to match the requested lock state.
   */
  private lockScroll(locked: boolean): void {
    this.document.documentElement.style.overflow = locked ? 'hidden' : '';
  }
  // #endregion
}
