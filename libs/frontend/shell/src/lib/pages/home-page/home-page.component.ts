import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  type ElementRef,
  type Signal,
  type WritableSignal,
  afterRenderEffect,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ContactSectionComponent, type ContactTexts } from '@vfortin/contact-web-feature';
import {
  PageSeoService,
  SiteContentService,
  SiteCopyService,
} from '@vfortin/content-web-data-access';
import { ContentSectionsComponent, HeroSectionComponent } from '@vfortin/content-web-feature';
import { bindPunctuation } from '@vfortin/ui';
import { SITE_DESCRIPTION } from '@internal/web-shell/lib/layout/site-layout/constants/site-description.constants';
import { leavesPhoneHeader } from '@internal/web-shell/lib/layout/site-layout/utils/phone-action/phone-action.utils';
import { HOME_TITLE } from '@internal/web-shell/lib/pages/home-page/constants/home-title.constants';

/**
 * Component HomePageComponent
 * @class HomePageComponent
 *
 * @description
 * Composes the public hero and content sections with the contact section deferred until it approaches
 * the viewport while preserving prerendered markup for hydration. The contact section receives the
 * public links, the CV, the availability and the texts of the owner from the content snapshot, since the
 * contact context reads no content library.
 */
@Component({
  selector: 'app-home-page',
  imports: [ContactSectionComponent, ContentSectionsComponent, HeroSectionComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <content-hero-section [contactOnPhone]="contactOnPhone()" />
    <content-sections />
    <!-- Below the fold: prerendered HTML, code (form, HTTP, store) loaded on approach, early enough to arrive with a movement. -->
    <div [class.min-h-screen]="held()" #end>
      @defer (hydrate on viewport({ rootMargin: '400px 0px' })) {
        <contact-section
          [links]="content.profile().links"
          [texts]="texts()"
          [cv]="content.cv()"
          [availability]="availability()"
        />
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

  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  /** Texts of the owner for the contact (D61). */
  protected readonly texts: Signal<ContactTexts> = computed<ContactTexts>((): ContactTexts => {
    const { title, intro } = this.copy.section('contact');
    return {
      title: bindPunctuation(title),
      intro: bindPunctuation(intro),
      send: bindPunctuation(this.copy.text('contact.send')),
      sentTitle: bindPunctuation(this.copy.text('contact.sentTitle')),
      subjectJob: this.copy.text('contact.subjectJob'),
      subjectProject: this.copy.text('contact.subjectProject'),
      subjectOther: this.copy.text('contact.subjectOther'),
    };
  });

  protected readonly availability: Signal<string | null> = computed<string | null>(
    (): string | null => bindPunctuation(this.content.site().availability),
  );

  /** Whether the first screen of a phone carries the contact, under a label of the owner that its header cannot hold. */
  protected readonly contactOnPhone: Signal<boolean> = computed<boolean>((): boolean =>
    leavesPhoneHeader(this.copy.text('hero.contact') ?? ''),
  );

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
   * Writes the title, the description, the canonical, `hreflang` and Open Graph tags of the home page (D42),
   * prerendering included, and removes them when the page leaves. Holds the height of the contact until it is
   * laid out.
   */
  public constructor() {
    const seo: PageSeoService = inject<PageSeoService>(PageSeoService);
    effect((): void =>
      seo.website({
        title: this.copy.text('seo.home.title') ?? HOME_TITLE,
        description: this.copy.text('seo.home.description') ?? SITE_DESCRIPTION,
        path: '/',
      }),
    );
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
