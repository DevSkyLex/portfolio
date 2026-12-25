import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  computed,
  inject,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowLeft } from '@ng-icons/lucide';

/**
 * Component LegalArticleComponent
 * @class LegalArticleComponent
 *
 * @description
 * Provides the shared legal page layout: a home link, the title, the date of the document's
 * last save, and a constrained article column for the sections of the document.
 */
@Component({
  selector: 'legal-article',
  imports: [NgIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <section class="pt-10 pb-16 @max-[48rem]:pt-3 @max-[48rem]:pb-12">
      <div class="wrap">
        <a
          class="inline-flex min-h-11 items-center gap-2 text-control text-fg-muted transition-colors hover:text-fg motion-reduce:transition-none"
          routerLink="/"
          ><ng-icon
            [svg]="icons.back"
            size="16"
            strokeWidth="1.75"
            aria-hidden="true"
          /><ng-container i18n="@@legal.back">Accueil</ng-container></a
        >
        <div class="mt-7 flex flex-col gap-7 @max-[48rem]:mt-4 @max-[48rem]:gap-5">
          <h1
            class="animate-arrive font-display text-hero text-balance text-fg motion-reduce:animate-none @max-[48rem]:text-hero-sm"
          >
            {{ heading() }}
          </h1>
          <p
            class="animate-arrive text-[0.875rem]/5 text-fg-muted [animation-delay:50ms] motion-reduce:animate-none"
            i18n="@@legal.updatedOn"
          >
            Dernière mise à jour&nbsp;: {{ updatedLabel() }}
          </p>
        </div>
      </div>
    </section>
    <div class="wrap">
      <article
        class="flex max-w-[760px] animate-arrive flex-col gap-16 [animation-delay:100ms] motion-reduce:animate-none [&_a]:break-words [&_a]:text-fg [&_a]:underline [&_a]:decoration-border-hover [&_a]:underline-offset-3 [&_a]:transition-[text-decoration-color] [&_a]:duration-150 [&_a]:ease-orbit [&_a:focus-visible]:decoration-current [&_a:hover]:decoration-current [&_dd]:text-fg @max-[48rem]:[&_dd]:mb-3 [&_dl]:grid [&_dl]:grid-cols-[140px_minmax(0,1fr)] [&_dl]:gap-x-6 [&_dl]:gap-y-2 [&_dl]:text-[1rem]/[1.625rem] @max-[48rem]:[&_dl]:grid-cols-1 @max-[48rem]:[&_dl]:gap-0 [&_dl>div]:contents [&_dt]:text-fg-muted [&_h2]:font-display [&_h2]:text-d2 [&_h2]:text-fg @max-[48rem]:[&_h2]:text-d2-sm [&_p]:text-[1.0625rem]/7 [&_p]:text-pretty [&_p]:text-fg [&_section]:flex [&_section]:flex-col [&_section]:gap-3"
      >
        <ng-content />
      </article>
    </div>
  `,
})
export class LegalArticleComponent {
  // #region Properties
  /**
   * Property heading
   * @readonly
   *
   * @description
   * Required title rendered in the legal page heading.
   *
   * @type {InputSignal<string>}
   */
  public readonly heading: InputSignal<string> = input.required<string>();

  /**
   * Property updatedOn
   * @readonly
   *
   * @description
   * Date of the document's last save, `YYYY-MM-DD`.
   *
   * @type {InputSignal<string>}
   */
  public readonly updatedOn: InputSignal<string> = input.required<string>();

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Active locale, which spells the date.
   *
   * @type {string}
   */
  private readonly locale: string = inject<string>(LOCALE_ID);

  /**
   * Property updatedLabel
   * @readonly
   *
   * @description
   * The date written out in the page locale, day first (« 2 novembre 2026 », "2 November 2026"); the
   * calendar date reads as a local date (Angular parses `YYYY-MM-DD` so), whatever the time zone.
   *
   * @type {Signal<string>}
   */
  protected readonly updatedLabel: Signal<string> = computed<string>((): string =>
    formatDate(this.updatedOn(), 'd MMMM y', this.locale),
  );

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icon map consumed by the template for the return-to-home link.
   *
   * @type {Readonly<{ back: typeof lucideArrowLeft }>}
   */
  protected readonly icons: { readonly back: typeof lucideArrowLeft } = {
    back: lucideArrowLeft,
  } as const;
  // #endregion
}
