import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import { ArchitectureDrawingComponent } from '@vfortin/content-web-ui';
import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';

/**
 * Component DiagramPictureComponent
 * @class DiagramPictureComponent
 *
 * @description
 * Whole drawing of a diagram, reduced to its room and never enlarged. The viewer of the site, with its zoom, stays in the dialog and
 * on the page: here it would put six buttons per diagram in the way of the text.
 */
@Component({
  selector: 'content-diagram-picture',
  imports: [ArchitectureDrawingComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The measure of `cqi` below.
  host: { class: '@container block min-w-0' },
  template: `
    @let drawn = picture();
    @let size = drawn.kind === 'architecture' ? drawn.diagram : drawn.image;
    <!-- 1em is 16 px of the drawing: its text is the scale. -->
    <div
      class="relative mx-auto h-[calc(1em*var(--rows))] w-[calc(1em*var(--columns))] text-[length:min(1rem,100cqi/var(--columns),28rem/var(--rows))]"
      [style.--columns]="size.width / 16"
      [style.--rows]="size.height / 16"
    >
      @if (drawn.kind === 'architecture') {
        <content-architecture-drawing [diagram]="drawn.diagram" />
      } @else {
        <!-- Decoded before it comes here: it takes the place of the last one in the same frame. -->
        <img
          class="block size-full max-w-none"
          decoding="sync"
          draggable="false"
          [src]="drawn.image.url"
          [width]="drawn.image.width"
          [height]="drawn.image.height"
          [alt]="drawn.image.description || defaultDescription"
        />
      }
    </div>
  `,
})
export class DiagramPictureComponent {
  // #region Properties
  /**
   * Property picture
   * @readonly
   *
   * @description
   * Drawing.
   *
   * @type {InputSignal<DiagramPicture>}
   */
  public readonly picture: InputSignal<DiagramPicture> = input.required<DiagramPicture>();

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
  // #endregion
}
