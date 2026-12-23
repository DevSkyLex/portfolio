import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  type Signal,
  type WritableSignal,
  afterRenderEffect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ContactSectionComponent } from '@vfortin/contact-web-feature';
import { PageSeoService, SiteContentService } from '@vfortin/content-web-data-access';
import { ContentSectionsComponent, HeroSectionComponent } from '@vfortin/content-web-feature';
import { SITE_DESCRIPTION } from '@internal/web-shell/lib/layout/site-layout/constants/site-description.constants';
import { HOME_TITLE } from '@internal/web-shell/lib/pages/home-page/constants/home-title.constants';

/**
 * Component HomePageComponent
 * @class HomePageComponent
 *
 * @description
 * Composes the public hero and content sections with the contact section deferred until it approaches
 * the viewport while preserving prerendered markup for hydration. The contact section receives the
 * public links from the content snapshot, since the contact context reads no content library.
 */
@Component({
  selector: 'app-home-page',
  imports: [ContactSectionComponent, ContentSectionsComponent, HeroSectionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <content-hero-section />
    <content-sections />
    <!-- Below the fold: prerendered HTML, code (form, HTTP, store) loaded on approach. -->
    <div [class.min-h-screen]="held()" #end>
      @defer (hydrate on viewport) {
        <contact-section [links]="content.profile().links" />
      } @placeholder {
        <div class="min-h-screen scroll-mt-(--section-anchor)" id="contact" #placeholder></div>
      }
    </div>
  `,
})
export class HomePageComponent {
  // #region Properties
  /**
   * Property content
   * @readonly
   *
   * @description
   * Snapshot content, read once the public route has loaded it.
   *
   * @type {SiteContentService}
   */
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  /** End of the page: the contact, or the placeholder it replaces. */
  private readonly end: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('end');

  /** Rendered only for a visit that starts on another page: the prerendered page holds the contact. */
  private readonly placeholder: Signal<ElementRef<HTMLElement> | undefined> =
    viewChild<ElementRef<HTMLElement>>('placeholder');

  /**
   * Property held
   * @readonly
   *
   * @description
   * Whether the end of the page keeps the height of the placeholder. Safari lays a new container out empty
   * before its content: without this height the page would be too short for a moment, and a reader who
   * followed a link to the contact would be left above it.
   *
   * @type {WritableSignal<boolean>}
   */
  protected readonly held: WritableSignal<boolean> = signal<boolean>(false);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Writes the canonical, `hreflang` and Open Graph tags of the home page (D42), prerendering included,
   * and removes them when the page leaves. Holds the height of the contact until it is laid out.
   */
  public constructor() {
    const seo: PageSeoService = inject<PageSeoService>(PageSeoService);
    seo.website({ title: HOME_TITLE, description: SITE_DESCRIPTION, path: '/' });
    inject<DestroyRef>(DestroyRef).onDestroy((): void => seo.clear());
    afterRenderEffect({
      read: (): void => {
        if (this.placeholder()) this.held.set(true);
        // Reading the height lays the contact out, content included, while the page still holds.
        else if (this.held() && this.end().nativeElement.offsetHeight > 0) this.held.set(false);
      },
    });
  }
  // #endregion
}
