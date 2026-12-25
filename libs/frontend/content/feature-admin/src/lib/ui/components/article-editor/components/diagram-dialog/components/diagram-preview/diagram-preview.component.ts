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
import {
  lucideCircleAlert,
  lucideLoaderCircle,
  lucideTriangleAlert,
  lucideWorkflow,
} from '@ng-icons/lucide';
import {
  ArticleArchitectureComponent,
  ArticleDiagramFrameComponent,
} from '@vfortin/content-web-ui';
import { ButtonDirective, EMPTY_IMPORTS, KeyComponent } from '@vfortin/ui';
import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';
import type { LiveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/live-drawing.interface';

/**
 * Component DiagramPreviewComponent
 * @class DiagramPreviewComponent
 *
 * @description
 * Diagram being written as the public page will show it, in the viewer of the site (D40). While its code is broken, the last good
 * drawing stays, dimmed, and says so.
 */
@Component({
  selector: 'content-diagram-preview',
  imports: [
    ArticleArchitectureComponent,
    ArticleDiagramFrameComponent,
    ButtonDirective,
    EMPTY_IMPORTS,
    KeyComponent,
    NgIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative flex min-w-0 flex-col' },
  templateUrl: './diagram-preview.component.html',
})
export class DiagramPreviewComponent {
  // #region Properties
  /**
   * Property picture
   * @readonly
   *
   * @description
   * Last good drawing.
   *
   * @type {InputSignal<DiagramPicture | null>}
   */
  public readonly picture: InputSignal<DiagramPicture | null> =
    input.required<DiagramPicture | null>();

  /**
   * Property state
   * @readonly
   *
   * @description
   * What became of the code on display.
   *
   * @type {InputSignal<ReturnType<LiveDrawing['state']>>}
   */
  public readonly state: InputSignal<ReturnType<LiveDrawing['state']>> =
    input.required<ReturnType<LiveDrawing['state']>>();

  /**
   * Property retried
   * @readonly
   *
   * @description
   * Asks for the drawing again after a failure of the network.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly retried: OutputEmitterRef<void> = output<void>();

  /**
   * Property exampleRequested
   * @readonly
   *
   * @description
   * Asks for the example of the kind in place of an empty code.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly exampleRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Says why the drawing on display is not the one of the code, empty while it is.
   *
   * @type {Signal<string>}
   */
  protected readonly stale: Signal<string> = computed<string>((): string => {
    if (!this.picture()) return '';
    switch (this.state()) {
      case 'broken':
        return $localize`:@@admin.article.diagram.preview.stale:Dernier dessin valable\u00a0: le code a une erreur.`;
      case 'unreachable':
        return $localize`:@@admin.article.diagram.preview.offline:Dernier dessin chargé\u00a0: l’aperçu ne répond pas.`;
      case 'drawn':
      case 'idle':
      case 'waiting':
        return '';
    }
  });

  /**
   * Property defaultDescription
   * @readonly
   *
   * @description
   * Name of a Mermaid drawing whose author wrote none, as on the site.
   *
   * @type {string}
   */
  protected readonly defaultDescription: string = $localize`:@@project.diagram.description:Diagramme Mermaid`;

  /**
   * Property copyLabel
   * @readonly
   *
   * @description
   * Name of the copy button of the viewer, as on the site.
   *
   * @type {string}
   */
  protected readonly copyLabel: string = $localize`:@@project.diagram.copy:Copier le code Mermaid`;

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icons of the states without a drawing.
   */
  protected readonly icons: {
    readonly stale: typeof lucideCircleAlert;
    readonly busy: typeof lucideLoaderCircle;
    readonly empty: typeof lucideWorkflow;
    readonly unreachable: typeof lucideTriangleAlert;
  } = {
    stale: lucideCircleAlert,
    busy: lucideLoaderCircle,
    empty: lucideWorkflow,
    unreachable: lucideTriangleAlert,
  } as const;
  // #endregion
}
