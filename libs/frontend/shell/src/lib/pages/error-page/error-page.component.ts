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
import { ButtonDirective } from '@vfortin/ui';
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
 * the home page, an e-mail. It starts where the home page does; the shell keeps its footer at the bottom.
 */
@Component({
  selector: 'app-error-page',
  imports: [ButtonDirective, NgIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block pt-28 pb-22 @max-[768px]:pt-18 @max-[768px]:pb-18' },
  template: `
    <div class="wrap">
      <h1 class="font-display text-hero text-balance text-fg @max-[768px]:text-hero-sm">
        <span class="sr-only" i18n="@@error.label">Erreur {{ known() }} : </span>{{ copy().title }}
      </h1>
      <p
        class="mt-7 max-w-[34em] text-lead text-balance text-fg-muted @max-[768px]:mt-5 @max-[768px]:text-lead-sm"
      >
        {{ copy().text }}
      </p>
      <div class="mt-10 flex flex-wrap gap-3 @max-[768px]:mt-8 @max-[768px]:flex-col">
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
        <a uiBtn variant="secondary" size="lg" href="mailto:contact@valentin-fortin.pro">
          <ng-icon [svg]="icons.mail" size="18" strokeWidth="1.75" aria-hidden="true" />
          <ng-container i18n="@@error.contact">Me contacter</ng-container>
        </a>
      </div>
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
   * Localized content and retry metadata associated with the resolved error code.
   *
   * @type {Signal<ErrorCopy>}
   */
  protected readonly copy: Signal<ErrorCopy> = computed<ErrorCopy>(() => ERROR_COPY[this.known()]);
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
