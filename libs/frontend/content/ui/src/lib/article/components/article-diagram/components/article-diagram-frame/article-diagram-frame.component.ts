import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  contentChild,
  DestroyRef,
  inject,
  input,
  signal,
  TemplateRef,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideMaximize2 } from '@ng-icons/lucide';
import { ButtonDirective, DialogContentDirective, DialogTriggerDirective } from '@vfortin/ui';
import {
  CODE_COPY_FEEDBACK_MS,
  CODE_COPY_ICON_CLASSES,
  CODE_COPY_ICONS,
  CODE_COPY_MESSAGES,
} from '@internal/content-web-ui/lib/article/components/article-code/constants/article-code.constants';
import type { CodeCopyState } from '@internal/content-web-ui/lib/article/components/article-code/models/code-copy-state.type';
import { ArticleDiagramViewportComponent } from '@internal/content-web-ui/lib/article/components/article-diagram/components/article-diagram-viewport/article-diagram-viewport.component';
import { ENLARGED_PANEL_CLASSES } from '@internal/content-web-ui/lib/article/components/article-diagram/constants/enlarged-diagram.constants';
import type { DiagramSize } from '@internal/content-web-ui/lib/article/components/article-diagram/models/diagram-size/diagram-size.interface';

/**
 * Shows a drawing in the viewer of the diagrams, with a button that enlarges it in a dialog and one that
 * copies its source. The drawing is the content's only `ng-template`, since the page and the dialog each
 * draw it.
 */
@Component({
  selector: 'content-article-diagram-frame',
  imports: [
    ArticleDiagramViewportComponent,
    ButtonDirective,
    DialogContentDirective,
    DialogTriggerDirective,
    NgIcon,
    NgTemplateOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block min-w-0' },
  template: `
    <content-article-diagram-viewport
      [size]="size()"
      [description]="description()"
      [caption]="caption()"
      [minFit]="minFit()"
    >
      <ng-container [ngTemplateOutlet]="drawing()" />
      <button
        diagramAction
        uiBtn
        type="button"
        variant="ghost"
        size="icon-sm"
        class="pointer-coarse:size-10"
        aria-label="Agrandir le schéma"
        i18n-aria-label="@@project.diagram.expand"
        [uiDialogTrigger]="expandedDiagram"
      >
        <ng-icon [svg]="expandIcon" size="16" aria-hidden="true" />
      </button>
      <button
        diagramAction
        uiBtn
        type="button"
        variant="ghost"
        size="icon-sm"
        class="pointer-coarse:size-10"
        [attr.aria-label]="copyLabel()"
        (click)="copy()"
      >
        <ng-icon [svg]="copyIcon()" [class]="copyIconClass()" size="16" aria-hidden="true" />
      </button>
      <span diagramAction class="sr-only" role="status">{{ copyMessage() }}</span>
    </content-article-diagram-viewport>
    <ng-template
      uiDialogContent
      #expandedDiagram="uiDialogContent"
      [ariaLabel]="caption() || description()"
      [class]="panelClasses"
    >
      <content-article-diagram-viewport
        [size]="size()"
        [description]="description()"
        [minFit]="minFit()"
        [expanded]="true"
      >
        <ng-container [ngTemplateOutlet]="drawing()" />
      </content-article-diagram-viewport>
    </ng-template>
  `,
})
export class ArticleDiagramFrameComponent {
  public readonly size: InputSignal<DiagramSize> = input.required<DiagramSize>();
  public readonly description: InputSignal<string> = input.required<string>();
  public readonly caption: InputSignal<string> = input<string>('');
  /** Smallest scale of the fitted drawing. */
  public readonly minFit: InputSignal<number> = input<number>(2 / 3);
  /** Text that the copy button writes, and the name of that button. */
  public readonly source: InputSignal<string> = input.required<string>();
  public readonly copyLabel: InputSignal<string> = input.required<string>();

  protected readonly drawing: Signal<TemplateRef<unknown>> =
    contentChild.required<TemplateRef<unknown>>(TemplateRef);
  protected readonly expandIcon: string = lucideMaximize2;
  protected readonly panelClasses: string = ENLARGED_PANEL_CLASSES;
  protected readonly copyIcon: Signal<string> = computed(
    (): string => CODE_COPY_ICONS[this.copyState()],
  );
  protected readonly copyIconClass: Signal<string> = computed(
    (): string => CODE_COPY_ICON_CLASSES[this.copyState()],
  );
  protected readonly copyMessage: Signal<string> = computed(
    (): string => CODE_COPY_MESSAGES[this.copyState()],
  );

  private readonly document: Document = inject<Document>(DOCUMENT);
  private readonly destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
  private readonly copyState: WritableSignal<CodeCopyState> = signal('idle');
  private copyFeedbackTimer: ReturnType<typeof setTimeout> | undefined;

  public constructor() {
    this.destroyRef.onDestroy((): void => clearTimeout(this.copyFeedbackTimer));
  }

  /** Copies the source as the author wrote it. */
  protected async copy(): Promise<void> {
    const clipboard: Clipboard | undefined = this.document.defaultView?.navigator.clipboard;
    let outcome: CodeCopyState = 'failed';
    if (clipboard) {
      try {
        await clipboard.writeText(this.source());
        outcome = 'copied';
      } catch {
        // A denied write uses the same feedback as an unavailable clipboard.
      }
    }
    if (this.destroyRef.destroyed) return;
    this.copyState.set(outcome);
    clearTimeout(this.copyFeedbackTimer);
    this.copyFeedbackTimer = setTimeout(
      (): void => this.copyState.set('idle'),
      CODE_COPY_FEEDBACK_MS,
    );
  }
}
