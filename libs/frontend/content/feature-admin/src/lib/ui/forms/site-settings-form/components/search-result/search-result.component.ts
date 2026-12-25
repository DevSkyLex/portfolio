import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { ItemDirective, type ContentLocale } from '@vfortin/ui';
import { PROJECT_SEO_LIMITS } from '@internal/content-web-feature-admin/lib/constants/project-seo-limits.constants';
import { SEO_PREVIEW_SITE } from '@internal/content-web-feature-admin/lib/constants/seo-preview-site.constants';

/**
 * Component SearchResultComponent
 * @class SearchResultComponent
 *
 * @description
 * A page of the site as a search engine lists it in one language: its address, its title, and its
 * description cut on a word where the engine usually cuts it. The project editor draws the same card for an
 * article, from its own values.
 */
@Component({
  selector: 'content-search-result',
  imports: [ItemDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0', 'data-slot': 'search-result' },
  template: `
    <figure class="flex w-full min-w-0 flex-col gap-3" [attr.aria-labelledby]="captionId()">
      <figcaption class="text-sm/5 text-fg-muted" [id]="captionId()">
        @if (locale() === 'fr') {
          <ng-container i18n="@@admin.site.search.fr">Dans Google, en français</ng-container>
        } @else {
          <ng-container i18n="@@admin.site.search.en">Dans Google, en anglais</ng-container>
        }
      </figcaption>
      <div uiItem variant="muted" class="min-w-0 flex-col items-stretch gap-2">
        <div class="flex min-w-0 items-center gap-3">
          <span
            class="grid size-8 shrink-0 place-items-center rounded-full bg-surface-selected text-[11px]/4 font-semibold text-fg-muted"
            aria-hidden="true"
            >VF</span
          >
          <span class="flex min-w-0 flex-col">
            <span class="truncate text-sm/5 text-fg">{{ site.name }}</span>
            <span class="truncate text-[13px]/5 text-fg-muted" data-slot="search-result-address">{{
              address()
            }}</span>
          </span>
        </div>
        <p
          class="mt-1 line-clamp-2 text-lg/6 wrap-break-word text-fg"
          data-slot="search-result-title"
          [attr.lang]="locale()"
        >
          {{ title() }}
        </p>
        <p
          class="text-sm/6 wrap-break-word text-fg-muted"
          data-slot="search-result-description"
          [attr.lang]="locale()"
        >
          {{ shown() }}
        </p>
      </div>
    </figure>
  `,
})
export class SearchResultComponent {
  // #region Properties
  /**
   * Property title
   * @readonly
   *
   * @description
   * Title of the page.
   *
   * @type {InputSignal<string>}
   */
  public readonly title: InputSignal<string> = input.required<string>();

  /**
   * Property description
   * @readonly
   *
   * @description
   * Description of the page, whole.
   *
   * @type {InputSignal<string>}
   */
  public readonly description: InputSignal<string> = input.required<string>();

  /**
   * Property path
   * @readonly
   *
   * @description
   * Address of the page after the language, empty for the home page.
   *
   * @type {InputSignal<string>}
   */
  public readonly path: InputSignal<string> = input.required<string>();

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the page.
   *
   * @type {InputSignal<ContentLocale>}
   */
  public readonly locale: InputSignal<ContentLocale> = input.required<ContentLocale>();

  /**
   * Property captionId
   * @readonly
   *
   * @description
   * Id of the caption that names the figure.
   *
   * @type {InputSignal<string>}
   */
  public readonly captionId: InputSignal<string> = input.required<string>();

  /**
   * Property site
   * @readonly
   *
   * @description
   * Name and host of the site.
   *
   * @type {typeof SEO_PREVIEW_SITE}
   */
  protected readonly site: typeof SEO_PREVIEW_SITE = SEO_PREVIEW_SITE;

  /**
   * Property address
   * @readonly
   *
   * @description
   * Address as a path of names (« valentin-fortin.pro › fr › faq »).
   *
   * @type {Signal<string>}
   */
  protected readonly address: Signal<string> = computed<string>((): string =>
    [SEO_PREVIEW_SITE.host, this.locale(), ...this.path().split('/').filter(Boolean)].join(' › '),
  );

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Description, cut after a word past the length that an engine shows.
   *
   * @type {Signal<string>}
   */
  protected readonly shown: Signal<string> = computed<string>((): string => {
    const text: string = this.description();
    const max: number = PROJECT_SEO_LIMITS.descriptionWarning;
    if (text.length <= max) return text;
    const cut: string = text.slice(0, max);
    const words: string = cut.slice(0, Math.max(cut.lastIndexOf(' '), max / 2));
    return `${words.replace(/[\s.,;:!?…–—-]+$/u, '')} …`;
  });
  // #endregion
}
