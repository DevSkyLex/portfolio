import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  ElementRef,
  afterRenderEffect,
  inject,
  input,
  type InputSignal,
} from '@angular/core';

/**
 * Constant FRAME_CLASSES
 *
 * @description
 * Frame over the whole host, out of sight until its mail is laid out.
 *
 * @type {string}
 */
const FRAME_CLASSES: string = 'invisible absolute inset-0 size-full border-0';

/**
 * Component MailFrameComponent
 * @class MailFrameComponent
 *
 * @description
 * A mail in an `iframe` whose sandbox allows nothing: no script, no form, no window, an origin of its own. That
 * sandbox, with the content policy that a `srcdoc` document takes from the site, is what keeps the page safe from
 * the document. The frame is made here rather than in the template because Angular would strip the styles of the
 * mail from a bound `srcdoc`, and because a frame turns blank while it loads: each new document loads in a second
 * frame, which takes the place of the first once it is laid out. Safari empties the undo history of the whole page
 * whenever a frame loads: there, Cmd+Z takes back nothing typed before the last document.
 */
@Component({
  selector: 'contact-mail-frame',
  template: '',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'absolute inset-0 block' },
})
export class MailFrameComponent {
  // #region Properties
  /**
   * Property content
   * @readonly
   *
   * @description
   * Complete HTML document of the mail.
   *
   * @type {InputSignal<string>}
   */
  public readonly content: InputSignal<string> = input.required<string>();

  /**
   * Property label
   * @readonly
   *
   * @description
   * Name of the frame for a screen reader.
   *
   * @type {InputSignal<string>}
   */
  public readonly label: InputSignal<string> = input.required<string>();

  /**
   * Property host
   * @readonly
   *
   * @description
   * Element that holds the frames.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property page
   * @readonly
   *
   * @description
   * Document that creates the frames.
   *
   * @type {Document}
   */
  private readonly page: Document = inject<Document>(DOCUMENT);

  /**
   * Property loading
   *
   * @description
   * Frame that is not laid out yet; a newer document takes its place.
   *
   * @type {HTMLIFrameElement | null}
   */
  private loading: HTMLIFrameElement | null = null;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Shows every new document.
   */
  public constructor() {
    afterRenderEffect({ write: (): void => this.load(this.content(), this.label()) });
  }
  // #endregion

  // #region Methods
  /**
   * Method load
   * @method load
   *
   * @description
   * Loads a document out of sight, then shows it and removes the frame it replaces, once the new one is painted.
   *
   * @param {string} content - Document of the mail.
   * @param {string} label - Name of the frame.
   */
  private load(content: string, label: string): void {
    this.loading?.remove();
    const shown: Element | null = this.host.lastElementChild;
    const frame: HTMLIFrameElement = this.page.createElement('iframe');
    frame.setAttribute('sandbox', '');
    // The group around the frame scrolls and takes the focus; a mail holds nothing to reach.
    frame.tabIndex = -1;
    frame.title = label;
    frame.className = FRAME_CLASSES;
    // Before the insertion: the first `load` is then the one of the mail.
    frame.srcdoc = content;
    frame.addEventListener(
      'load',
      (): void => {
        this.loading = null;
        frame.classList.remove('invisible');
        requestAnimationFrame(() => requestAnimationFrame((): void => shown?.remove()));
      },
      { once: true },
    );
    this.loading = frame;
    this.host.append(frame);
  }
  // #endregion
}
