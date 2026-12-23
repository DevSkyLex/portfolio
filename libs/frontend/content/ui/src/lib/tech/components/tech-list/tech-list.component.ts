import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';
import { techHues } from '@internal/content-web-ui/lib/tech-keys/utils/tech-hues/tech-hues.utils';
import { techDefinition } from '@internal/content-web-ui/lib/tech/utils/tech-definition/tech-definition.utils';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/** Type of the names and side of the logos of each size; the large one joins the other under 768 px. */
const SIZES = {
  md: { list: 'gap-x-4.5 text-small', icon: 'size-4' },
  lg: {
    list: 'gap-x-6 text-body @max-[768px]:gap-x-4.5 @max-[768px]:text-small',
    icon: 'size-4.5 @max-[768px]:size-4',
  },
} as const;

/** One line that wraps, or columns; two columns where three do not fit beside or in the first screen. */
const LAYOUTS = {
  line: 'flex flex-wrap gap-y-1.5',
  columns:
    'grid grid-cols-[repeat(3,auto)] justify-start gap-y-2.5 @max-[1000px]:grid-cols-[repeat(2,auto)] @max-[768px]:grid-cols-[repeat(3,auto)] @max-[768px]:gap-y-1.5 @max-[340px]:grid-cols-[repeat(2,auto)]',
} as const;

/**
 * Component TechListComponent
 * @class TechListComponent
 *
 * @description
 * Technologies on one line or in columns, logo then name without a frame: the one way the home page and the cards name
 * a technology. A technology that has publications can link to them, already filtered.
 */
@Component({
  selector: 'content-tech-list',
  imports: [RouterLink, TechIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="text-fg" [class]="layouts[layout()] + ' ' + sizes[size()].list" role="list">
      @for (tech of techs(); track tech) {
        <li class="inline-flex items-center gap-2" [attr.data-tech]="tech">
          <content-tech-icon
            class="text-fg-muted transition-colors duration-500 motion-reduce:transition-none"
            [class]="sizes[size()].icon"
            [style.color]="hue(tech)"
            [tech]="tech"
          />
          @if (linked().has(tech)) {
            <a
              class="rounded-xs underline decoration-transparent underline-offset-6 transition-[text-decoration-color] duration-(--dur-pop) ease-orbit hover:decoration-fg-muted motion-reduce:transition-none"
              routerLink="/articles"
              [queryParams]="{ tag: tech }"
              >{{ label(tech) }}</a
            >
          } @else {
            <span>{{ label(tech) }}</span>
          }
          @if (languages().get(tech); as language) {
            &ngsp;<small class="text-small text-fg-muted">{{ language }}</small>
          }
        </li>
      }
    </ul>
  `,
})
export class TechListComponent {
  // #region Properties
  /** Technology keys, in the order shown. */
  public readonly techs: InputSignal<readonly string[]> = input.required<readonly string[]>();

  /** Technologies that at least one publication carries. */
  public readonly linked: InputSignal<ReadonlySet<string>> = input<ReadonlySet<string>>(
    new Set<string>(),
  );

  /** Language written beside a technology, by key, for the skills that name one. */
  public readonly languages: InputSignal<ReadonlyMap<string, string>> = input<
    ReadonlyMap<string, string>
  >(new Map<string, string>());

  public readonly size: InputSignal<keyof typeof SIZES> = input<keyof typeof SIZES>('md');

  /** Columns align the names of a short list that stands alone. */
  public readonly layout: InputSignal<keyof typeof LAYOUTS> = input<keyof typeof LAYOUTS>('line');

  /** Technology whose logo takes its own colour. */
  public readonly lit: InputSignal<string | null> = input<string | null>(null);

  protected readonly sizes: typeof SIZES = SIZES;

  protected readonly layouts: typeof LAYOUTS = LAYOUTS;
  // #endregion

  // #region Methods
  protected label(tech: string): string {
    return techDefinition(tech).label;
  }

  protected hue(tech: string): string | null {
    return techKey(tech) === this.lit() ? techHues(tech)[0] : null;
  }
  // #endregion
}
