import type { ErrorCopy } from '@internal/web-shell/lib/pages/error-page/models/error-copy/error-copy.interface';

import {
  type InputSignal,
  type Signal,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  RESPONSE_INIT,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowLeft, lucideMail, lucideRotateCw } from '@ng-icons/lucide';
import { SiteCopyService, SiteLinksService } from '@vfortin/content-web-data-access';
import { ButtonDirective, bindPunctuation } from '@vfortin/ui';
import { ErrorKeysComponent } from '@internal/web-shell/lib/pages/error-page/components/error-keys/error-keys.component';
import { ERROR_COPY } from '@internal/web-shell/lib/pages/error-page/constants/error-copy.constants';
import {
  ERROR_CODES,
  type ErrorCode,
} from '@internal/web-shell/lib/pages/error-page/models/error-code.model';

/**
 * Component ErrorPageComponent
 * @class ErrorPageComponent
 *
 * @description
 * Says what went wrong in the page's language and offers the way out: retry for transient failures,
 * the home page, the e-mail of the profile when the content could be read. The code stands beside the words, on three keys of the first screen. It starts where the home page does; the shell keeps its footer at the bottom.
 * The owner may write the title and the text of the 404 (D61).
 */
@Component({
  selector: 'app-error-page',
  imports: [ButtonDirective, ErrorKeysComponent, NgIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block pt-28 pb-22 @max-[48rem]:pt-18 @max-[48rem]:pb-18' },
  template: `
    <!-- The longest word of an owner's title stays whole: beside the keys, which leave it room, and on a phone. -->
    <div
      class="wrap grid grid-cols-[minmax(0,1fr)] items-center gap-x-16 gap-y-14"
      [class]="
        owned()
          ? '@min-[62.5rem]:grid-cols-[minmax(min-content,1fr)_minmax(0,38cqw)] @min-[80rem]:grid-cols-[minmax(min-content,1fr)_minmax(0,500px)]'
          : '@min-[62.5rem]:grid-cols-[minmax(0,1fr)_minmax(0,38cqw)] @min-[80rem]:grid-cols-[minmax(0,1fr)_500px]'
      "
    >
      <div>
        <h1
          class="font-display text-hero text-balance text-fg @max-[48rem]:text-hero-sm"
          [class]="
            owned()
              ? 'wrap-break-word @max-[48rem]:text-[length:min(var(--text-hero-sm),(100cqw-48px)/9.3)]/[1.15] @min-[62.5rem]:max-w-[60cqw]'
              : ''
          "
        >
          <span class="sr-only" i18n="@@error.label">Erreur {{ known() }}&nbsp;: </span
          >{{ bind(copy().title) }}
        </h1>
        <p
          class="mt-7 max-w-[34em] text-lead text-balance text-fg-muted @max-[48rem]:mt-5 @max-[48rem]:text-lead-sm"
          [class.wrap-anywhere]="owned()"
        >
          {{ bind(copy().text) }}
        </p>
        <div class="mt-10 flex flex-wrap gap-3 @max-[48rem]:mt-8 @max-[48rem]:flex-col">
          @if (copy().retry) {
            <button uiBtn size="lg" type="button" (click)="retry()">
              <ng-icon [svg]="icons.retry" size="18" strokeWidth="1.75" aria-hidden="true" />
              <ng-container i18n="@@error.retry">Réessayer</ng-container>
            </button>
          }
          <a uiBtn size="lg" [variant]="copy().retry ? 'secondary' : 'primary'" routerLink="/">
            <ng-icon [svg]="icons.home" size="18" strokeWidth="1.75" aria-hidden="true" />
            <ng-container i18n="@@error.backHome">Retour à l’accueil</ng-container>
          </a>
          @if (links.email(); as email) {
            <a uiBtn variant="secondary" size="lg" [href]="email.href">
              <ng-icon [svg]="icons.mail" size="18" strokeWidth="1.75" aria-hidden="true" />
              <ng-container i18n="@@error.contact">Me contacter</ng-container>
            </a>
          }
        </div>
      </div>
      <app-error-keys
        class="mx-auto w-full max-w-75 @min-[48rem]:mx-0 @min-[48rem]:max-w-105 @min-[62.5rem]:max-w-none"
        [code]="known()"
      />
    </div>
  `,
})
export class ErrorPageComponent {
  // #region Properties
  /**
   * Property code
   * @readonly
   *
   * @description
   * Error code route input, defaulting to not found when the route supplies no value.
   *
   * @type {InputSignal<string>}
   */
  public readonly code: InputSignal<string> = input<string>('404');

  /**
   * Property document
   * @readonly
   *
   * @description
   * Browser document used by the retry action to reload the current URL.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property title
   * @readonly
   *
   * @description
   * Angular title service updated after the selected error copy is resolved.
   *
   * @type {Title}
   */
  private readonly title: Title = inject<Title>(Title);

  /**
   * Property links
   * @readonly
   *
   * @description
   * Public links of the profile, whose e-mail is the way to write to the owner; empty when the content is unavailable.
   *
   * @type {SiteLinksService}
   */
  protected readonly links: SiteLinksService = inject<SiteLinksService>(SiteLinksService);

  /**
   * Property site
   * @readonly
   *
   * @description
   * Texts of the owner, none when the content is unavailable.
   *
   * @type {SiteCopyService}
   */
  private readonly site: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  /** Keeps a mark of the owner's texts with its word; those of the site already do. */
  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icons rendered beside retry, home, and contact actions.
   *
   * @type {{ retry: typeof lucideRotateCw; home: typeof lucideArrowLeft; mail: typeof lucideMail }}
   */
  protected readonly icons: {
    retry: typeof lucideRotateCw;
    home: typeof lucideArrowLeft;
    mail: typeof lucideMail;
  } = { retry: lucideRotateCw, home: lucideArrowLeft, mail: lucideMail };

  /**
   * Property known
   * @readonly
   *
   * @description
   * Supported route code after falling back to 404 for unknown input.
   *
   * @type {Signal<ErrorCode>}
   */
  protected readonly known: Signal<ErrorCode> = computed<ErrorCode>(() =>
    (ERROR_CODES as readonly string[]).includes(this.code()) ? (this.code() as ErrorCode) : '404',
  );

  /**
   * Property copy
   * @readonly
   *
   * @description
   * Localized content and retry metadata associated with the resolved error code; a text of the owner replaces the one
   * of the 404.
   *
   * @type {Signal<ErrorCopy>}
   */
  protected readonly copy: Signal<ErrorCopy> = computed<ErrorCopy>((): ErrorCopy => {
    const copy: ErrorCopy = ERROR_COPY[this.known()];
    if (!this.owned()) return copy;
    return {
      ...copy,
      title: this.site.text('notFound.title') ?? copy.title,
      text: this.site.text('notFound.text') ?? copy.text,
    };
  });

  /**
   * Property owned
   * @readonly
   *
   * @description
   * Whether the page shows a text of the owner, in which a word may be wider than its column.
   *
   * @type {Signal<boolean>}
   */
  protected readonly owned: Signal<boolean> = computed<boolean>(
    (): boolean =>
      this.known() === '404' &&
      (this.site.text('notFound.title') ?? this.site.text('notFound.text')) !== null,
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Keeps the document title aligned with the localized error code, including reused error routes.
   */
  public constructor() {
    const response: ResponseInit | null = inject<ResponseInit | null>(RESPONSE_INIT, {
      optional: true,
    });
    effect(() => {
      this.title.setTitle(`${this.copy().title} — Valentin Fortin`);
      if (response) {
        response.status = Number(this.known());
        const headers: Headers = new Headers(response.headers);
        headers.set('X-Robots-Tag', 'noindex');
        response.headers = headers;
      }
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method retry
   * @method retry
   *
   * @description
   * Reloads the current document for errors whose copy offers a retry action.
   *
   * @returns {void} Starts a full-document reload of the current error URL.
   */
  protected retry(): void {
    this.document.location.reload();
  }
  // #endregion
}
