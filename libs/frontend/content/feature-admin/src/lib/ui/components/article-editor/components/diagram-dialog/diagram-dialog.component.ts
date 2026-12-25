import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  signal,
  viewChild,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideCheck,
  lucideChevronRight,
  lucideExternalLink,
  lucideTriangleAlert,
} from '@ng-icons/lucide';
import {
  ButtonDirective,
  CollapsibleContentComponent,
  CollapsibleDirective,
  CollapsibleTriggerDirective,
  ConfirmDialogService,
  DIALOG_DATA,
  DialogCloseDirective,
  DialogDescriptionDirective,
  DialogFooterDirective,
  DialogHeaderDirective,
  DialogRef,
  DialogTitleDirective,
  KbdDirective,
  ModifierKeyService,
  ToggleGroupDirective,
  ToggleGroupItemDirective,
} from '@vfortin/ui';
import { DiagramProblemsComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-problems/diagram-problems.component';
import { ArchitectureToolsComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/components/architecture-tools/architecture-tools.component';
import { DiagramPreviewComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/components/diagram-preview/diagram-preview.component';
import { DiagramSourceFieldComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/components/diagram-source-field/diagram-source-field.component';
import { MermaidToolsComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/components/mermaid-tools/mermaid-tools.component';
import { MERMAID_KINDS } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/constants/diagram-kinds.constants';
import type { DiagramDialogData } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-dialog-data.interface';
import type { DiagramKind } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind.interface';
import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';
import type { LiveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/live-drawing.interface';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';
import { describeArchitecture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/architecture-source/architecture-source.utils';
import { diagramKindOf } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/diagram-kind/diagram-kind.utils';
import { liveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/live-drawing/live-drawing.utils';

/** Panes of the dialog, one at a time on a phone. */
type DiagramPane = 'code' | 'preview';

/**
 * Component DiagramDialogComponent
 * @class DiagramDialogComponent
 *
 * @description
 * Writes the code of a diagram beside its drawing (D40): tools that write the code, errors in words with their line, a reminder of
 * the grammar. It closes with the code, or with nothing when cancelled; a changed code is never lost without a question, and the
 * Back button of the browser, which leaves no time for one, closes with the code. A broken code can be inserted: the article keeps
 * it, and the editor shows what is wrong.
 */
@Component({
  selector: 'content-diagram-dialog',
  imports: [
    ArchitectureToolsComponent,
    ButtonDirective,
    CollapsibleContentComponent,
    CollapsibleDirective,
    CollapsibleTriggerDirective,
    DiagramPreviewComponent,
    DiagramProblemsComponent,
    DiagramSourceFieldComponent,
    DialogCloseDirective,
    DialogDescriptionDirective,
    DialogFooterDirective,
    DialogHeaderDirective,
    DialogTitleDirective,
    KbdDirective,
    MermaidToolsComponent,
    NgIcon,
    ToggleGroupDirective,
    ToggleGroupItemDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents', '(window:beforeunload)': 'beforeUnload($event)' },
  templateUrl: './diagram-dialog.component.html',
})
export class DiagramDialogComponent {
  // #region Properties
  /**
   * Property data
   * @readonly
   *
   * @description
   * Diagram opened in the dialog.
   *
   * @type {DiagramDialogData}
   */
  protected readonly data: DiagramDialogData = inject<DiagramDialogData>(DIALOG_DATA);

  /**
   * Property modifier
   * @readonly
   *
   * @description
   * Names the shortcut of the confirming button on the platform.
   *
   * @type {ModifierKeyService}
   */
  protected readonly modifier: ModifierKeyService = inject<ModifierKeyService>(ModifierKeyService);

  /**
   * Property source
   * @readonly
   *
   * @description
   * Code being written.
   *
   * @type {WritableSignal<string>}
   */
  protected readonly source: WritableSignal<string> = signal<string>(this.data.diagram.source);

  /**
   * Property caret
   * @readonly
   *
   * @description
   * Offset of the caret in the code; at the end before the first visit, where a new piece goes.
   *
   * @type {WritableSignal<number>}
   */
  protected readonly caret: WritableSignal<number> = signal<number>(
    this.data.diagram.source.length,
  );

  /**
   * Property pane
   * @readonly
   *
   * @description
   * Pane shown on a phone; a wider screen shows both.
   *
   * @type {WritableSignal<DiagramPane>}
   */
  protected readonly pane: WritableSignal<DiagramPane> = signal<DiagramPane>('code');

  /**
   * Property blank
   * @readonly
   *
   * @description
   * Whether there is no code to insert.
   *
   * @type {Signal<boolean>}
   */
  protected readonly blank: Signal<boolean> = computed<boolean>(
    (): boolean => !this.source().trim(),
  );

  /**
   * Property kind
   * @readonly
   *
   * @description
   * Kind of the diagram, read in its code; the last one known stays while its first line is being changed. `null` for a kind that
   * the editor does not offer.
   *
   * @type {Signal<DiagramKind | null>}
   */
  protected readonly kind: Signal<DiagramKind | null> = linkedSignal<
    DiagramKind | null,
    DiagramKind | null
  >({
    source: (): DiagramKind | null =>
      diagramKindOf({ language: this.data.diagram.language, source: this.source() }),
    computation: (
      kind: DiagramKind | null,
      previous?: { readonly value: DiagramKind | null },
    ): DiagramKind | null => kind ?? previous?.value ?? null,
  }).asReadonly();

  /**
   * Property syntax
   * @readonly
   *
   * @description
   * Official page of the syntax: the one of the kind, else the entry of the whole reference. `null` for an architecture.
   *
   * @type {Signal<string | null>}
   */
  protected readonly syntax: Signal<string | null> = computed<string | null>((): string | null => {
    const kind: DiagramKind | null = this.kind();
    return kind ? kind.syntax : 'https://mermaid.js.org/intro/syntax-reference.html';
  });

  /**
   * Property live
   * @readonly
   *
   * @description
   * Drawing that follows the code.
   *
   * @type {LiveDrawing}
   */
  protected readonly live: LiveDrawing = liveDrawing(
    computed(() => ({ language: this.data.diagram.language, source: this.source() })),
  );

  /**
   * Property marked
   * @readonly
   *
   * @description
   * Lines that hold an error.
   *
   * @type {Signal<readonly number[]>}
   */
  protected readonly marked: Signal<readonly number[]> = computed<readonly number[]>(
    (): readonly number[] => [
      ...new Set<number>(
        this.live.problems().flatMap(({ line }: DiagramProblem): number[] => (line ? [line] : [])),
      ),
    ],
  );

  /**
   * Property undescribed
   * @readonly
   *
   * @description
   * Whether the drawing on display lacks the description that a publication asks for: only an architecture must have one.
   *
   * @type {Signal<boolean>}
   */
  protected readonly undescribed: Signal<boolean> = computed<boolean>((): boolean => {
    const picture: DiagramPicture | null = this.live.picture();
    return (
      this.live.state() === 'drawn' &&
      picture?.kind === 'architecture' &&
      !picture.diagram.description
    );
  });

  /**
   * Property announcement
   * @readonly
   *
   * @description
   * State of the code for a screen reader, whose text changes with the state and not with each key.
   *
   * @type {Signal<string>}
   */
  protected readonly announcement: Signal<string> = computed<string>((): string => {
    switch (this.live.state()) {
      case 'drawn':
        return this.undescribed()
          ? $localize`:@@admin.article.diagram.status.undescribed:Dessin à jour, description manquante.`
          : $localize`:@@admin.article.diagram.status.drawn:Dessin à jour.`;
      case 'broken':
        return $localize`:@@admin.article.diagram.status.broken:Le code a une erreur.`;
      case 'unreachable':
        return $localize`:@@admin.article.diagram.status.unreachable:L’aperçu ne répond pas.`;
      case 'idle':
      case 'waiting':
        return '';
    }
  });

  /**
   * Property escapeKey
   * @readonly
   *
   * @description
   * Key cap of Escape in the cancelling button, as the admin's keyboard names it.
   *
   * @type {string}
   */
  protected readonly escapeKey: string = $localize`:@@admin.article.dialog.escapeKey:Échap`;

  /**
   * Property paneClasses
   * @readonly
   *
   * @description
   * Button of one pane in the pill of a phone.
   *
   * @type {string}
   */
  protected readonly paneClasses: string = 'h-10 flex-1 rounded-full px-3.5 text-sm/5';

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icons of the state line and of the help.
   */
  protected readonly icons: {
    readonly drawn: typeof lucideCheck;
    readonly warning: typeof lucideTriangleAlert;
    readonly chevron: typeof lucideChevronRight;
    readonly external: typeof lucideExternalLink;
  } = {
    drawn: lucideCheck,
    warning: lucideTriangleAlert,
    chevron: lucideChevronRight,
    external: lucideExternalLink,
  } as const;

  /**
   * Property field
   * @readonly
   *
   * @description
   * Code of the diagram.
   *
   * @type {Signal<DiagramSourceFieldComponent>}
   */
  protected readonly field: Signal<DiagramSourceFieldComponent> =
    viewChild.required<DiagramSourceFieldComponent>(DiagramSourceFieldComponent);

  /**
   * Property dialogRef
   * @readonly
   *
   * @description
   * Reference closed with the code.
   *
   * @type {DialogRef<string, DiagramDialogComponent>}
   */
  private readonly dialogRef: DialogRef<string, DiagramDialogComponent> =
    inject<DialogRef<string, DiagramDialogComponent>>(DialogRef);

  /**
   * Property confirm
   * @readonly
   *
   * @description
   * Asks before a changed code is lost.
   *
   * @type {ConfirmDialogService}
   */
  private readonly confirm: ConfirmDialogService =
    inject<ConfirmDialogService>(ConfirmDialogService);

  /**
   * Property abandoned
   *
   * @description
   * Whether the loss of the changes was accepted.
   *
   * @type {boolean}
   */
  private abandoned: boolean = false;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   *
   * @description
   * Holds every way out that brings no answer (Escape, the backdrop, the cross, « Annuler ») while the code has changes, and
   * opens on the code; on a touch screen, its keyboard would cover it before it is read.
   *
   * A step back in the history takes the panel away before anything can be asked: the article keeps the code then, and its page
   * asks before it leaves.
   */
  public constructor() {
    const view: Window | null = inject<Document>(DOCUMENT).defaultView;
    afterNextRender((): void => {
      if (!view?.matchMedia?.('(pointer: coarse)').matches) this.field().focus();
    });
    this.dialogRef.config.closePredicate = (result: unknown): boolean => {
      if (result !== undefined || this.abandoned || !this.changed()) return true;
      if (this.dialogRef.overlayRef.hasAttached()) void this.askToLeave();
      else if (this.blank()) return true;
      else this.submit();
      return false;
    };
  }
  // #endregion

  // #region Methods
  /**
   * Method beforeUnload
   *
   * @description
   * Asks for the warning of the browser before a reload or a closed tab loses the changes, as the page does for the article.
   *
   * @param {BeforeUnloadEvent} event - Exit of the document.
   */
  protected beforeUnload(event: BeforeUnloadEvent): void {
    if (!this.changed()) return;
    event.preventDefault();
    event.returnValue = '';
  }

  /**
   * Method showPane
   *
   * @description
   * Shows the pane chosen on a phone.
   *
   * @param {unknown} pane - Value of the pill.
   */
  protected showPane(pane: unknown): void {
    this.pane.set(pane === 'preview' ? 'preview' : 'code');
  }

  /**
   * Method apply
   *
   * @description
   * Writes a change that a tool asks for.
   *
   * @param {SourceEdit} edit - Change of the code.
   */
  protected apply(edit: SourceEdit): void {
    this.field().apply(edit);
  }

  /**
   * Method describe
   *
   * @description
   * Opens the line of the missing description.
   */
  protected describe(): void {
    this.apply(describeArchitecture(this.source()));
  }

  /**
   * Method useExample
   *
   * @description
   * Writes the example of the kind in an empty code, one step that the undo history takes back. A block that never had a code,
   * as the Markdown shortcut makes, starts from the first kind of Mermaid.
   */
  protected useExample(): void {
    const kind: DiagramKind | undefined = this.kind() ?? MERMAID_KINDS[0];
    const example: string | undefined = kind?.example[this.data.locale];
    if (example === undefined) return;
    this.pane.set('code');
    this.field().apply({
      from: 0,
      to: this.source().length,
      text: example,
      select: [example.length, example.length],
    });
  }

  /**
   * Method shortcut
   *
   * @description
   * Confirms with Ctrl+Enter or Cmd+Enter from anywhere in the dialog.
   *
   * @param {KeyboardEvent} event - Key pressed in the dialog.
   */
  protected shortcut(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.isComposing) return;
    event.preventDefault();
    this.submit();
  }

  /**
   * Method onSubmit
   *
   * @description
   * Confirms with the button.
   *
   * @param {Event} event - Submit event of the form.
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  /**
   * Method changed
   *
   * @description
   * Whether the code is not the one that the dialog opened on.
   *
   * @returns {boolean} Whether closing without an answer loses something.
   */
  private changed(): boolean {
    return this.source() !== this.data.diagram.source;
  }

  /**
   * Method submit
   *
   * @description
   * Closes with the code, without the blank lines of its end.
   */
  private submit(): void {
    if (!this.blank()) this.dialogRef.close(this.source().trimEnd());
  }

  /**
   * Method askToLeave
   *
   * @description
   * Asks before the changes are lost, then closes without an answer.
   *
   * @returns {Promise<void>} Completion after the answer.
   */
  private async askToLeave(): Promise<void> {
    const leave: boolean = await this.confirm.confirm({
      title: $localize`:@@admin.article.diagram.leave.title:Abandonner ce schéma\u00a0?`,
      description: this.data.existing
        ? $localize`:@@admin.article.diagram.leave.changes:Les modifications de son code seront perdues.`
        : $localize`:@@admin.article.diagram.leave.new:Son code sera perdu.`,
      confirmLabel: $localize`:@@admin.article.diagram.leave.confirm:Abandonner`,
      cancelLabel: $localize`:@@admin.article.diagram.leave.stay:Continuer`,
      tone: 'danger',
    });
    if (!leave) return;
    this.abandoned = true;
    this.dialogRef.close();
  }
  // #endregion
}
