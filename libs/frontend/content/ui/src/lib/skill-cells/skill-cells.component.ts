import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowRight } from '@ng-icons/lucide';
import type { SkillColumn } from '@vfortin/content-web-model';
import type { SkillProof } from '@internal/content-web-ui/lib/skill-cells/models/skill-proof/skill-proof.interface';
import { TechListComponent } from '@internal/content-web-ui/lib/tech/components/tech-list/tech-list.component';

/** What a cell shows of its row. */
type SkillCell = Pick<SkillColumn, 'id' | 'domain' | 'usage'> & {
  readonly techs: readonly string[];
  readonly languages: ReadonlyMap<string, string>;
  readonly proof: SkillProof | null;
};

/**
 * Component SkillCellsComponent
 * @class SkillCellsComponent
 *
 * @description
 * What the owner does, one cell for each domain in a single frame: what it covers, its technologies and a
 * publication that proves it. The lines between the cells are the background of the grid seen through
 * its gaps, so an odd last cell takes the whole row. The cells of a row share their lines (subgrid): the
 * technologies start at the same height whatever the length of the sentences above them.
 */
@Component({
  selector: 'content-skill-cells',
  imports: [NgIcon, RouterLink, TechListComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul
      class="grid grid-cols-2 gap-px overflow-clip rounded-xl border border-border-control bg-border-control @max-[768px]:grid-cols-1"
      role="list"
    >
      @for (cell of cells(); track cell.id) {
        <li
          class="row-span-4 grid grid-cols-1 grid-rows-subgrid items-baseline gap-x-4 gap-y-0 bg-surface p-8 last:odd:col-span-full @max-[768px]:p-6 @min-[1024px]:row-span-3 @min-[1024px]:grid-cols-[minmax(0,1fr)_fit-content(50%)]"
        >
          <h3 class="font-display text-d3 text-balance wrap-break-word text-fg">
            {{ cell.domain }}
          </h3>
          @if (cell.usage) {
            <p
              class="col-span-full row-start-2 mt-2 max-w-[30em] text-body text-balance text-fg-muted"
            >
              {{ cell.usage }}
            </p>
          }
          @if (cell.techs.length > 0) {
            <content-tech-list
              class="col-span-full row-start-3 mt-6"
              [techs]="cell.techs"
              [linked]="linked()"
              [languages]="cell.languages"
            />
          }
          <!-- Last to be read at any width; the room of a wide cell puts it on the line of the title. -->
          @if (cell.proof; as proof) {
            <p
              class="row-start-4 mt-5 text-small @min-[1024px]:col-start-2 @min-[1024px]:row-start-1 @min-[1024px]:mt-0"
            >
              <a
                class="inline-flex items-center gap-1.5 rounded-xs text-fg transition-colors duration-(--dur-pop) ease-orbit hover:text-fg motion-reduce:transition-none @min-[1024px]:text-fg-muted"
                [routerLink]="proof.link"
              >
                <span i18n="@@skills.proof">Voir {{ proof.title }}</span>
                <ng-icon
                  class="shrink-0"
                  [svg]="arrow"
                  size="16"
                  strokeWidth="1.75"
                  aria-hidden="true"
                />
              </a>
            </p>
          }
        </li>
      }
    </ul>
  `,
})
export class SkillCellsComponent {
  // #region Properties
  public readonly rows: InputSignal<readonly SkillColumn[]> =
    input.required<readonly SkillColumn[]>();

  /** Technologies that at least one publication carries. */
  public readonly linked: InputSignal<ReadonlySet<string>> = input<ReadonlySet<string>>(
    new Set<string>(),
  );

  /** Publication of each row, by the id of the row. */
  public readonly proofs: InputSignal<ReadonlyMap<string, SkillProof>> = input<
    ReadonlyMap<string, SkillProof>
  >(new Map<string, SkillProof>());

  protected readonly arrow: string = lucideArrowRight;

  protected readonly cells: Signal<readonly SkillCell[]> = computed<readonly SkillCell[]>(
    (): readonly SkillCell[] =>
      this.rows().map(({ id, domain, usage, techs }: SkillColumn): SkillCell => ({
        id,
        domain,
        usage,
        techs: techs.map((tech): string => tech.key),
        languages: new Map<string, string>(
          techs.flatMap((tech): [string, string][] =>
            tech.language ? [[tech.key, tech.language]] : [],
          ),
        ),
        proof: this.proofs().get(id) ?? null,
      })),
  );
  // #endregion
}
