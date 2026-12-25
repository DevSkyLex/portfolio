import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
  type ElementRef,
  type InputSignal,
  type ModelSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';

/** Step of the indentation of both languages. */
const STEP: string = '  ';

/**
 * Component DiagramSourceFieldComponent
 * @class DiagramSourceFieldComponent
 *
 * @description
 * Code of a diagram, with its line numbers. The field has the size of its text and its frame scrolls, so that the numbers and the
 * marked lines follow without a script.
 *
 * Tab and Shift+Tab indent. Escape gives Tab back to the page until the field is left or typed in, so that
 * the keyboard is never held (WCAG 2.1.2); only the next Escape reaches the dialog. Every change goes through the undo history of
 * the browser.
 */
@Component({
  selector: 'content-diagram-source-field',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-h-0 flex-col' },
  templateUrl: './diagram-source-field.component.html',
})
export class DiagramSourceFieldComponent {
  // #region Properties
  /**
   * Property value
   * @readonly
   *
   * @description
   * Code being written.
   *
   * @type {ModelSignal<string>}
   */
  public readonly value: ModelSignal<string> = model.required<string>();

  /**
   * Property caret
   * @readonly
   *
   * @description
   * Offset of the caret, or of the start of the selection.
   *
   * @type {ModelSignal<number>}
   */
  public readonly caret: ModelSignal<number> = model<number>(0);

  /**
   * Property controlId
   * @readonly
   *
   * @description
   * Id of the text area, which the dialog focuses when it opens.
   *
   * @type {InputSignal<string>}
   */
  public readonly controlId: InputSignal<string> = input.required<string>();

  /**
   * Property describedBy
   * @readonly
   *
   * @description
   * Id of the errors of the code, `null` without any.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly describedBy: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property marked
   * @readonly
   *
   * @description
   * Numbers of the lines that hold an error, from 1.
   *
   * @type {InputSignal<readonly number[]>}
   */
  public readonly marked: InputSignal<readonly number[]> = input<readonly number[]>([]);

  /**
   * Property released
   * @readonly
   *
   * @description
   * Whether Tab leaves the field instead of indenting.
   *
   * @type {Signal<boolean>}
   */
  public readonly released: Signal<boolean>;

  /**
   * Property lines
   * @readonly
   *
   * @description
   * Lines of the code.
   *
   * @type {Signal<readonly string[]>}
   */
  protected readonly lines: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => this.value().split('\n'),
  );

  /**
   * Property bands
   * @readonly
   *
   * @description
   * Marked lines that the code still has: its errors come a moment after a line is erased.
   *
   * @type {Signal<readonly number[]>}
   */
  protected readonly bands: Signal<readonly number[]> = computed<readonly number[]>(
    (): readonly number[] =>
      this.marked().filter((line: number): boolean => line <= this.lines().length),
  );

  /**
   * Property columns
   * @readonly
   *
   * @description
   * Length of the longest line, which gives its width to the field; a pasted tab takes two columns.
   *
   * @type {Signal<number>}
   */
  protected readonly columns: Signal<number> = computed<number>((): number =>
    Math.max(...this.lines().map((line: string): number => line.replaceAll('\t', STEP).length)),
  );

  /**
   * Property digits
   * @readonly
   *
   * @description
   * Length of the last line number.
   *
   * @type {Signal<number>}
   */
  protected readonly digits: Signal<number> = computed<number>(
    (): number => String(this.lines().length).length,
  );

  /**
   * Property field
   * @readonly
   *
   * @description
   * Text area.
   *
   * @type {Signal<ElementRef<HTMLTextAreaElement>>}
   */
  private readonly field: Signal<ElementRef<HTMLTextAreaElement>> =
    viewChild.required<ElementRef<HTMLTextAreaElement>>('field');

  /**
   * Property frame
   * @readonly
   *
   * @description
   * Box that scrolls the code and its line numbers together.
   *
   * @type {Signal<ElementRef<HTMLElement>>}
   */
  private readonly frame: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('frame');

  /**
   * Property free
   * @readonly
   *
   * @description
   * Writable side of `released`.
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly free: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document whose editing command keeps the undo history of the field.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the scrolling that waits for the rendering.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   *
   * @description
   * Gives the reading side of the released state.
   */
  public constructor() {
    this.released = this.free.asReadonly();
  }
  // #endregion

  // #region Methods
  /**
   * Method focus
   * @method focus
   *
   * @description
   * Gives the focus to the code, with the caret at its end and the first lines in view.
   */
  public focus(): void {
    const field: HTMLTextAreaElement = this.field().nativeElement;
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
    this.readCaret();
  }

  /**
   * Method apply
   * @method apply
   *
   * @description
   * Writes a change as one step of the undo history, then gives the focus to what it selects.
   *
   * @param {SourceEdit} edit - Change of the code on display.
   */
  public apply(edit: SourceEdit): void {
    const field: HTMLTextAreaElement = this.field().nativeElement;
    field.focus({ preventScroll: true });
    field.setSelectionRange(edit.from, edit.to);
    if (edit.text !== '' || edit.to > edit.from) this.write(edit.text);
    this.select(...edit.select);
  }

  /**
   * Method selectLine
   * @method selectLine
   *
   * @description
   * Selects the text of a line, without its indentation, and brings it into view.
   *
   * @param {number} line - Number of the line, from 1.
   */
  public selectLine(line: number): void {
    const lines: readonly string[] = this.lines();
    const index: number = Math.min(Math.max(line, 1), lines.length) - 1;
    const text: string = lines[index] ?? '';
    const start: number = lines
      .slice(0, index)
      .reduce((sum: number, before: string): number => sum + before.length + 1, 0);
    this.field().nativeElement.focus({ preventScroll: true });
    this.select(start + text.length - text.trimStart().length, start + text.length);
  }

  /**
   * Method onInput
   *
   * @description
   * Takes the typed text.
   */
  protected onInput(): void {
    this.free.set(false);
    this.value.set(this.field().nativeElement.value);
    this.readCaret();
  }

  /**
   * Method readCaret
   *
   * @description
   * Follows the caret after a key, a press or a selection.
   */
  protected readCaret(): void {
    this.caret.set(this.field().nativeElement.selectionStart);
  }

  /**
   * Method onBlur
   *
   * @description
   * Gives Tab its indentation back for the next visit.
   */
  protected onBlur(): void {
    this.free.set(false);
  }

  /**
   * Method onKeydown
   *
   * @description
   * Indents with Tab, keeps the indentation on a new line, and frees Tab with a first Escape, that the dialog does not see.
   *
   * @param {KeyboardEvent} event - Key pressed in the code.
   */
  protected onKeydown(event: KeyboardEvent): void {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && !this.free()) {
      event.preventDefault();
      event.stopPropagation();
      this.free.set(true);
    } else if (event.key === 'Tab' && !this.free()) {
      event.preventDefault();
      this.indent(event.shiftKey);
    } else if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      const { selectionStart, value }: HTMLTextAreaElement = this.field().nativeElement;
      const line: string = value.slice(
        value.lastIndexOf('\n', selectionStart - 1) + 1,
        selectionStart,
      );
      const deeper: string = /\{\s*$/.test(line) ? STEP : '';
      this.write(`\n${/^\s*/.exec(line)?.[0] ?? ''}${deeper}`);
      this.reveal(this.field().nativeElement.selectionStart);
    }
  }

  /**
   * Method indent
   *
   * @description
   * Moves the lines of the selection by one step; a caret without selection writes the step where it stands.
   *
   * @param {boolean} back - Whether the step is taken away.
   */
  private indent(back: boolean): void {
    const field: HTMLTextAreaElement = this.field().nativeElement;
    const { selectionEnd: to, selectionStart: from, value }: HTMLTextAreaElement = field;
    if (!back && !value.slice(from, to).includes('\n')) {
      this.write(STEP);
      return;
    }
    const start: number = value.lastIndexOf('\n', from - 1) + 1;
    const next: number = value.indexOf('\n', to);
    const end: number = next < 0 ? value.length : next;
    const block: string = value.slice(start, end);
    const moved: string = back
      ? block.replace(/^(?: {1,2}|\t)/gm, '')
      : block.replace(/^(?=[^\n])/gm, STEP);
    if (moved === block) return;
    field.setSelectionRange(start, end);
    this.write(moved);
    const caret: number = Math.max(start, from + moved.length - block.length);
    this.select(from === to ? caret : start, from === to ? caret : start + moved.length);
  }

  /**
   * Method write
   *
   * @description
   * Replaces the selection. The editing command is the only way to keep the undo history of the browser; without it, the text
   * is set and announced as an input.
   *
   * @param {string} text - Text to write, empty to erase the selection.
   */
  private write(text: string): void {
    const field: HTMLTextAreaElement = this.field().nativeElement;
    const written: boolean =
      this.document.execCommand?.(text ? 'insertText' : 'delete', false, text) ?? false;
    if (written) return;
    field.setRangeText(text, field.selectionStart, field.selectionEnd, 'end');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /**
   * Method select
   *
   * @description
   * Selects a range and brings its start into view.
   *
   * @param {number} from - Start offset.
   * @param {number} to - End offset.
   */
  private select(from: number, to: number): void {
    this.field().nativeElement.setSelectionRange(from, to);
    this.readCaret();
    this.reveal(from);
  }

  /**
   * Method reveal
   *
   * @description
   * Scrolls the frame to an offset: a selection set by script does not do it, and the text area itself never scrolls.
   * It waits for the rendering, which gives the text area the size of a code just written.
   *
   * @param {number} offset - Offset in the code.
   */
  private reveal(offset: number): void {
    afterNextRender({ read: (): void => this.scrollTo(offset) }, { injector: this.injector });
  }

  /**
   * Method scrollTo
   *
   * @description
   * Moves the frame when an offset is out of sight.
   *
   * @param {number} offset - Offset in the code.
   */
  private scrollTo(offset: number): void {
    const field: HTMLTextAreaElement = this.field().nativeElement;
    const frame: HTMLElement = this.frame().nativeElement;
    const style: CSSStyleDeclaration = getComputedStyle(field);
    const row: number = Number.parseFloat(style.lineHeight);
    if (!Number.isFinite(row)) return;
    const before: readonly string[] = field.value.slice(0, offset).split('\n');
    const top: number = Number.parseFloat(style.paddingTop) + (before.length - 1) * row;
    if (top < frame.scrollTop + row || top + 2 * row > frame.scrollTop + frame.clientHeight) {
      frame.scrollTop = top - (frame.clientHeight - row) / 2;
    }
    const share: number = (before.at(-1)?.length ?? 0) / Math.max(this.columns(), 1);
    const left: number = share * field.offsetWidth;
    if (left < frame.scrollLeft || left > frame.scrollLeft + frame.clientWidth * 0.8) {
      frame.scrollLeft = left - frame.clientWidth * 0.4;
    }
  }
  // #endregion
}
