import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  output,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideGripVertical, lucideImage, lucideStar } from '@ng-icons/lucide';
import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import {
  ButtonDirective,
  ITEM_IMPORTS,
  SkeletonDirective,
  SORTABLE_IMPORTS,
  TooltipDirective,
  bindPunctuation,
  type SortableMove,
} from '@vfortin/ui';
import { ProjectStatusComponent } from '@internal/content-web-feature-admin/lib/ui/components/project-status/project-status.component';
import { projectThumbnail } from '@internal/content-web-feature-admin/lib/utils/project-thumbnail/project-thumbnail.utils';
import {
  siteOrder,
  type SiteOrder,
} from '@internal/content-web-feature-admin/lib/utils/site-order/site-order.utils';

/**
 * Interface OrderGroup
 *
 * @description
 * Publications that the site lists together, sorted among themselves.
 */
interface OrderGroup {
  readonly kind: 'article' | 'project';
  readonly label: string;
  readonly projects: readonly AdminProject[];
}

/**
 * Component ProjectOrderDataviewComponent
 * @class ProjectOrderDataviewComponent
 *
 * @description
 * Every publication in the order of the site, under a line that first says what this order changes there. The rows,
 * edge to edge and apart by hairlines, move by their grip, with the pointer or its arrow keys (`uiSortableList`), the focus staying on the grip after a
 * keyboard move. The site lists the articles before the projects whatever their places in the stored order: when there
 * are both, each part is a list of its own, named, so that no move is without effect. It reports the moves in the
 * places of the complete list; the page stores them.
 */
@Component({
  selector: 'content-project-order-dataview',
  imports: [
    ButtonDirective,
    ITEM_IMPORTS,
    NgIcon,
    ProjectStatusComponent,
    SORTABLE_IMPORTS,
    SkeletonDirective,
    TooltipDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './project-order-dataview.component.html',
})
export class ProjectOrderDataviewComponent {
  // #region Properties
  /**
   * Property projects
   * @readonly
   *
   * @description
   * Every publication, in the stored order: a move shows here before its `position` fields change.
   *
   * @type {InputSignal<readonly AdminProject[]>}
   */
  public readonly projects: InputSignal<readonly AdminProject[]> =
    input.required<readonly AdminProject[]>();

  /**
   * Property loading
   * @readonly
   *
   * @description
   * Whether the list is loading: placeholder rows replace an empty list.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly loading: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property writing
   * @readonly
   *
   * @description
   * Whether a write is running: the rows do not move meanwhile. The grips only say so (`aria-disabled`), since a
   * disabled button would drop the focus of a keyboard move.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly writing: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property moved
   * @readonly
   *
   * @description
   * Emits each move, its two places being those of the complete list.
   *
   * @type {OutputEmitterRef<SortableMove>}
   */
  public readonly moved: OutputEmitterRef<SortableMove> = output<SortableMove>();

  /**
   * Property groups
   * @readonly
   *
   * @description
   * The parts that have publications, in the order of the site.
   *
   * @type {Signal<readonly OrderGroup[]>}
   */
  protected readonly groups: Signal<readonly OrderGroup[]> = computed<readonly OrderGroup[]>(
    (): readonly OrderGroup[] => {
      const { articles, projects }: SiteOrder = siteOrder(this.projects());
      const groups: readonly OrderGroup[] = [
        {
          kind: 'article',
          label: $localize`:@@admin.articles.order.articles:Articles`,
          projects: articles,
        },
        {
          kind: 'project',
          label: $localize`:@@admin.articles.order.projects:Projets`,
          projects,
        },
      ];
      return groups.filter((group: OrderGroup): boolean => group.projects.length > 0);
    },
  );

  /**
   * Property hint
   * @readonly
   *
   * @description
   * What the order changes on the site: the « Articles » page follows it, the home page takes its projects from it.
   *
   * @type {Signal<string>}
   */
  protected readonly hint: Signal<string> = computed<string>((): string =>
    this.groups().some(({ kind }: OrderGroup): boolean => kind === 'project')
      ? $localize`:@@admin.articles.order.hint.projects:La page Articles du site suit cet ordre. L’accueil montre les quatre premiers projets, en commençant par celui mis en avant.`
      : $localize`:@@admin.articles.order.hint.articles:La page Articles du site suit cet ordre.`,
  );

  /**
   * Property bind
   * @readonly
   *
   * @description
   * Keeps the French punctuation with its word: a wrapped title never starts a line with its question mark.
   *
   * @type {typeof bindPunctuation}
   */
  protected readonly bind: typeof bindPunctuation = bindPunctuation;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icons of the rows.
   */
  protected readonly icons: {
    readonly featured: typeof lucideStar;
    readonly grip: typeof lucideGripVertical;
    readonly image: typeof lucideImage;
  } = { featured: lucideStar, grip: lucideGripVertical, image: lucideImage } as const;

  /**
   * Property skeletonWidths
   * @readonly
   *
   * @description
   * Width of the placeholder title in each loading row.
   *
   * @type {readonly string[]}
   */
  protected readonly skeletonWidths: readonly string[] = ['w-2/5', 'w-1/2', 'w-1/3', 'w-2/5'];

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, searched for the grip of a row.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus moves after a keyboard move.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Methods
  /**
   * Method focusHandle
   * @method focusHandle
   *
   * @description
   * Focuses the grip of a publication once the list is rendered: moving its row in the page drops the focus. A
   * focus that the user moved to another control stays there.
   *
   * @param {AdminProject} project - Publication of the row.
   *
   * @returns {void}
   */
  public focusHandle(project: AdminProject): void {
    // A refusal may come after the page is left: the hook refuses a destroyed view with an error.
    if (this.injector.get<DestroyRef>(DestroyRef).destroyed) return;
    afterNextRender(
      {
        read: (): void => {
          const { activeElement, body }: Document = this.host.ownerDocument;
          if (activeElement && activeElement !== body) return;
          [...this.host.querySelectorAll<HTMLButtonElement>('button[data-entry-handle]')]
            .find(
              (button: HTMLButtonElement): boolean => button.dataset['entryHandle'] === project.id,
            )
            ?.focus();
        },
      },
      { injector: this.injector },
    );
  }

  /**
   * Method move
   * @method move
   *
   * @description
   * Reports a move within a part in the places of the complete list, where the row takes the place of the one it
   * passed.
   *
   * @param {OrderGroup} group - Part sorted.
   * @param {SortableMove} move - Places within the part.
   *
   * @returns {void}
   */
  protected move(group: OrderGroup, move: SortableMove): void {
    const moved: AdminProject | undefined = group.projects[move.previousIndex];
    const passed: AdminProject | undefined = group.projects[move.currentIndex];
    if (!moved || !passed) return;
    const all: readonly AdminProject[] = this.projects();
    this.moved.emit({
      previousIndex: all.indexOf(moved),
      currentIndex: all.indexOf(passed),
      keyboard: move.keyboard,
    });
    if (move.keyboard) this.focusHandle(moved);
  }

  /**
   * Method moveLabel
   * @method moveLabel
   *
   * @description
   * Accessible name of the grip of a row.
   *
   * @param {AdminProject} project - Publication of the row.
   *
   * @returns {string} Label naming the publication by its French title.
   */
  protected moveLabel(project: AdminProject): string {
    return $localize`:@@admin.articles.order.move:Déplacer «\u00a0${project.title.fr}:title:\u00a0»`;
  }

  /**
   * Method thumbnail
   * @method thumbnail
   *
   * @description
   * Picture of a row.
   *
   * @param {AdminProject} project - Publication of the row.
   *
   * @returns {string | null} URL, or `null` without a cover.
   */
  protected thumbnail(project: AdminProject): string | null {
    return projectThumbnail(project);
  }
  // #endregion
}
