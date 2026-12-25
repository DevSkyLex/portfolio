import {
  type Signal,
  ChangeDetectionStrategy,
  Component,
  RESPONSE_INIT,
  afterNextRender,
  computed,
  effect,
  inject,
} from '@angular/core';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { NgIcon } from '@ng-icons/core';
import { lucideMail } from '@ng-icons/lucide';
import {
  SiteContentService,
  SiteCopyService,
  SiteLinksService,
} from '@vfortin/content-web-data-access';
import { ButtonDirective, bindPunctuation } from '@vfortin/ui';
import { MaintenancePreviewService } from '@internal/web-shell/lib/maintenance-preview/maintenance-preview.service';
import { SiteLogoComponent } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/site-logo.component';
import { LinkKeysComponent } from '@internal/web-shell/lib/pages/maintenance-page/components/link-keys/link-keys.component';

/**
 * Constant RETRY_AFTER_SECONDS
 *
 * @description
 * Delay announced to crawlers and clients in `Retry-After`: one hour, a maintenance lasting longer is
 * announced again on the next request.
 *
 * @type {string}
 */
const RETRY_AFTER_SECONDS: string = '3600';

/**
 * Component MaintenancePageComponent
 * @class MaintenancePageComponent
 *
 * @description
 * Screen every public route renders while the owner has the maintenance mode on, outside the site
 * layout: the name of the site where its header has it, then the owner's heading or a default one (D61), the owner's
 * message or a default line and the address of the owner, beside the links of the profile on keys of the first screen
 * (D59). Neither navigation nor footer, as every page answers the same. On the server it answers 503 with `Retry-After`
 * and `X-Robots-Tag: noindex`, so the outage is neither indexed nor cached as content.
 */
@Component({
  selector: 'app-maintenance-page',
  imports: [ButtonDirective, LinkKeysComponent, NgIcon, SiteLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: '@container flex min-h-dvh flex-col bg-surface text-fg' },
  template: `
    <header
      class="wrap flex h-19 shrink-0 items-center gap-2.5 text-base/5 font-semibold text-fg @max-[48rem]:h-16"
    >
      <app-site-logo class="size-7" />Valentin Fortin
    </header>
    <!-- The longest word of an owner's title stays whole: beside the keys, which leave it room, and on a phone. -->
    <main
      class="wrap grid flex-1 grid-cols-[minmax(0,1fr)] content-center items-center gap-x-16 gap-y-14 pt-10 pb-24 @max-[48rem]:pb-16"
      [class]="
        ownerTitle() === null
          ? '@min-[62.5rem]:grid-cols-[minmax(0,1fr)_minmax(0,38cqw)] @min-[80rem]:grid-cols-[minmax(0,1fr)_500px]'
          : '@min-[62.5rem]:grid-cols-[minmax(min-content,1fr)_minmax(0,38cqw)] @min-[80rem]:grid-cols-[minmax(min-content,1fr)_minmax(0,500px)]'
      "
    >
      <div>
        <h1
          class="font-display text-hero text-balance text-fg @max-[48rem]:text-hero-sm"
          [class]="
            ownerTitle() === null
              ? ''
              : 'wrap-break-word @max-[48rem]:text-[length:min(var(--text-hero-sm),(100cqw-48px)/9.3)]/[1.15] @min-[62.5rem]:max-w-[60cqw]'
          "
        >
          {{ bind(heading()) }}
        </h1>
        <p
          class="mt-7 max-w-[34em] text-lead text-pretty text-fg-muted @max-[48rem]:mt-5 @max-[48rem]:text-lead-sm"
          [class.wrap-anywhere]="maintenance().message !== ''"
        >
          @if (maintenance().message; as message) {
            {{ bind(message) }}
          } @else {
            <ng-container i18n="@@maintenance.default">Le site revient très vite.</ng-container>
          }
        </p>
        @if (links.email(); as email) {
          <a class="mt-10 @max-[48rem]:mt-8" uiBtn size="lg" [href]="email.href">
            <ng-icon [svg]="icons.mail" size="18" strokeWidth="1.75" aria-hidden="true" />
            {{ email.label }}
          </a>
        }
      </div>
      @if (links.profiles().length > 0) {
        <app-link-keys [links]="links.links()" />
      }
    </main>
  `,
})
export class MaintenancePageComponent {
  // #region Properties
  /**
   * Property maintenance
   * @readonly
   *
   * @description
   * Maintenance state of the request's snapshot, loaded by the route's `maintenanceGuard`.
   *
   * @type {SiteContentService['maintenance']}
   */
  protected readonly maintenance: SiteContentService['maintenance'] =
    inject<SiteContentService>(SiteContentService).maintenance;

  /** Texts of the owner, published with the same snapshot. */
  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  /**
   * Property ownerTitle
   * @readonly
   *
   * @description
   * Title that the owner wrote for this screen, in which a word may be wider than its column; `null` keeps the one of
   * the site.
   *
   * @type {Signal<string | null>}
   */
  protected readonly ownerTitle: Signal<string | null> = computed<string | null>(
    (): string | null => this.copy.text('maintenance.title'),
  );

  /**
   * Property heading
   * @readonly
   *
   * @description
   * Heading of the screen. The message of the catalogue has a space at both ends.
   *
   * @type {Signal<string>}
   */
  protected readonly heading: Signal<string> = computed<string>(
    (): string => this.ownerTitle() ?? $localize`:@@maintenance.title: Site en maintenance `.trim(),
  );

  /** Keeps a mark of the owner's texts with its word; those of the site already do. */
  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  /** Public links of the profile. */
  protected readonly links: SiteLinksService = inject<SiteLinksService>(SiteLinksService);

  /** Icon of the address. */
  protected readonly icons: { readonly mail: typeof lucideMail } = { mail: lucideMail } as const;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Keeps the document title aligned with the heading and sets, during SSR, the 503 status and its headers before
   * rendering. In the browser, after hydration, the administrator's browser leaves for the requested page (preview).
   */
  public constructor() {
    const title: Title = inject<Title>(Title);
    effect((): void => {
      const own: string | null = this.ownerTitle();
      title.setTitle(
        own === null
          ? $localize`:@@maintenance.documentTitle:Site en maintenance — Valentin Fortin`
          : `${own} — Valentin Fortin`,
      );
    });
    const response: ResponseInit | null = inject<ResponseInit | null>(RESPONSE_INIT, {
      optional: true,
    });
    if (response) {
      response.status = 503;
      const headers: Headers = new Headers(response.headers);
      headers.set('Retry-After', RETRY_AFTER_SECONDS);
      headers.set('X-Robots-Tag', 'noindex');
      response.headers = headers;
    }
    // After hydration only: the first render matches the server's, then the site replaces it.
    const preview: MaintenancePreviewService =
      inject<MaintenancePreviewService>(MaintenancePreviewService);
    const router: Router = inject<Router>(Router);
    afterNextRender((): void => {
      if (preview.startIfAdmin()) {
        void router.navigateByUrl(router.url, { onSameUrlNavigation: 'reload', replaceUrl: true });
      }
    });
  }
  // #endregion
}
