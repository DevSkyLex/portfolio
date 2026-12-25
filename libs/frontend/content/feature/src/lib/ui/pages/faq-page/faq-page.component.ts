import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject } from '@angular/core';
import {
  PageSeoService,
  SiteContentService,
  SiteCopyService,
} from '@vfortin/content-web-data-access';
import { TileDirective } from '@vfortin/ui';
import { ContentPageHeroComponent } from '@internal/content-web-feature/lib/ui/components/content-page-hero/content-page-hero.component';
import { FaqListComponent } from '@internal/content-web-feature/lib/ui/components/faq-list/faq-list.component';

/**
 * Component FaqPageComponent
 * @class FaqPageComponent
 *
 * @description
 * « Questions fréquentes », or the title that the owner gave to the section of the home page: every question
 * of the snapshot in editorial order. The page exists only while the snapshot holds a question
 * (`faqMatchGuard`).
 */
@Component({
  selector: 'content-faq-page',
  imports: [ContentPageHeroComponent, FaqListComponent, TileDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="@container/page">
      <content-page-hero
        [title]="heading"
        [ownerTitle]="copy.section('faq').title"
        backLink="/"
        i18n-backLabel="@@collection.home"
        backLabel="Accueil"
      />
      <div class="@container wrap">
        <div
          class="max-w-[832px] animate-arrive px-9 py-3 [animation-delay:50ms] motion-reduce:animate-none @max-[35rem]:px-5 @max-[35rem]:py-2"
          uiTile
        >
          <content-faq-list [entries]="content.faq()" [headingLevel]="2" />
        </div>
      </div>
    </div>
  `,
})
export class FaqPageComponent {
  // #region Properties
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  protected readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  protected readonly heading: string = $localize`:@@section.faq:Questions fréquentes`;
  // #endregion

  // #region Constructor
  /**
   * Writes the search metadata of the page (D42), those of the owner before those of the site, and removes
   * them when it leaves.
   */
  public constructor() {
    const seo: PageSeoService = inject<PageSeoService>(PageSeoService);
    effect((): void =>
      seo.website({
        title:
          this.copy.text('seo.faq.title') ??
          $localize`:@@route.faq:Questions fréquentes — Valentin Fortin`,
        description:
          this.copy.text('seo.faq.description') ??
          $localize`:@@faq.description:Réponses de Valentin Fortin, développeur web fullstack, aux questions les plus fréquentes sur son travail.`,
        path: '/faq',
      }),
    );
    inject<DestroyRef>(DestroyRef).onDestroy((): void => seo.clear());
  }
  // #endregion
}
