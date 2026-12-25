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
import { ToggleDirective } from '@vfortin/ui';
import type { DiagramKindId } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind-id.type';
import type { MermaidBox } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/mermaid-box.interface';
import type { MermaidColour } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/mermaid-colour.type';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';
import {
  colourMermaidBox,
  mermaidBoxAt,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/mermaid-source/mermaid-source.utils';

/**
 * Component MermaidToolsComponent
 * @class MermaidToolsComponent
 *
 * @description
 * Colours of the box that the caret designates, for the kinds of Mermaid whose boxes take one: the four classes of the theme of the
 * site. The pressed one is taken away.
 */
@Component({
  selector: 'content-mermaid-tools',
  imports: [ToggleDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2' },
  templateUrl: './mermaid-tools.component.html',
})
export class MermaidToolsComponent {
  // #region Properties
  /**
   * Property source
   * @readonly
   *
   * @description
   * Code being written.
   *
   * @type {InputSignal<string>}
   */
  public readonly source: InputSignal<string> = input.required<string>();

  /**
   * Property caret
   * @readonly
   *
   * @description
   * Offset of the caret in the code.
   *
   * @type {InputSignal<number>}
   */
  public readonly caret: InputSignal<number> = input.required<number>();

  /**
   * Property kind
   * @readonly
   *
   * @description
   * Kind of the diagram, which says how its boxes are written.
   *
   * @type {InputSignal<DiagramKindId>}
   */
  public readonly kind: InputSignal<DiagramKindId> = input.required<DiagramKindId>();

  /**
   * Property edited
   * @readonly
   *
   * @description
   * Emits the change to write in the code.
   *
   * @type {OutputEmitterRef<SourceEdit>}
   */
  public readonly edited: OutputEmitterRef<SourceEdit> = output<SourceEdit>();

  /**
   * Property colours
   * @readonly
   *
   * @description
   * Classes of the theme, with the dot that shows each one.
   */
  protected readonly colours: readonly {
    readonly colour: MermaidColour;
    readonly label: string;
    readonly dot: string;
  }[] = [
    {
      colour: 'accent',
      label: $localize`:@@admin.article.diagram.colour.accent:Accent`,
      dot: 'bg-aurora-violet',
    },
    {
      colour: 'success',
      label: $localize`:@@admin.article.diagram.colour.success:Succès`,
      dot: 'bg-success',
    },
    {
      colour: 'danger',
      label: $localize`:@@admin.article.diagram.colour.danger:Échec`,
      dot: 'bg-danger',
    },
    {
      colour: 'muted',
      label: $localize`:@@admin.article.diagram.colour.muted:Discret`,
      dot: 'bg-fg-faint/60',
    },
  ];

  /**
   * Property box
   * @readonly
   *
   * @description
   * Box of the caret, `null` on a line without one.
   *
   * @type {Signal<MermaidBox | null>}
   */
  protected readonly box: Signal<MermaidBox | null> = computed<MermaidBox | null>(
    (): MermaidBox | null => mermaidBoxAt(this.source(), this.caret(), this.kind()),
  );
  // #endregion

  // #region Methods
  /**
   * Method paint
   *
   * @description
   * Asks for a colour on the box, or for none when it has that one.
   *
   * @param {MermaidColour} colour - Colour pressed.
   */
  protected paint(colour: MermaidColour): void {
    const box: MermaidBox | null = this.box();
    if (box) this.edited.emit(colourMermaidBox(box, colour));
  }
  // #endregion
}
