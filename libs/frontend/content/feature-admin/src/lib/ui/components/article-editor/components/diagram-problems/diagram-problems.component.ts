import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronRight, lucideCircleAlert } from '@ng-icons/lucide';
import {
  ButtonDirective,
  CollapsibleContentComponent,
  CollapsibleDirective,
  CollapsibleTriggerDirective,
} from '@vfortin/ui';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';

/**
 * Component DiagramProblemsComponent
 * @class DiagramProblemsComponent
 *
 * @description
 * Errors of the code of a diagram, one sentence each; pressing one goes to its line. The message of Mermaid itself, technical and
 * in English, stays folded.
 */
@Component({
  selector: 'content-diagram-problems',
  imports: [
    ButtonDirective,
    CollapsibleContentComponent,
    CollapsibleDirective,
    CollapsibleTriggerDirective,
    NgIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  templateUrl: './diagram-problems.component.html',
})
export class DiagramProblemsComponent {
  // #region Properties
  /**
   * Property problems
   * @readonly
   *
   * @description
   * Errors, in line order.
   *
   * @type {InputSignal<readonly DiagramProblem[]>}
   */
  public readonly problems: InputSignal<readonly DiagramProblem[]> =
    input.required<readonly DiagramProblem[]>();

  /**
   * Property limit
   * @readonly
   *
   * @description
   * Errors listed at once: the first ones often cause the others, which are only counted.
   *
   * @type {InputSignal<number>}
   */
  public readonly limit: InputSignal<number> = input<number>(3);

  /**
   * Property lineRequested
   * @readonly
   *
   * @description
   * Emits the number of the line of the pressed error.
   *
   * @type {OutputEmitterRef<number>}
   */
  public readonly lineRequested: OutputEmitterRef<number> = output<number>();

  /**
   * Property shown
   * @readonly
   *
   * @description
   * First errors.
   *
   * @type {Signal<readonly DiagramProblem[]>}
   */
  protected readonly shown: Signal<readonly DiagramProblem[]> = computed<readonly DiagramProblem[]>(
    (): readonly DiagramProblem[] => this.problems().slice(0, this.limit()),
  );

  /**
   * Property others
   * @readonly
   *
   * @description
   * Says how many errors are not listed, empty without any.
   *
   * @type {Signal<string>}
   */
  protected readonly others: Signal<string> = computed<string>((): string => {
    const count: number = this.problems().length - this.limit();
    if (count <= 0) return '';
    return count === 1
      ? $localize`:@@admin.article.diagram.problems.one:Une autre erreur suit.`
      : $localize`:@@admin.article.diagram.problems.others:${count}:count: autres erreurs suivent.`;
  });

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Mark of an error and arrow of the folded message.
   */
  protected readonly icons: {
    readonly problem: typeof lucideCircleAlert;
    readonly chevron: typeof lucideChevronRight;
  } = { problem: lucideCircleAlert, chevron: lucideChevronRight } as const;
  // #endregion

  // #region Methods
  /**
   * Method place
   *
   * @description
   * Names the line of an error, before its text.
   *
   * @param {number} line - Number of the line.
   *
   * @returns {string} « Ligne 4 : », whose space before the colon is French only.
   */
  protected place(line: number): string {
    return $localize`:@@admin.article.diagram.problems.line:Ligne ${line}:line:\u00a0:`;
  }
  // #endregion
}
