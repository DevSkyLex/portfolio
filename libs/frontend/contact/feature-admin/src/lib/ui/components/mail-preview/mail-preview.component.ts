import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  afterNextRender,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  type ElementRef,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideSend } from '@ng-icons/lucide';
import type { RenderedMail } from '@vfortin/contact-web-data-access';
import {
  ButtonDirective,
  EMPTY_IMPORTS,
  SETTINGS_IMPORTS,
  SkeletonDirective,
  SpinnerComponent,
  ToggleGroupDirective,
  ToggleGroupItemDirective,
  type ContentLocale,
} from '@vfortin/ui';
import type { MailScheme } from '@internal/contact-web-feature-admin/lib/models/mail-scheme/mail-scheme.type';
import { MailFrameComponent } from '@internal/contact-web-feature-admin/lib/ui/components/mail-preview/components/mail-frame/mail-frame.component';
import { mailFrameDocument } from '@internal/contact-web-feature-admin/lib/utils/mail-frame-document/mail-frame-document.utils';

/**
 * Type MailPreviewView
 * @type MailPreviewView
 *
 * @description
 * What the preview shows of the mail: its layout, or the plain text that every mail carries beside it.
 */
type MailPreviewView = 'layout' | 'text';

/**
 * Interface MailMeasures
 * @interface MailMeasures
 *
 * @description
 * Texts that give the frame of the mail its height.
 */
interface MailMeasures {
  readonly paragraphs: readonly string[];
  readonly footer: string;
}

/**
 * Constant SIGNATURE_MARK
 *
 * @description
 * Line that opens the footer of a plain text mail.
 *
 * @type {string}
 */
const SIGNATURE_MARK: string = '\n-- \n';

/**
 * Component MailPreviewComponent
 * @class MailPreviewComponent
 *
 * @description
 * The mail as its reader gets it: the subject, then the layout in the colours of the administration or the plain
 * text, with the button that sends it to the owner. Beside the form it stays in the window and scrolls inside; under
 * it, on a narrow page, it is as tall as the mail. The page renders the text and gives the last good rendering, that
 * stays, dimmed, while the text on screen cannot be sent.
 */
@Component({
  selector: 'contact-mail-preview',
  imports: [
    SETTINGS_IMPORTS,
    ButtonDirective,
    EMPTY_IMPORTS,
    MailFrameComponent,
    NgIcon,
    SkeletonDirective,
    SpinnerComponent,
    ToggleGroupDirective,
    ToggleGroupItemDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The host is the item of the grid of the form: its hairline runs from the bar of the page to its foot, over the
  // block padding of the page and the room of the save bar, and the aside sticks to the window inside it. Under an alert,
  // which `data-under-alert` tells, it starts with the columns.
  host: {
    class:
      'block min-w-0 border-t border-border pt-6 @min-[1180px]:-mt-6 @min-[1180px]:-mb-24 @min-[1180px]:border-s @min-[1180px]:border-t-0 @min-[1180px]:pt-6 @min-[1180px]:pb-24 @min-[1180px]:ps-6 @min-[1180px]:in-data-under-alert:mt-0 @min-[1180px]:in-data-under-alert:pt-0',
  },
  templateUrl: './mail-preview.component.html',
})
export class MailPreviewComponent {
  // #region Properties
  /**
   * Property mail
   * @readonly
   *
   * @description
   * Last good rendering, `null` before one exists for the language on screen.
   *
   * @type {InputSignal<RenderedMail | null>}
   */
  public readonly mail: InputSignal<RenderedMail | null> = input.required<RenderedMail | null>();

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the text on screen, `null` for a mail that has only one.
   *
   * @type {InputSignal<ContentLocale | null>}
   */
  public readonly locale: InputSignal<ContentLocale | null> = input<ContentLocale | null>(null);

  /**
   * Property valid
   * @readonly
   *
   * @description
   * Whether the text on screen can be sent.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly valid: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Whether the typing stopped on a text that cannot be rendered: the last good one stays, dimmed. A variable
   * being typed is such a text for a moment, so this comes later than `valid`.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly stale: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property failure
   * @readonly
   *
   * @description
   * Reason of a refused rendering, `null` while all is well.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly failure: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property rendering
   * @readonly
   *
   * @description
   * Whether a rendering is running.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly rendering: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property testing
   * @readonly
   *
   * @description
   * Whether a test is being sent.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly testing: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property notifyTo
   * @readonly
   *
   * @description
   * Address of the owner, which receives the tests; `null` before it is known.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly notifyTo: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property retried
   * @readonly
   *
   * @description
   * « Réessayer » was pressed after a refused rendering.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly retried: OutputEmitterRef<void> = output<void>();

  /**
   * Property testRequested
   * @readonly
   *
   * @description
   * « M’envoyer un test » was pressed.
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly testRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property view
   * @readonly
   *
   * @description
   * What the preview shows of the mail.
   *
   * @type {WritableSignal<MailPreviewView>}
   */
  protected readonly view: WritableSignal<MailPreviewView> = signal<MailPreviewView>('layout');

  /**
   * Property content
   * @readonly
   *
   * @description
   * Document of the frame, in the colours of the administration.
   *
   * @type {Signal<string>}
   */
  protected readonly content: Signal<string> = computed<string>((): string => {
    const mail: RenderedMail | null = this.mail();
    return mail ? mailFrameDocument(mail.html, this.scheme()) : '';
  });

  /**
   * Property measures
   * @readonly
   *
   * @description
   * Plain text in the parts that the layout spaces: the paragraphs of the message, then what follows the signature
   * mark, set smaller.
   *
   * @type {Signal<MailMeasures>}
   */
  protected readonly measures: Signal<MailMeasures> = computed<MailMeasures>((): MailMeasures => {
    const text: string = this.mail()?.text.trimEnd() ?? '';
    // The last one: a message may hold the same line.
    const mark: number = text.lastIndexOf(SIGNATURE_MARK);
    const end: number = mark < 0 ? text.length : mark;
    return {
      paragraphs: text
        .slice(0, end)
        .trimEnd()
        .split(/\n{2,}/),
      footer: text.slice(end + SIGNATURE_MARK.length),
    };
  });

  /**
   * Property itemClasses
   * @readonly
   *
   * @description
   * Item of the view toggle, 32 px high with a 40 px target on a touch screen. Without a border, it takes the
   * focus ring of links.
   *
   * @type {string}
   */
  protected readonly itemClasses: string =
    'relative h-7 min-w-0 rounded-full border-0 px-3 text-[0.8125rem]/5 outline-2 focus-visible:outline-accent/55 pointer-coarse:h-9 pointer-coarse:px-3.5 pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-0.5';

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide icon of the test.
   */
  protected readonly icons: { readonly send: typeof lucideSend } = { send: lucideSend } as const;

  /**
   * Property scheme
   * @readonly
   *
   * @description
   * Colours of the administration, read on the document: the theme belongs to the shell.
   *
   * @type {WritableSignal<MailScheme>}
   */
  private readonly scheme: WritableSignal<MailScheme> = signal<MailScheme>('dark');

  /**
   * Property region
   * @readonly
   *
   * @description
   * Region of the preview, that takes the focus of the button removed by a good rendering.
   *
   * @type {Signal<ElementRef<HTMLElement>>}
   */
  private readonly region: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('region');

  /**
   * Property retryButton
   * @readonly
   *
   * @description
   * Button of a failed rendering.
   *
   * @type {Signal<ElementRef<HTMLButtonElement> | undefined>}
   */
  private readonly retryButton: Signal<ElementRef<HTMLButtonElement> | undefined> =
    viewChild<ElementRef<HTMLButtonElement>>('retryButton');
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Follows the theme of the administration, and keeps the focus in the preview when a good rendering removes the
   * button that asked for it.
   */
  public constructor() {
    const document: Document = inject<Document>(DOCUMENT);
    const root: HTMLElement = document.documentElement;
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    // A view effect runs before the template removes the button, whose focus can still be read.
    effect((): void => {
      if (this.failure()) return;
      untracked((): void => {
        const button: HTMLButtonElement | undefined = this.retryButton()?.nativeElement;
        if (button && button === document.activeElement) this.region().nativeElement.focus();
      });
    });
    afterNextRender((): void => {
      const read = (): void =>
        this.scheme.set(root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
      const observer: MutationObserver = new MutationObserver(read);
      observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
      destroyRef.onDestroy((): void => observer.disconnect());
      read();
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method show
   * @method show
   *
   * @description
   * Follows the toggle of the view.
   *
   * @param {unknown} view - Value of the pressed button.
   */
  protected show(view: unknown): void {
    if (view === 'layout' || view === 'text') this.view.set(view);
  }

  /**
   * Method retry
   * @method retry
   *
   * @description
   * Asks for the rendering again, once at a time.
   */
  protected retry(): void {
    if (!this.rendering()) this.retried.emit();
  }

  /**
   * Method test
   * @method test
   *
   * @description
   * Asks for a test unless one is on its way or the text cannot be sent: the button only says so
   * (`aria-disabled`), because a disabled one would lose the focus of the keyboard.
   */
  protected test(): void {
    if (this.valid() && !this.testing()) this.testRequested.emit();
  }
  // #endregion
}
