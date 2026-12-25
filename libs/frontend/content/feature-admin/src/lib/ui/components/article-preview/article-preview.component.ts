import { Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  untracked,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import {
  PROJECT_ARTICLE_CATEGORY,
  type ArticleSection,
  type EditorialArticle,
} from '@vfortin/content-web-data-access/admin';
import {
  ARTICLE_TYPOGRAPHY,
  ArticleBlocksComponent,
  ArticlePanelComponent,
  type ArticleFact,
} from '@vfortin/content-web-ui';
import { ScrollFrameService, bindPunctuation, type ContentLocale } from '@vfortin/ui';
import { ARTICLE_PREVIEW_ROOM } from '@internal/content-web-feature-admin/lib/constants/article-preview-room.constants';
import { ARTICLE_PREVIEW_TEXTS } from '@internal/content-web-feature-admin/lib/constants/article-preview-texts.constants';

/** Distance from the top of the window, in pixels, under which a section is the one being read. */
const READING_LINE: number = 160;

/**
 * Component ArticlePreviewComponent
 * @class ArticlePreviewComponent
 *
 * @description
 * An article as its page of the site shows it (D62), with the same parts (`@vfortin/content-web-ui`), measure and type: one
 * feature may not import another, so the classes of the contents are repeated here. Its layout reads the `page`
 * container of the page that holds it. What leaves the page opens in another tab, and the contents scroll without
 * touching the address, so that the way back still leads to the editor.
 */
@Component({
  selector: 'content-article-preview',
  imports: [ArticleBlocksComponent, ArticlePanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block',
    '[attr.lang]': 'locale()',
    '(click)': 'openApart($event)',
  },
  templateUrl: './article-preview.component.html',
})
export class ArticlePreviewComponent {
  // #region Properties
  /**
   * Property article
   * @readonly
   *
   * @description
   * Article in the language to read.
   *
   * @type {InputSignal<EditorialArticle>}
   */
  public readonly article: InputSignal<EditorialArticle> = input.required<EditorialArticle>();

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the article, which the words around it follow.
   *
   * @type {InputSignal<ContentLocale>}
   */
  public readonly locale: InputSignal<ContentLocale> = input.required<ContentLocale>();

  /**
   * Property lead
   * @readonly
   *
   * @description
   * Text under the title, whose « à » and « y » stay with the word that follows.
   *
   * @type {Signal<string>}
   */
  protected readonly lead: Signal<string> = computed<string>((): string =>
    bindPunctuation(this.article().lead).replace(/ ([ày]) /g, ' $1\u00a0'),
  );

  /**
   * Property facts
   * @readonly
   *
   * @description
   * Facts under the panel: a project tells its role, client, period and platforms, an article its category. The ones
   * left empty are not listed.
   *
   * @type {Signal<readonly ArticleFact[]>}
   */
  protected readonly facts: Signal<readonly ArticleFact[]> = computed<readonly ArticleFact[]>(
    (): readonly ArticleFact[] => {
      const { client, periodLabel, place, role, taxonomy }: EditorialArticle = this.article();
      const locale: ContentLocale = this.locale();
      const facts: readonly ArticleFact[] =
        taxonomy.category.key === PROJECT_ARTICLE_CATEGORY.key
          ? [
              { label: ARTICLE_PREVIEW_TEXTS.role[locale], value: role },
              { label: ARTICLE_PREVIEW_TEXTS.client[locale], value: client },
              { label: ARTICLE_PREVIEW_TEXTS.period[locale], value: periodLabel },
              { label: ARTICLE_PREVIEW_TEXTS.place[locale], value: place },
            ]
          : [{ label: ARTICLE_PREVIEW_TEXTS.category[locale], value: taxonomy.category.label }];
      return facts.filter(({ value }: ArticleFact): boolean => value !== '');
    },
  );

  /**
   * Property active
   * @readonly
   *
   * @description
   * Identifier of the section being read, marked in the contents.
   *
   * @type {WritableSignal<string | null>}
   */
  protected readonly active: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property chosen
   *
   * @description
   * Section picked in the contents and the position it led to: at the end of the page several sections show at once,
   * and the one picked stays marked until the reader scrolls.
   */
  private chosen: { readonly id: string; readonly top: number } | null = null;

  /**
   * Property texts
   * @readonly
   *
   * @description
   * Words of the site around the article.
   */
  protected readonly texts: typeof ARTICLE_PREVIEW_TEXTS = ARTICLE_PREVIEW_TEXTS;

  /**
   * Property room
   * @readonly
   *
   * @description
   * Classes of the two blocks of the page.
   *
   * @type {string}
   */
  protected readonly room: string = ARTICLE_PREVIEW_ROOM;

  /**
   * Property typography
   * @readonly
   *
   * @description
   * Classes of the article nodes, shared with the site and the editor.
   */
  protected readonly typography: typeof ARTICLE_TYPOGRAPHY = ARTICLE_TYPOGRAPHY;

  /**
   * Property bind
   * @readonly
   *
   * @description
   * Keeps the French punctuation with its word.
   */
  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  /**
   * Property host
   * @readonly
   *
   * @description
   * Element whose sections are followed.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property location
   * @readonly
   *
   * @description
   * Writes the address of the page in the links of the contents.
   *
   * @type {Location}
   */
  private readonly location: Location = inject<Location>(Location);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Follows the sections of the article once they are in the page, and again after a change of language.
   */
  public constructor() {
    const frames: ScrollFrameService = inject<ScrollFrameService>(ScrollFrameService);
    afterRenderEffect((onCleanup: (cleanup: () => void) => void): void => {
      this.article();
      untracked((): void => onCleanup(this.follow(frames)));
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method href
   * @method href
   *
   * @description
   * Address of a section, resolved here because the page has a `<base href>`.
   *
   * @param {string} id - Identifier of the section.
   *
   * @returns {string} Address of the page, with the section as its fragment.
   */
  protected href(id: string): string {
    return `${this.location.prepareExternalUrl(this.location.path())}#${id}`;
  }

  /**
   * Method show
   * @method show
   *
   * @description
   * Scrolls to a section of the contents and gives it the focus; a click meant for another tab keeps its way.
   *
   * @param {MouseEvent} event - Click on the entry.
   * @param {string} id - Identifier of the section.
   *
   * @returns {void}
   */
  protected show(event: MouseEvent, id: string): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    const section: HTMLElement | undefined = this.sections().find(
      (candidate: HTMLElement): boolean => candidate.id === id,
    );
    if (!section) return;
    event.preventDefault();
    section.scrollIntoView({ block: 'start', behavior: 'instant' });
    section.focus({ preventScroll: true });
    this.chosen = { id, top: this.host.getBoundingClientRect().top };
    this.active.set(id);
  }

  /**
   * Method openApart
   * @method openApart
   *
   * @description
   * Sends the links of the article to another tab: followed here, they would close the administration. The contents
   * have already handled theirs, and an e-mail address leaves nothing.
   *
   * @param {MouseEvent} event - Click in the article, or the one that a keyboard activation makes.
   *
   * @returns {void}
   */
  protected openApart({ defaultPrevented, target }: MouseEvent): void {
    const link: HTMLAnchorElement | null = target instanceof Element ? target.closest('a') : null;
    if (link && !defaultPrevented && link.protocol !== 'mailto:') link.target = '_blank';
  }

  /**
   * Method sections
   * @method sections
   *
   * @description
   * Sections of the article in the page.
   *
   * @returns {HTMLElement[]} Their elements, in the order of the article.
   */
  private sections(): HTMLElement[] {
    return Array.from(this.host.querySelectorAll<HTMLElement>('[data-section]'));
  }

  /**
   * Method follow
   * @method follow
   *
   * @description
   * Marks the last section to have reached the reading line, or the last one of all at the end of the page.
   *
   * @param {ScrollFrameService} frames - Scheduler shared by what reads the scroll.
   *
   * @returns {() => void} Stops following.
   */
  private follow(frames: ScrollFrameService): () => void {
    const ids: readonly string[] = this.article().sections.map(
      ({ id }: ArticleSection): string => id,
    );
    const sections: HTMLElement[] = this.sections();
    let next: string | null = null;
    return frames.add({
      read: (): void => {
        const { bottom, top }: DOMRect = this.host.getBoundingClientRect();
        if (this.chosen && Math.abs(this.chosen.top - top) < 1 && ids.includes(this.chosen.id)) {
          next = this.chosen.id;
          return;
        }
        this.chosen = null;
        const height: number = this.host.ownerDocument.documentElement.clientHeight;
        const reached: number = sections.filter(
          (section: HTMLElement): boolean => section.getBoundingClientRect().top <= READING_LINE,
        ).length;
        const ended: boolean = top < 0 && bottom <= height + 1;
        next = ids.at(ended ? -1 : Math.max(0, reached - 1)) ?? null;
      },
      write: (): boolean => {
        this.active.set(next);
        return false;
      },
    });
  }
  // #endregion
}
