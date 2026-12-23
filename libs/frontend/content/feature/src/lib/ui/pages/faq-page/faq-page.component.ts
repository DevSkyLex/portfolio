import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { PageSeoService, SiteContentService } from '@vfortin/content-web-data-access';
import { ContentPageHeroComponent } from '@internal/content-web-feature/lib/ui/components/content-page-hero/content-page-hero.component';
import { FaqListComponent } from '@internal/content-web-feature/lib/ui/components/faq-list/faq-list.component';

/**
 * Component FaqPageComponent
 * @class FaqPageComponent
 *
 * @description
 * « Questions fréquentes »: every question of the snapshot in editorial order. The page exists only while
 * the snapshot holds a question (`faqMatchGuard`).
 */
@Component({
  selector: 'content-faq-page',
  imports: [ContentPageHeroComponent, FaqListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="@container/page">
      <content-page-hero
        [title]="heading"
        backLink="/"
        i18n-backLabel="@@collection.home"
        backLabel="Accueil"
      />
      <div class="@container wrap">
        <content-faq-list class="max-w-[760px]" [entries]="content.faq()" [headingLevel]="2" />
      </div>
    </div>
  `,
})
export class FaqPageComponent {
  // #region Properties
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  protected readonly heading: string = $localize`:@@section.faq:Questions fréquentes`;
  // #endregion

  // #region Constructor
  /** Writes the search metadata of the page (D42) and removes them when it leaves. */
  public constructor() {
    const seo: PageSeoService = inject<PageSeoService>(PageSeoService);
    seo.website({
      title: $localize`:@@route.faq:Questions fréquentes — Valentin Fortin`,
      description: this.heading,
      path: '/faq',
    });
    inject<DestroyRef>(DestroyRef).onDestroy((): void => seo.clear());
  }
  // #endregion
}
