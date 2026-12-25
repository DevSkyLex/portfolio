import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  input,
  type InputSignal,
  type InputSignalWithTransform,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';
import { techHues } from '@internal/content-web-ui/lib/tech-keys/utils/tech-hues/tech-hues.utils';
import { techDefinition } from '@internal/content-web-ui/lib/tech/utils/tech-definition/tech-definition.utils';
import { hasTechLogo } from '@internal/content-web-ui/lib/tech/utils/has-tech-logo/has-tech-logo.utils';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/** Type of the names and side of the logos of each size; the large one joins the other under 768 px. */
const SIZES = {
  md: { list: 'gap-x-4.5 text-small', icon: 'size-4' },
  lg: {
    list: 'gap-x-6 text-body @max-[48rem]:gap-x-4.5 @max-[48rem]:text-small',
    icon: 'size-4.5 @max-[48rem]:size-4',
  },
} as const;

/**
 * One line that wraps; columns, two where three do not fit beside or in the first screen; or rows between hairlines, each
 * of them a link as a whole, in two columns under 1100 px unless the text is too large for them.
 */
const LAYOUTS = {
  line: { list: 'flex flex-wrap gap-y-1.5', item: '', link: '' },
  columns: {
    list: 'grid grid-cols-[repeat(3,auto)] justify-start gap-y-2.5 @max-[62.5rem]:grid-cols-[repeat(2,auto)] @max-[48rem]:grid-cols-[repeat(3,auto)] @max-[48rem]:gap-y-1.5 @max-[21.25rem]:grid-cols-[repeat(2,auto)] @max-[18rem]:in-data-[spacing=wide]:grid-cols-1 @max-[15rem]:grid-cols-1',
    item: '',
    link: '',
  },
  rows: {
    list: 'grid grid-cols-1 @max-[68.75rem]:grid-cols-[repeat(auto-fill,minmax(max(8em,calc(50%-0.75rem)),1fr))]',
    // A name that the catalogue does not know shows a plain symbol here, or it would leave a hole in the column.
    item: '[&>content-tech-icon]:inline-flex relative flex-wrap wrap-anywhere border-t border-border-control py-2.5 has-[a]:hover:[&>content-tech-icon]:text-brand',
    link: 'after:absolute after:inset-0',
  },
} as const;

/**
 * Component TechListComponent
 * @class TechListComponent
 *
 * @description
 * Technologies on one line, in columns or in rows, logo then name without a frame: the one way the public site names
 * a technology. A technology that has publications can link to them, already filtered; in the first screen each
 * name is a button that leaves its key down (`content-tech-stage`, which hears the click).
 */
@Component({
  selector: 'content-tech-list',
  imports: [RouterLink, TechIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="text-fg" [class]="layouts[layout()].list + ' ' + sizes[size()].list" role="list">
      @for (tech of techs(); track tech) {
        <li
          class="inline-flex items-center gap-2"
          [class]="layouts[layout()].item"
          [class.cursor-pointer]="isKey(tech)"
          [attr.data-tech]="tech"
        >
          <content-tech-icon
            class="text-fg-muted transition-colors duration-500 motion-reduce:transition-none"
            [class]="sizes[size()].icon"
            [style.color]="hue(tech)"
            [tech]="tech"
          />
          @if (linked().has(tech)) {
            <a
              class="rounded-xs underline decoration-transparent underline-offset-6 transition-[text-decoration-color] duration-(--dur-pop) ease-orbit hover:decoration-fg-muted motion-reduce:transition-none"
              [class]="layouts[layout()].link"
              routerLink="/articles"
              [queryParams]="{ tag: tech }"
              >{{ label(tech) }}</a
            >
          } @else if (isKey(tech)) {
            <button
              class="cursor-pointer rounded-xs"
              type="button"
              [attr.aria-pressed]="isPressed(tech)"
            >
              {{ label(tech) }}
            </button>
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

  /** Names that replace the ones of the catalogue, by key, for the tags that the owner names. */
  public readonly names: InputSignal<ReadonlyMap<string, string>> = input<
    ReadonlyMap<string, string>
  >(new Map<string, string>());

  /** Technologies that at least one publication carries. */
  public readonly linked: InputSignal<ReadonlySet<string>> = input<ReadonlySet<string>>(
    new Set<string>(),
  );

  /** Language written beside a technology, by key, for the skills that name one. */
  public readonly languages: InputSignal<ReadonlyMap<string, string>> = input<
    ReadonlyMap<string, string>
  >(new Map<string, string>());

  public readonly size: InputSignal<keyof typeof SIZES> = input<keyof typeof SIZES>('md');

  /** Columns align the names of a short list that stands alone; rows make a list of them, in a narrow column. */
  public readonly layout: InputSignal<keyof typeof LAYOUTS> = input<keyof typeof LAYOUTS>('line');

  /** Whether each name is a button; a technology without a logo has no key to press. */
  public readonly pressable: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /** Technology whose logo takes its own colour. */
  public readonly lit: InputSignal<string | null> = input<string | null>(null);

  /** Catalogue key of the technology whose button is pressed. */
  public readonly pressed: InputSignal<string | null> = input<string | null>(null);

  protected readonly sizes: typeof SIZES = SIZES;

  protected readonly layouts: typeof LAYOUTS = LAYOUTS;
  // #endregion

  // #region Methods
  protected label(tech: string): string {
    return this.names().get(tech) ?? techDefinition(tech).label;
  }

  protected isKey(tech: string): boolean {
    return this.pressable() && hasTechLogo(tech);
  }

  protected isPressed(tech: string): boolean {
    return techKey(tech) === this.pressed();
  }

  protected hue(tech: string): string | null {
    return techKey(tech) === this.lit() ? techHues(tech)[0] : null;
  }
  // #endregion
}
