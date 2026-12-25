import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import type { ArticleArchitecture } from '@vfortin/content-web-model';
import { ArchitectureDrawingComponent } from '@internal/content-web-ui/lib/article/components/article-architecture/components/architecture-drawing/architecture-drawing.component';
import { ArticleDiagramFrameComponent } from '@internal/content-web-ui/lib/article/components/article-diagram/components/article-diagram-frame/article-diagram-frame.component';

/**
 * Component ArticleArchitectureComponent
 * @class ArticleArchitectureComponent
 *
 * @description
 * Architecture diagram of an article (D40), laid out by the content service and rendered by the server: the
 * page needs no library. It stands in the viewer of the Mermaid diagrams, with its description as
 * the caption; the preview of the editor shows it the same way.
 */
@Component({
  selector: 'content-article-architecture',
  imports: [ArchitectureDrawingComponent, ArticleDiagramFrameComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <content-article-diagram-frame
      [size]="diagram()"
      [description]="label"
      [caption]="diagram().description"
      [minFit]="minFit"
      [source]="diagram().source"
      [copyLabel]="copyLabel"
    >
      <ng-template>
        <content-architecture-drawing [diagram]="diagram()" />
      </ng-template>
    </content-article-diagram-frame>
  `,
})
export class ArticleArchitectureComponent {
  public readonly diagram: InputSignal<ArticleArchitecture> = input.required<ArticleArchitecture>();

  /** The names of a fitted drawing, 14 px, still read at 10.5 px, and its notes, 12 px, at 9 px. */
  protected readonly minFit: number = 0.75;
  protected readonly label: string = $localize`:@@project.architecture.label:Schéma d’architecture`;
  protected readonly copyLabel: string = $localize`:@@project.architecture.copy:Copier le code du schéma`;
}
