import {
  type Signal,
  type WritableSignal,
  DestroyRef,
  ChangeDetectionStrategy,
  Component,
  LOCALE_ID,
  computed,
  effect,
  inject,
  linkedSignal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, type ParamMap } from '@angular/router';
import { lucideSearch } from '@ng-icons/lucide';
import {
  PageSeoService,
  SiteContentService,
  SiteCopyService,
} from '@vfortin/content-web-data-access';
import { ProjectCardComponent, TECHS, publicationTags, techKey } from '@vfortin/content-web-ui';
import {
  buildFacetViews,
  DATA_TABLE_LABELS,
  EmptyDescriptionDirective,
  EmptyDirective,
  EmptyHeaderDirective,
  EmptyMediaDirective,
  EmptyTitleDirective,
  hasActiveFilters,
  KeyComponent,
  matchesFacets,
  matchesSearch,
  type DataTableFacet,
  type DataTableFacetOption,
  type DataTableFacetView,
  type DataTableLabels,
  type DataTableState,
} from '@vfortin/ui';
import { ArticleFiltersComponent } from '@internal/content-web-feature/lib/ui/components/article-filters/article-filters.component';
import { ContentPageHeroComponent } from '@internal/content-web-feature/lib/ui/components/content-page-hero/content-page-hero.component';

type ArticleFilters = Pick<DataTableState, 'search' | 'facets'>;
type Publication = ReturnType<SiteContentService['publications']>[number];

/** Public article catalogue with URL-backed search and facets. */
@Component({
  selector: 'content-list-page',
  imports: [
    ArticleFiltersComponent,
    ContentPageHeroComponent,
    EmptyDescriptionDirective,
    EmptyDirective,
    EmptyHeaderDirective,
    EmptyMediaDirective,
    EmptyTitleDirective,
    KeyComponent,
    ProjectCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="@container/page">
      <content-page-hero
        [title]="heading"
        [ownerTitle]="copy.text('articles.title')"
        backLink="/"
        [backLabel]="homeLabel"
      />
      <section class="@container wrap">
        <div
          class="grid grid-cols-1 gap-10 @min-[64rem]/page:grid-cols-[220px_minmax(0,1fr)] @min-[64rem]/page:gap-16"
        >
          <!-- As high as the window at most: a longer list scrolls on its own, its focus rings inside. -->
          <content-article-filters
            class="animate-arrive [animation-delay:50ms] motion-reduce:animate-none @min-[64rem]/page:sticky @min-[64rem]/page:top-24 @min-[64rem]/page:-mx-4 @min-[64rem]/page:-mt-1 @min-[64rem]/page:max-h-[calc(100svh-7rem)] @min-[64rem]/page:self-start @min-[64rem]/page:overflow-y-auto @min-[64rem]/page:overscroll-contain @min-[64rem]/page:px-4 @min-[64rem]/page:py-1"
            [state]="filters()"
            [facets]="facetViews()"
            [labels]="filterLabels"
            [result]="resultCount()"
            controls="article-results"
            pictured="tag"
            (searchChanged)="changeSearch($event)"
            (facetChanged)="changeFacet($event.id, $event.values)"
            (resetRequested)="changeFilters({ search: '', facets: {} })"
          />
          <div
            class="grid grid-cols-2 content-start gap-x-8 gap-y-16 @max-[48rem]/page:grid-cols-1 @max-[48rem]/page:gap-y-12"
            id="article-results"
          >
            @if (items().length > 0) {
              <!-- The titles of the cards are one level under it. -->
              <h2 class="sr-only" i18n="@@articles.results">Résultats</h2>
            }
            @for (item of items(); track item.slug) {
              <content-project-card
                [project]="item"
                [link]="['/articles', item.slug]"
                [kind]="item.kind"
              />
            } @empty {
              <div uiEmpty class="col-span-full">
                <div uiEmptyHeader>
                  @if (filtersActive()) {
                    <div uiEmptyMedia><ui-key size="lg" [icon]="searchIcon" /></div>
                    <h2 uiEmptyTitle>{{ filterLabels.noResults }}</h2>
                    <p uiEmptyDescription>{{ filterLabels.noResultsHint }}</p>
                  } @else {
                    <h2 uiEmptyTitle i18n="@@collection.empty">Aucun contenu à afficher.</h2>
                  }
                </div>
              </div>
            }
          </div>
        </div>
      </section>
    </div>
  `,
})
export class ContentListPageComponent {
  private readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);
  private readonly route: ActivatedRoute = inject<ActivatedRoute>(ActivatedRoute);
  private readonly router: Router = inject<Router>(Router);
  private readonly params: Signal<ParamMap> = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  private readonly collator: Intl.Collator = new Intl.Collator(inject<string>(LOCALE_ID));

  protected readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);
  protected readonly homeLabel: string = $localize`:@@collection.home:Accueil`;
  protected readonly searchIcon: typeof lucideSearch = lucideSearch;
  protected readonly filterLabels: DataTableLabels = {
    ...DATA_TABLE_LABELS,
    searchLabel: $localize`:@@articles.searchLabel:Rechercher des articles`,
  };
  protected readonly heading: string = $localize`:@@section.articles:Articles`;
  private readonly publications: Signal<readonly Publication[]> = computed(() =>
    this.content.publications().map((article) => ({
      ...article,
      taxonomy: {
        ...article.taxonomy,
        tags: publicationTags(article.taxonomy.tags, article.techs),
      },
    })),
  );

  /** Tags are technologies unless the owner adds a subject of their own. */
  private readonly tagsAreTechnologies: Signal<boolean> = computed<boolean>((): boolean =>
    this.publications().every((article) =>
      article.taxonomy.tags.every((tag): boolean => Object.hasOwn(TECHS, tag.key)),
    ),
  );

  private readonly facets: Signal<readonly DataTableFacet<Publication>[]> = computed(() => {
    const articles: readonly Publication[] = this.publications();
    return [
      {
        id: 'category',
        label: $localize`:@@articles.category:Catégorie`,
        value: (article): string => article.taxonomy.category.key,
        options: this.options([
          this.content.projectCategory,
          ...articles.map((article) => article.taxonomy.category),
        ]),
      },
      {
        id: 'tag',
        label: this.tagsAreTechnologies()
          ? $localize`:@@articles.technologies:Technologies`
          : $localize`:@@articles.tags:Technologies et sujets`,
        value: (article): string[] => article.taxonomy.tags.map((tag): string => tag.key),
        options: this.options(articles.flatMap((article) => article.taxonomy.tags)),
      },
    ];
  });
  protected readonly filters: WritableSignal<ArticleFilters> = linkedSignal(() => {
    const params: ParamMap = this.params();
    const facets: Record<string, readonly string[]> = {};
    for (const facet of this.facets()) {
      const keys: Set<string> = new Set(facet.options?.map((option) => option.value));
      const requested: string[] = params.getAll(facet.id);
      const values: string[] = [
        ...new Set(facet.id === 'tag' ? requested.map(techKey) : requested),
      ].filter((key) => keys.has(key));
      if (values.length) facets[facet.id] = values;
    }
    return { search: params.get('q') ?? '', facets };
  });
  protected readonly filtersActive: Signal<boolean> = computed(() =>
    hasActiveFilters(this.filters()),
  );
  private readonly searched: Signal<readonly Publication[]> = computed(() => {
    const query: string = this.filters().search;
    return this.publications().filter((article) =>
      matchesSearch(
        [
          article.title,
          article.summary,
          article.lead,
          article.taxonomy.category.label,
          ...article.taxonomy.tags.flatMap((tag) => [tag.label, tag.key]),
        ],
        query,
      ),
    );
  });
  protected readonly facetViews: Signal<readonly DataTableFacetView[]> = computed(() =>
    buildFacetViews(
      this.facets(),
      this.publications(),
      this.searched(),
      this.filters().facets,
      this.collator,
    ),
  );
  protected readonly items: Signal<readonly Publication[]> = computed(() =>
    this.searched().filter((article) =>
      matchesFacets(article, this.facets(), this.filters().facets),
    ),
  );
  protected readonly resultCount: Signal<string> = computed(() => {
    const count: number = this.items().length;
    if (count === 0) return this.filterLabels.noResults;
    return count === 1
      ? $localize`:@@articles.resultOne:1 article`
      : $localize`:@@articles.resultCount:${count}:COUNT: articles`;
  });

  public constructor() {
    const seo: PageSeoService = inject<PageSeoService>(PageSeoService);
    inject<DestroyRef>(DestroyRef).onDestroy(() => seo.clear());
    effect(() =>
      seo.website({
        title:
          this.copy.text('seo.articles.title') ??
          $localize`:@@route.articles:Articles — Valentin Fortin`,
        description:
          this.copy.text('seo.articles.description') ??
          $localize`:@@articles.description:Études de cas et articles de Valentin Fortin, à filtrer par catégorie ou par technologie.`,
        path: '/articles',
      }),
    );
  }

  protected changeSearch(search: string): void {
    this.changeFilters({ ...this.filters(), search });
  }

  protected changeFacet(id: string, values: readonly string[]): void {
    this.changeFilters({ ...this.filters(), facets: { ...this.filters().facets, [id]: values } });
  }

  /** Renders input immediately and writes the complete filter selection in the current history entry. */
  protected changeFilters(state: ArticleFilters): void {
    this.filters.set(state);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParamsHandling: 'merge',
      queryParams: {
        q: state.search || null,
        category: state.facets['category']?.length ? state.facets['category'] : null,
        tag: state.facets['tag']?.length ? state.facets['tag'] : null,
      },
      replaceUrl: true,
      scroll: 'manual',
    });
  }

  /** Distinct terms, those that the most articles carry first, then in alphabetical order. */
  private options(terms: readonly { key: string; label: string }[]): DataTableFacetOption[] {
    const uses: Map<string, { label: string; count: number }> = new Map();
    for (const { key, label } of terms)
      uses.set(key, { label, count: (uses.get(key)?.count ?? 0) + 1 });
    return [...uses]
      .sort(([, a], [, b]) => b.count - a.count || this.collator.compare(a.label, b.label))
      .map(([value, { label }]) => ({ value, label }));
  }
}
