import type { Subscription } from 'rxjs';
import { DOCUMENT, Location } from '@angular/common';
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
  effect,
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
  SiteCopyService,
  SiteLinksService,
  SiteSectionsService,
} from '@vfortin/content-web-data-access';
import {
  ButtonDirective,
  MenuSelectComponent,
  MenuSelectIconDirective,
  type MenuSelectOption,
  ProfileIconComponent,
  RevealDirective,
  ToasterComponent,
  ToastService,
  bindPunctuation,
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
import { leavesPhoneHeader } from '@internal/web-shell/lib/layout/site-layout/utils/phone-action/phone-action.utils';
import { ConsentService } from '@internal/web-shell/lib/consent/consent.service';
import { ConsentBannerComponent } from '@internal/web-shell/lib/layout/site-layout/components/consent-banner/consent-banner.component';
import { SiteNavComponent } from '@internal/web-shell/lib/layout/site-layout/components/site-nav/site-nav.component';
import { SiteLogoComponent } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/site-logo.component';
import { AccessibilityService } from '@internal/web-shell/lib/accessibility/accessibility.service';
import { AccessibilityPanelComponent } from '@internal/web-shell/lib/layout/site-layout/components/accessibility-panel/accessibility-panel.component';
import { THEME_OPTIONS } from '@internal/web-shell/lib/theme/constants/theme.constants';
import type { ThemeMode } from '@internal/web-shell/lib/theme/models/theme-mode/theme-mode.type';
import { ThemeService } from '@internal/web-shell/lib/theme/theme.service';

/** Letters of the entries and of the action that the header holds on one line from 64rem; those of the site make 57. */
const HEADER_LETTERS: number = 78;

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
    AccessibilityPanelComponent,
    ButtonDirective,
    ConsentBannerComponent,
    MenuSelectComponent,
    MenuSelectIconDirective,
    NgIcon,
    ProfileIconComponent,
    RevealDirective,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    SiteLogoComponent,
    SiteNavComponent,
    ToasterComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './site-layout.component.html',
  host: {
    id: 'top',
    // Page container (mockup .ob-cq): breakpoints follow its width, the scrollbar excluded. `block` stays out of the
    // binding: hydration writes the static classes first, and the page would be laid out inline for a moment.
    class: '@container block',
    '[class]': "minimal() ? 'flex min-h-screen flex-col' : ''",
  },
})
export class SiteLayoutComponent {
  // #region Properties
  /**
   * Property sections
   * @readonly
   *
   * @description
   * Sections that the home page renders, in its order, the projects alone on a page rendered without the snapshot.
   *
   * @type {SiteSectionsService}
   */
  private readonly sections: SiteSectionsService = inject<SiteSectionsService>(SiteSectionsService);

  /** Texts of the owner (D61); a missing one leaves the text of the site. */
  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  /**
   * Property homeSections
   * @readonly
   *
   * @description
   * Entries of the sections of the home page, in its order, every one an anchor followed by the scroll spy. The
   * questions have no entry: the footer links to their page. The articles page comes after them, then the contact.
   *
   * @type {Signal<readonly NavItem[]>}
   */
  protected readonly homeSections: Signal<readonly NavItem[]> = computed<readonly NavItem[]>(
    (): readonly NavItem[] => {
      const labels: Readonly<Partial<Record<string, string>>> = {
        projects: $localize`:@@nav.projects:Projets`,
        skills: $localize`:@@nav.work:Ce que je fais`,
        about: $localize`:@@nav.about:À propos`,
        journey: $localize`:@@nav.timeline:Parcours`,
      };
      return this.sections.optional().flatMap((fragment): readonly NavItem[] => {
        const label: string | undefined = labels[fragment];
        return label === undefined
          ? []
          : [{ fragment, label: bindPunctuation(this.copy.section(fragment).menu ?? label) }];
      });
    },
  );

  /** Entry of the contact section, the last one of the menu. */
  protected readonly contact: Signal<NavItem> = computed<NavItem>((): NavItem => ({
    fragment: 'contact',
    label: bindPunctuation(this.copy.section('contact').menu ?? $localize`:@@nav.contact:Contact`),
  }));

  /** Label of the action of the header, the one of the hero. */
  protected readonly contactAction: Signal<string> = computed<string>((): string =>
    bindPunctuation(this.copy.text('hero.contact') ?? $localize`:@@hero.contact:Me contacter`),
  );

  /** Whether that action leaves the header of a phone, where the menu lists the contact too. */
  protected readonly longAction: Signal<boolean> = computed<boolean>((): boolean =>
    leavesPhoneHeader(this.contactAction()),
  );

  /** Whether the header folds its entries into the menu under 78rem, rather than 64rem: from there the longest names fit. */
  protected readonly longNames: Signal<boolean> = computed<boolean>((): boolean => {
    const names: readonly string[] = [
      ...this.homeSections().map(({ label }: NavItem): string => label),
      this.articlesLabel,
      this.contactAction(),
    ];
    return names.join('').length > HEADER_LETTERS;
  });

  /** Whether the owner renamed an entry or the action: under wider letters of the reader, a second line may be needed. */
  protected readonly renamed: Signal<boolean> = computed<boolean>(
    (): boolean =>
      this.copy.text('hero.contact') !== null ||
      this.copy.settings().sections.some(({ menu }): boolean => menu !== null),
  );

  /** Whether the questions have a page to link to, even while the owner hides them on the home page. */
  protected readonly hasFaq: Signal<boolean> = this.sections.faqPage;

  /** Name that the owner gave to the link to that page, `null` for the one of the site. */
  protected readonly faqName: Signal<string | null> = computed<string | null>(
    (): string | null => this.copy.section('faq').menu,
  );

  /** Label of that link. */
  protected readonly faqLabel: Signal<string> = computed<string>((): string =>
    bindPunctuation(this.faqName() ?? $localize`:@@nav.faq:FAQ`),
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
  protected readonly themes: readonly MenuSelectOption<ThemeMode>[] = THEME_OPTIONS;

  /** Classes of the mobile menu links, closer to each other in a short window: the whole menu shows without a scroll. */
  protected readonly menuLink: string =
    'flex min-h-[clamp(3rem,7.2svh,3.5rem)] items-center font-display text-[1.75rem]/9 font-semibold tracking-[-0.03em] text-fg';

  /** Classes of the frame of the language and of the theme, in the mobile menu. */
  protected readonly menuToggles: string =
    'flex flex-wrap rounded-[1.375rem] border border-border-control p-[3px]';

  /** Classes of their options: equal parts, on several lines when the text is too large for one. */
  protected readonly menuToggle: string =
    'inline-flex h-9 min-w-fit flex-1 cursor-pointer items-center justify-center rounded-full px-4 text-[0.875rem]/5 font-medium text-fg-muted transition-colors duration-(--dur-pop) ease-orbit hover:text-fg aria-pressed:bg-surface-selected aria-pressed:text-fg motion-reduce:transition-none';

  /** Classes of the names that the owner wrote: a long word is cut, with a hyphen where the reader made the letters larger. */
  protected readonly ownerName: string =
    'wrap-anywhere in-[[data-text],[data-spacing],[data-font]]:hyphens-auto';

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

  /** Settings of the reader (D60): the footer, the menu and the second skip link open their panel. */
  protected readonly accessibility: AccessibilityService =
    inject<AccessibilityService>(AccessibilityService);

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

  /**
   * Property location
   * @readonly
   *
   * @description
   * Address of the page, which the skip link completes.
   *
   * @type {Location}
   */
  private readonly location: Location = inject<Location>(Location);

  /**
   * Property contentLink
   * @readonly
   *
   * @description
   * Address of the skip link: the page itself with its content as the fragment. With the application's `base`, a bare
   * `#content` would open the home page.
   *
   * @type {WritableSignal<string>}
   */
  protected readonly contentLink: WritableSignal<string> = signal<string>(this.contentAddress());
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
    const seo: PageSeoService = inject<PageSeoService>(PageSeoService);
    effect((): void =>
      seo.setSiteDescription(this.copy.text('seo.home.description') ?? SITE_DESCRIPTION),
    );
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    const router: Router = this.router;

    // Also on the server: the prerendered error pages carry the reduced footer, and every page its own skip link.
    const page: Subscription = router.events.subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      this.minimal.set(leafRoute(router.routerState.snapshot.root).data['footer'] === 'minimal');
      this.contentLink.set(this.contentAddress());
    });
    destroyRef.onDestroy(() => page.unsubscribe());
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
        // The menu only exists while the header is folded: a modal left open on a wider window would block the page.
        const root: HTMLElement = this.document.documentElement;
        const rem: number = Number.parseFloat(view.getComputedStyle(root).fontSize) || 16;
        if (root.clientWidth >= (this.longNames() ? 78 : 64) * rem) this.closeMenu();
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
   * Method contentAddress
   * @method contentAddress
   *
   * @description
   * Address of the page in the window, with its content as the fragment.
   *
   * @returns {string} Path, query and `#content`.
   */
  private contentAddress(): string {
    return `${this.location.prepareExternalUrl(this.location.path())}#content`;
  }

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

  /** Opens the accessibility settings from the menu, which would cover them: the focus then goes back to its button. */
  protected openAccessibility(): void {
    this.closeMenu();
    // The menu gives the focus back in its close event, after this task.
    setTimeout((): void => this.accessibility.open(this.menuButton()?.nativeElement));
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
   * questions are followed without an entry, so that no other link stays marked while they are read, and
   * none is marked over the first screen.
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
    const sections: readonly string[] = [...this.sections.optional(), 'contact'];
    // The questions come last: a section that has an entry is marked rather than them when both are in the band.
    const fragments: readonly string[] = [
      ...sections.filter((fragment: string): boolean => fragment !== 'faq'),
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
      // The first section is still under the band: the reader is back in the first screen.
      if (rect && fragment === sections[0] && rect.top >= bottom) {
        this.active.set(null);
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
