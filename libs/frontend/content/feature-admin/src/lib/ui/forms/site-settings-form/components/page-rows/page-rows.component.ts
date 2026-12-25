import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  LOCALE_ID,
  computed,
  inject,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';
import type { BilingualText, SiteSettingsDraft } from '@vfortin/content-web-data-access/admin';
import { ITEM_IMPORTS, type ContentLocale } from '@vfortin/ui';
import { PROJECT_SEO_LIMITS } from '@internal/content-web-feature-admin/lib/constants/project-seo-limits.constants';
import { SEO_PREVIEW_SITE } from '@internal/content-web-feature-admin/lib/constants/seo-preview-site.constants';
import { SITE_COPY_DEFAULTS } from '@internal/content-web-feature-admin/lib/constants/site-copy-defaults.constants';
import { SITE_PAGES } from '@internal/content-web-feature-admin/lib/constants/site-pages.constants';
import type {
  SitePage,
  SitePageKey,
} from '@internal/content-web-feature-admin/lib/models/site-page/site-page.interface';
import { BilingualFieldComponent } from '@internal/content-web-feature-admin/lib/ui/components/bilingual-field/bilingual-field.component';
import { FoldRowComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/fold-row/fold-row.component';
import type { PageRow } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/page-rows/models/page-row.interface';
import { SearchResultComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/search-result/search-result.component';
import {
  foldedRows,
  type FoldedRows,
} from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/utils/folded-rows/folded-rows.utils';
import { showsTextError } from '@internal/content-web-feature-admin/lib/utils/text-errors/text-errors.utils';

/**
 * Component PageRowsComponent
 * @class PageRowsComponent
 *
 * @description
 * Pages of the site, each with the title and the description that search engines and shared links show, and
 * the result that they give in each language. An empty field leaves the one that the page writes itself.
 */
@Component({
  selector: 'content-page-rows',
  imports: [BilingualFieldComponent, FoldRowComponent, ITEM_IMPORTS, SearchResultComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0', 'data-slot': 'page-rows' },
  templateUrl: './page-rows.component.html',
})
export class PageRowsComponent {
  // #region Properties
  /**
   * Property copy
   * @readonly
   *
   * @description
   * Replaceable texts in the form.
   *
   * @type {InputSignal<FieldTree<SiteSettingsDraft['copy'], string | number, 'writable'>>}
   */
  public readonly copy: InputSignal<
    FieldTree<SiteSettingsDraft['copy'], string | number, 'writable'>
  > = input.required<FieldTree<SiteSettingsDraft['copy'], string | number, 'writable'>>();

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the administration, for the addresses of the rows.
   *
   * @type {ContentLocale}
   */
  private readonly locale: ContentLocale = inject<string>(LOCALE_ID).startsWith('en') ? 'en' : 'fr';

  /**
   * Property locales
   * @readonly
   *
   * @description
   * Languages of the site.
   *
   * @type {readonly ContentLocale[]}
   */
  protected readonly locales: readonly ContentLocale[] = ['fr', 'en'];

  /**
   * Property limits
   * @readonly
   *
   * @description
   * Longest title and description.
   *
   * @type {typeof PROJECT_SEO_LIMITS}
   */
  protected readonly limits: typeof PROJECT_SEO_LIMITS = PROJECT_SEO_LIMITS;

  /**
   * Property rows
   * @readonly
   *
   * @description
   * Open rows.
   *
   * @type {FoldedRows<SitePageKey>}
   */
  protected readonly rows: FoldedRows<SitePageKey> = foldedRows<SitePageKey>(
    inject<Injector>(Injector),
  );

  /**
   * Property all
   * @readonly
   *
   * @description
   * Every row.
   *
   * @type {Signal<readonly PageRow[]>}
   */
  protected readonly all: Signal<readonly PageRow[]> = computed<readonly PageRow[]>(
    (): readonly PageRow[] => {
      const copy: FieldTree<SiteSettingsDraft['copy'], string | number, 'writable'> = this.copy();
      return SITE_PAGES.map(({ key, name, path }: SitePage): PageRow => {
        const title: FieldTree<BilingualText, string | number, 'writable'> =
          copy[`seo.${key}.title`];
        const description: FieldTree<BilingualText, string | number, 'writable'> =
          copy[`seo.${key}.description`];
        return {
          key,
          id: `edit-site-page-${key}`,
          name,
          path,
          address: `${SEO_PREVIEW_SITE.host}/${this.locale}${path}`,
          title,
          description,
          siteTitle: SITE_COPY_DEFAULTS[`seo.${key}.title`],
          siteDescription: SITE_COPY_DEFAULTS[`seo.${key}.description`],
          failed: showsTextError(title) || showsTextError(description),
        };
      });
    },
  );

  /**
   * Property failed
   * @readonly
   *
   * @description
   * Whether a row shows an error, open or not.
   *
   * @type {Signal<boolean>}
   */
  public readonly failed: Signal<boolean> = computed<boolean>((): boolean =>
    this.all().some((row: PageRow): boolean => row.failed),
  );
  // #endregion

  // #region Methods
  /**
   * Method reveal
   * @method reveal
   *
   * @description
   * Opens the rows that hold an error.
   *
   * @returns {void}
   */
  public reveal(): void {
    this.rows.reveal(
      this.all().flatMap((row: PageRow): SitePageKey[] => (row.failed ? [row.key] : [])),
    );
  }

  /**
   * Method shown
   * @method shown
   *
   * @description
   * Text that the site serves in a language: the one of the owner, else its own.
   *
   * @param {FieldTree<BilingualText, string | number, 'writable'>} texts - Text in the form.
   * @param {Readonly<BilingualText>} site - Text of the site.
   * @param {ContentLocale} locale - Language.
   *
   * @returns {string} Text.
   */
  protected shown(
    texts: FieldTree<BilingualText, string | number, 'writable'>,
    site: Readonly<BilingualText>,
    locale: ContentLocale,
  ): string {
    return texts[locale]().value().trim() || site[locale];
  }
  // #endregion
}
