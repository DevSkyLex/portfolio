import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  untracked,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { Router, Scroll, type Params } from '@angular/router';
import { PageSeoService, SiteContentService } from '@vfortin/content-web-data-access';
import {
  ARTICLE_TYPOGRAPHY,
  ArticleBlocksComponent,
  ProjectCardComponent,
} from '@vfortin/content-web-ui';
import {
  RevealDirective,
  ScrollFrameService,
  TextRevealDirective,
  bindPunctuation,
} from '@vfortin/ui';
import type { Subscription } from 'rxjs';
import { ArticleContentsComponent } from '@internal/content-web-feature/lib/ui/components/article-contents/article-contents.component';
import { ArticleHeaderComponent } from '@internal/content-web-feature/lib/ui/components/article-header/article-header.component';
import { PROJECT_REVEAL_CLASSES } from '@internal/content-web-feature/lib/ui/pages/project-page/constants/project-reveal-classes.constants';

type Publication = ReturnType<SiteContentService['publication']>;
type Neighbour = NonNullable<ReturnType<SiteContentService['neighbours']>>['next'];

/**
 * Component ProjectPageComponent
 * @class ProjectPageComponent
 *
 * @description
 * Renders the selected case study from its article document (D40): the introduction, one section per
 * level-2 heading with its table-of-contents entry and scrollspy, and links to adjacent articles.
 */
@Component({
  selector: 'content-project-page',
  imports: [
    ArticleBlocksComponent,
    ArticleContentsComponent,
    ArticleHeaderComponent,
    ProjectCardComponent,
    RevealDirective,
    TextRevealDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './project-page.component.html',
})
export class ProjectPageComponent {
  // #region Properties
  /**
   * Property slug
   * @readonly
   *
   * @description
   * Required project slug bound from the router parameter.
   *
   * @type {InputSignal<string>}
   */
  public readonly slug: InputSignal<string> = input.required<string>();

  /**
   * Property content
   * @readonly
   *
   * @description
   * Public content service used to resolve the route article and its neighbours.
   *
   * @type {SiteContentService}
   */
  private readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element queried for article sections observed by the table-of-contents scrollspy.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property project
   * @readonly
   *
   * @description
   * Article matching the current slug, or `null` when the route refers to no project.
   *
   * @type {Signal<ProjectArticle | null>}
   */
  protected readonly project: Signal<Publication> = computed(() =>
    this.content.publication(this.slug()),
  );
  protected readonly isProject: Signal<boolean> = computed(
    () => this.project()?.kind === 'project',
  );
  protected readonly backQueryParams: Signal<Params | null> = computed(() =>
    this.isProject() ? { category: this.content.projectCategory.key } : null,
  );
  protected readonly backLabel: Signal<string> = computed(() =>
    this.isProject()
      ? $localize`:@@project.back:Tous les projets`
      : $localize`:@@article.back:Tous les articles`,
  );
  protected readonly othersLabel: Signal<string> = computed(() =>
    this.isProject()
      ? $localize`:@@project.others:Autres projets`
      : $localize`:@@article.others:Autres articles`,
  );

  /** Text under the title: its size on a phone breaks a line every few words. */
  protected readonly lead: Signal<string> = computed<string>((): string =>
    // « à » and « y » stay with the word that follows.
    bindPunctuation(this.project()?.lead ?? '').replace(/ ([ày]) /g, ' $1\u00a0'),
  );

  /** What the project was, in the words a reader looks for; the parts left empty are not listed. */
  protected readonly facts: Signal<readonly { readonly label: string; readonly value: string }[]> =
    computed(() => {
      const publication: Publication = this.project();
      if (!publication) return [];
      if (!this.isProject()) {
        return [
          {
            label: $localize`:@@articles.category:Catégorie`,
            value: publication.taxonomy.category.label,
          },
        ];
      }
      return [
        { label: $localize`:@@project.role:Rôle`, value: publication.role },
        { label: $localize`:@@project.client:Client`, value: publication.client },
        { label: $localize`:@@project.period:Période`, value: publication.periodLabel },
        { label: $localize`:@@project.place:Support`, value: publication.place },
      ].filter((fact): boolean => fact.value !== '');
    });

  /**
   * Property sections
   * @readonly
   *
   * @description
   * Sections of the current article; a new array whenever the route moves to another project, which
   * restarts the scrollspy.
   *
   * @type {Signal<NonNullable<ReturnType<SiteContentService['project']>>['sections']>}
   */
  protected readonly sections: Signal<
    NonNullable<ReturnType<SiteContentService['project']>>['sections']
  > = computed<NonNullable<ReturnType<SiteContentService['project']>>['sections']>(
    (): NonNullable<ReturnType<SiteContentService['project']>>['sections'] =>
      this.project()?.sections ?? [],
  );

  /** Next then previous publication in the content service's navigation order, each once. */
  protected readonly others: Signal<readonly Neighbour[]> = computed<readonly Neighbour[]>(
    (): readonly Neighbour[] => {
      const around: ReturnType<SiteContentService['neighbours']> = this.content.neighbours(
        this.slug(),
        this.isProject() ? 'projects' : 'articles',
      );
      if (!around) return [];
      return around.next.slug === around.previous.slug
        ? [around.next]
        : [around.next, around.previous];
    },
  );

  /**
   * Property active
   * @readonly
   *
   * @description
   * Identifier of the section marked in the table of contents; back on the first section whenever the
   * article changes, `null` for an article without sections.
   *
   * @type {WritableSignal<string | null>}
   */
  protected readonly active: WritableSignal<string | null> = linkedSignal<string | null>(
    (): string | null => this.sections()[0]?.id ?? null,
  );

  /**
   * Property typography
   * @readonly
   *
   * @description
   * Classes of the article nodes, shared with the renderer and the administrator editor.
   *
   * @type {typeof ARTICLE_TYPOGRAPHY}
   */
  protected readonly typography: typeof ARTICLE_TYPOGRAPHY = ARTICLE_TYPOGRAPHY;

  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  /**
   * Property reveal
   * @readonly
   *
   * @description
   * Classes of the one-time arrival of a block, which `uiReveal` holds back with `data-waiting`.
   *
   * @type {string}
   */
  protected readonly reveal: string = PROJECT_REVEAL_CLASSES;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Writes the article's search and sharing metadata (D42) whenever the route moves to another
   * project, prerendering included, and removes them when the page leaves; in the browser, observes the
   * rendered sections again after every change of article.
   */
  public constructor() {
    const seo: PageSeoService = inject<PageSeoService>(PageSeoService);
    effect((): void => {
      const project: Publication = this.project();
      if (project) seo.project(project);
    });
    inject<DestroyRef>(DestroyRef).onDestroy((): void => seo.clear());

    const document: Document = inject<Document>(DOCUMENT);
    const frames: ScrollFrameService = inject<ScrollFrameService>(ScrollFrameService);
    const router: Router = inject<Router>(Router);
    // Runs after the sections of the current article are in the DOM; the cleanup releases the
    // scroll task of the previous article, and the last one on destruction.
    afterRenderEffect((onCleanup: (cleanup: () => void) => void): void => {
      if (this.sections().length === 0) return;
      const window: (Window & typeof globalThis) | null = document.defaultView;
      if (window) onCleanup(untracked(() => this.spy(window, frames, router)));
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method spy
   * @method spy
   *
   * @description
   * Marks the last section to reach the reading line. In a tall window the page ends before its last sections reach
   * that line, which then goes down to them over the end of the scroll. While following a fragment, its section stays
   * marked and its title stays in place if blocks above it change size after hydration, until the reader acts: the wheel, a
   * touch, the pointer (a drag of the scrollbar included) or a key. A scroll position alone does not
   * tell, since the browser's own glide to the fragment still moves the page after a correction. The position
   * that the history gives back is kept in the same way: the diagrams are drawn after it, and the page is
   * only then as high as it was.
   *
   * @param {Window} window - Window owning the rendered article document.
   * @param {ScrollFrameService} frames - Shared scroll and resize scheduler.
   * @param {Router} router - Source of fragment navigation and history restoration events.
   *
   * @returns {() => void} Cleanup callback for the scroll task, observation and listeners.
   */
  private spy(
    window: Window & typeof globalThis,
    frames: ScrollFrameService,
    router: Router,
  ): () => void {
    const sections: HTMLElement[] = Array.from(
      this.host.querySelectorAll<HTMLElement>('[data-spy]'),
    ).reverse();
    const first: HTMLElement | undefined = sections.at(-1);
    if (!first) return (): void => undefined;
    const root: HTMLElement = window.document.documentElement;
    const target = (id: string | null): HTMLElement | undefined =>
      sections.find((element: HTMLElement): boolean => element.id === id);
    let anchored: HTMLElement | undefined = target(router.routerState.snapshot.root.fragment);
    let previousTop: number | null = null;
    let returned: number | null = null;
    let height: number = 0;
    let destination: number | null = null;
    let next: string = first.id;
    const remove: () => void = frames.add({
      read: (): void => {
        destination = null;
        const scrollLimit: number = root.scrollHeight - window.innerHeight;
        if (scrollLimit <= 0) {
          next = first.id;
          return;
        }
        const offset: number =
          Number.parseFloat(window.getComputedStyle(first).scrollMarginTop) || 0;
        const scrollY: number = window.scrollY;
        const resized: boolean = height !== root.scrollHeight;
        height = root.scrollHeight;
        if (returned !== null && resized) {
          const desired: number = Math.min(returned, scrollLimit);
          if (Math.abs(desired - scrollY) > 1) {
            destination = desired;
            return;
          }
        }
        if (anchored) {
          const top: number = anchored.getBoundingClientRect().top + scrollY;
          const desired: number = Math.max(0, Math.min(top - offset, scrollLimit));
          const moved: boolean = previousTop === null || top !== previousTop;
          previousTop = top;
          if (moved && Math.abs(desired - scrollY) > 1) destination = desired;
          next = anchored.id;
          return;
        }
        const last: number = sections[0]?.getBoundingClientRect().top ?? 0;
        // What the last section still lacks at the end of the page, given back over as many pixels.
        const lack: number = Math.max(0, last + scrollY - offset - scrollLimit);
        const left: number = (scrollLimit - scrollY) / Math.min(lack, scrollLimit);
        const line: number = offset + (lack > 0 ? lack * Math.max(0, 1 - left) : 0);
        // Fractional CSS positions can round to a neighbouring pixel when the browser scrolls.
        const section: HTMLElement | undefined = sections.find(
          (element: HTMLElement): boolean => element.getBoundingClientRect().top <= line + 1,
        );
        next = section?.id ?? first.id;
      },
      write: (): boolean => {
        if (destination !== null) window.scrollTo({ top: destination, behavior: 'instant' });
        const changed: boolean = this.active() !== next;
        if (changed) this.active.set(next);
        return changed || destination !== null;
      },
    });
    const navigation: Subscription = router.events.subscribe((event): void => {
      if (!(event instanceof Scroll)) return;
      anchored = event.position ? undefined : target(event.anchor);
      returned = event.position?.[1] ?? null;
      previousTop = null;
      height = 0;
      frames.request();
    });
    const interactions: AbortController = new window.AbortController();
    const release = (): void => {
      anchored = undefined;
      returned = null;
    };
    for (const event of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
      window.addEventListener(event, release, { passive: true, signal: interactions.signal });
    }
    const observer: ResizeObserver | null =
      typeof window.ResizeObserver === 'undefined'
        ? null
        : new window.ResizeObserver(frames.request);
    for (const section of sections) observer?.observe(section);
    observer?.observe(root);
    return (): void => {
      observer?.disconnect();
      interactions.abort();
      navigation.unsubscribe();
      remove();
    };
  }
  // #endregion
}
