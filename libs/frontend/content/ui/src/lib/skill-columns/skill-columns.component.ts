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
import { RevealDirective, TileDirective } from '@vfortin/ui';
import type { SkillProof } from '@internal/content-web-ui/lib/skill-columns/models/skill-proof/skill-proof.interface';
import { TechListComponent } from '@internal/content-web-ui/lib/tech/components/tech-list/tech-list.component';

/** What is shown of a column. */
type SkillView = Pick<SkillColumn, 'id' | 'domain' | 'usage'> & {
  readonly techs: readonly string[];
  readonly languages: ReadonlyMap<string, string>;
  readonly proof: SkillProof | null;
};

/**
 * Component SkillColumnsComponent
 * @class SkillColumnsComponent
 *
 * @description
 * What the owner does, one tile for each domain: its name, what it covers, its technologies in a list and a
 * publication that proves it. The tiles stand four abreast, then two, then one on a phone. Those that stand side by
 * side share their lines (subgrid): the technologies start at the same height whatever the length of the texts above.
 */
@Component({
  selector: 'content-skill-columns',
  imports: [NgIcon, RevealDirective, RouterLink, TechListComponent, TileDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul
      class="-mb-5 grid grid-cols-4 gap-x-5 @max-[68.75rem]:grid-cols-2 @max-[48rem]:grid-cols-1"
      role="list"
    >
      @for (column of views(); track column.id) {
        <!-- A margin parts the lines of tiles: a gap would also part the lines that the subgrid shares. -->
        <li
          class="row-span-4 mb-5 grid rise grid-cols-1 grid-rows-subgrid p-6 [--rise-turn:3.5deg] [--rise-y:88px] @max-[48rem]:p-5 @max-[48rem]:[--rise-step:0]! print:break-inside-avoid"
          uiReveal
          uiTile
          [style.--rise-step]="$index"
        >
          <h3 class="font-display text-d2-sm text-balance wrap-break-word text-fg">
            {{ column.domain }}
          </h3>
          @if (column.usage) {
            <p class="row-start-2 mt-3 max-w-[30em] text-body text-pretty text-fg-muted">
              {{ column.usage }}
            </p>
          }
          @if (column.techs.length > 0) {
            <content-tech-list
              class="row-start-3 mt-7 @max-[48rem]:mt-5"
              layout="rows"
              size="lg"
              [techs]="column.techs"
              [linked]="linked()"
              [languages]="column.languages"
            />
          }
          @if (column.proof; as proof) {
            <p class="row-start-4 mt-6 text-body @max-[48rem]:mt-5">
              <a
                class="group/proof inline-flex items-center gap-2 rounded-xs text-fg"
                [routerLink]="proof.link"
              >
                <span i18n="@@skills.proof">Voir {{ proof.title }}</span>
                <ng-icon
                  class="shrink-0 transition-colors duration-(--dur-pop) ease-orbit group-hover/proof:text-brand motion-reduce:transition-none"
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
export class SkillColumnsComponent {
  // #region Properties
  public readonly columns: InputSignal<readonly SkillColumn[]> =
    input.required<readonly SkillColumn[]>();

  /** Technologies that at least one publication carries. */
  public readonly linked: InputSignal<ReadonlySet<string>> = input<ReadonlySet<string>>(
    new Set<string>(),
  );

  /** Publication of each column, by the id of the column. */
  public readonly proofs: InputSignal<ReadonlyMap<string, SkillProof>> = input<
    ReadonlyMap<string, SkillProof>
  >(new Map<string, SkillProof>());

  protected readonly arrow: string = lucideArrowRight;

  protected readonly views: Signal<readonly SkillView[]> = computed<readonly SkillView[]>(
    (): readonly SkillView[] =>
      this.columns().map(({ id, domain, usage, techs }: SkillColumn): SkillView => ({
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
