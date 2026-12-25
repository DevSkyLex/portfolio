import {
  type WritableSignal,
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  LOCALE_ID,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  type InputSignal,
  type Signal,
} from '@angular/core';
import {
  ContactFormStore,
  type ContactFormStoreType,
  type ContactRequest,
  type ServerFieldError,
} from '@vfortin/contact-web-data-access';
import {
  ButtonDirective,
  ProfileIconComponent,
  RevealDirective,
  SectionHeadingComponent,
  TextRevealDirective,
  TileDirective,
} from '@vfortin/ui';
import { NgIcon } from '@ng-icons/core';
import { lucideCheck, lucideCopy } from '@ng-icons/lucide';
import { ContactFormComponent } from '@internal/contact-web-feature/lib/ui/forms/contact-form/contact-form.component';
import type { ContactCv } from '@internal/contact-web-feature/lib/ui/sections/contact-section/models/contact-cv.interface';
import type { ContactLink } from '@internal/contact-web-feature/lib/ui/sections/contact-section/models/contact-link.interface';
import type { ContactTexts } from '@internal/contact-web-feature/lib/ui/sections/contact-section/models/contact-texts.interface';
import type { ContactFormValues } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-values.model';

/** Time the outcome of a copy stays on screen. */
const COPY_FEEDBACK_MS: number = 2500;

/** Characters of an introduction that still reads as the second line of the title, in the same size. */
const LARGE_INTRO: number = 70;

/**
 * Component ContactSectionComponent
 * @class ContactSectionComponent
 *
 * @description
 * Home contact section: contact details beside the contact form. A sent message replaces the form
 * with a confirmation, which can bring back a blank form; failures stay in toasts. It owns a scoped
 * store, so pending, success and failure state is isolated to this section instance; the shell defers
 * and hydrates it on viewport (D16, D22).
 */
@Component({
  selector: 'contact-section',
  imports: [
    ButtonDirective,
    ContactFormComponent,
    NgIcon,
    ProfileIconComponent,
    RevealDirective,
    SectionHeadingComponent,
    TextRevealDirective,
    TileDirective,
  ],
  templateUrl: './contact-section.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [ContactFormStore],
})
export class ContactSectionComponent {
  // #region Properties
  /**
   * Property links
   * @readonly
   *
   * @description
   * E-mail and profile links shown beside the form, in display order; the shell passes the
   * snapshot's.
   *
   * @type {InputSignal<readonly ContactLink[]>}
   */
  public readonly links: InputSignal<readonly ContactLink[]> = input<readonly ContactLink[]>([]);

  /** Texts of the owner, `null` when they gave none. */
  public readonly texts: InputSignal<ContactTexts | null> = input<ContactTexts | null>(null);

  /** CV of the owner, `null` without one. */
  public readonly cv: InputSignal<ContactCv | null> = input<ContactCv | null>(null);

  /** Line that says when the owner is available, `null` without one. */
  public readonly availability: InputSignal<string | null> = input<string | null>(null);

  /** Title of the site, which the one of the owner replaces. */
  protected readonly title: string = $localize`:@@section.contact:Contact`;

  /** Text under the title: the introduction of the owner, or the one of the site. */
  protected readonly lead: Signal<string> = computed<string>(
    (): string =>
      this.texts()?.intro ??
      $localize`:@@contact.lead: Pour un poste, une mission ou une question. `,
  );

  /** Whether that text is short enough for the size of the title; a longer one is a paragraph. */
  protected readonly large: Signal<boolean> = computed<boolean>(
    (): boolean => (this.texts()?.intro?.length ?? 0) <= LARGE_INTRO,
  );

  /** Title of the confirmation of the site, which the one of the owner replaces. */
  protected readonly sentTitle: string = $localize`:@@contact.sent.title: Message envoyé `;

  /** Whether the owner wrote the title or the text under it: the two keep one size. */
  protected readonly written: Signal<boolean> = computed<boolean>(
    (): boolean => !!this.texts()?.title || !!this.texts()?.intro,
  );

  /** Classes of the column of these texts, which measures them: a long word breaks rather than widen it. */
  protected readonly ownerColumn: string =
    '@container w-full wrap-anywhere [--title:var(--text-d1)] @max-[48rem]:[--title:var(--text-d1-sm)]';

  /**
   * Classes of the title. It shrinks where the column has no room for « professionnellement » (9 em, and up to 9.4 on
   * Linux, which rounds the width of each letter); a longer word is cut, with a hyphen where the reader made the letters
   * larger or wider (D60).
   */
  protected readonly ownerTitle: string =
    '[&>h2]:text-[length:min(var(--title),max(1.75rem,100cqw/9.4))]/[1.2] in-[[data-text],[data-spacing],[data-font]]:hyphens-auto';

  /** The same for the text of that size under it. */
  protected readonly ownerLead: string =
    'text-[length:min(var(--title),max(1.75rem,100cqw/9.4))]/[1.2]! in-[[data-text],[data-spacing],[data-font]]:hyphens-auto';

  /** E-mail link, with the address itself as its text. */
  protected readonly email: Signal<ContactLink | null> = computed<ContactLink | null>(
    (): ContactLink | null => {
      const link: ContactLink | undefined = this.links().find(
        (item: ContactLink): boolean => item.kind === 'email',
      );
      return link ? { ...link, label: link.href.replace(/^mailto:/, '') } : null;
    },
  );

  /** Every other link, as a button with its icon. */
  protected readonly profiles: Signal<readonly ContactLink[]> = computed<readonly ContactLink[]>(
    (): readonly ContactLink[] =>
      this.links().filter((item: ContactLink): boolean => item.kind !== 'email'),
  );

  /**
   * Property store
   * @readonly
   *
   * @description
   * Component-scoped submission store used to send messages and expose confirmation state.
   *
   * @type {ContactFormStoreType}
   */
  protected readonly store: ContactFormStoreType = inject<ContactFormStoreType>(ContactFormStore);

  /**
   * Property host
   * @readonly
   *
   * @description
   * Section host element used to locate and focus elements after rendering.
   *
   * @type {ElementRef<HTMLElement>}
   */
  private readonly host: ElementRef<HTMLElement> = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Current injector passed to `afterNextRender` for safe focus scheduling.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Contact request locale normalized from Angular's active locale identifier.
   *
   * @type {ContactRequest['locale']}
   */
  private readonly locale: ContactRequest['locale'] = inject<string>(LOCALE_ID).startsWith('en')
    ? 'en'
    : 'fr';

  /**
   * Property sent
   * @readonly
   *
   * @description
   * First name and address of the last sent message while its confirmation replaces the form,
   * `null` while the form is shown.
   *
   * @type {WritableSignal<{ readonly name: string; readonly email: string } | null>}
   */
  protected readonly sent: WritableSignal<{
    readonly name: string;
    readonly email: string;
  } | null> = signal<{ readonly name: string; readonly email: string } | null>(null);

  /**
   * Property formHeight
   * @readonly
   *
   * @description
   * Height in pixels of the form when it was sent: the confirmation keeps it, so the page below does
   * not jump up. `null` before the first sending.
   *
   * @type {WritableSignal<number | null>}
   */
  protected readonly formHeight: WritableSignal<number | null> = signal<number | null>(null);

  /** Icons of the copy button, before and after the copy. */
  protected readonly icons: {
    readonly copy: typeof lucideCopy;
    readonly sent: typeof lucideCheck;
  } = { copy: lucideCopy, sent: lucideCheck } as const;

  /** Outcome of the last copy of the address, `null` once its message is gone. */
  private readonly copyOutcome: WritableSignal<'copied' | 'failed' | null> = signal<
    'copied' | 'failed' | null
  >(null);

  protected readonly copied: Signal<boolean> = computed<boolean>(
    (): boolean => this.copyOutcome() === 'copied',
  );

  /** Message shown and announced after a copy. */
  protected readonly copyStatus: Signal<string> = computed<string>((): string => {
    const outcome: 'copied' | 'failed' | null = this.copyOutcome();
    if (outcome === null) return '';
    return outcome === 'copied'
      ? $localize`:@@contact.copied:Adresse copiée`
      : $localize`:@@contact.copyFailed:La copie a échoué`;
  });

  private copyTimer: ReturnType<typeof setTimeout> | undefined;

  /**
   * Property generation
   * @readonly
   *
   * @description
   * Instance number of the form: incremented when the visitor writes another message, so that a blank
   * form replaces the sent one.
   *
   * @type {WritableSignal<number>}
   */
  protected readonly generation: WritableSignal<number> = signal<number>(0);

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Field errors returned for the last submission, handed back to the form.
   *
   * @type {WritableSignal<readonly ServerFieldError[]>}
   */
  protected readonly serverErrors: WritableSignal<readonly ServerFieldError[]> = signal<
    readonly ServerFieldError[]
  >([]);

  // #endregion

  // #region Constructor
  public constructor() {
    inject<DestroyRef>(DestroyRef).onDestroy((): void => clearTimeout(this.copyTimer));
  }
  // #endregion

  // #region Methods
  /** Copies the address; the message says whether the browser allowed it, then leaves. */
  protected async copy(address: string): Promise<void> {
    let outcome: 'copied' | 'failed' = 'failed';
    try {
      await this.document.defaultView?.navigator.clipboard.writeText(address);
      outcome = 'copied';
    } catch {
      // Refused by the browser (permission, insecure context): reported as a failure.
    }
    this.copyOutcome.set(outcome);
    clearTimeout(this.copyTimer);
    this.copyTimer = setTimeout((): void => this.copyOutcome.set(null), COPY_FEEDBACK_MS);
  }

  /**
   * Method send
   * @method send
   *
   * @description
   * Sends the form values in the page locale and returns server field errors to the form. Once sent,
   * a confirmation replaces the form and takes the focus, so assistive technologies announce it.
   *
   * @param {ContactFormValues} values - Valid values emitted by the form.
   *
   * @returns {Promise<void>} Resolves once the request completes.
   */
  protected async send(values: ContactFormValues): Promise<void> {
    this.serverErrors.set(await this.store.send({ ...values, locale: this.locale }));
    if (!this.store.sent()) return;
    const name: string = values.name.trim().split(/\s+/)[0] ?? '';
    this.formHeight.set(
      this.host.nativeElement.querySelector<HTMLElement>('contact-form form')?.offsetHeight ?? null,
    );
    this.sent.set({ name, email: this.store.sentTo() ?? values.email });
    this.store.reset();
    this.serverErrors.set([]);
    this.focus('#contact-sent-title', true);
  }

  /**
   * Method again
   * @method again
   *
   * @description
   * Brings back a blank form in place of the confirmation, focused on its first field.
   */
  protected again(): void {
    this.sent.set(null);
    this.generation.update((n: number): number => n + 1);
    this.focus('#contact-subject');
  }

  /**
   * Method focus
   * @method focus
   *
   * @description
   * Schedules focus on the first matching section element after Angular renders the current state.
   *
   * @param {string} selector - CSS selector for the target within the section host.
   * @param {boolean} clear - Whether its scroll margin places it, rather than the browser: Firefox leaves behind the header
   * an element of which a part still shows.
   */
  private focus(selector: string, clear: boolean = false): void {
    afterNextRender(
      (): void => {
        const target: HTMLElement | null =
          this.host.nativeElement.querySelector<HTMLElement>(selector);
        target?.focus({ preventScroll: clear });
        if (clear) target?.scrollIntoView({ block: 'nearest' });
      },
      { injector: this.injector },
    );
  }
  // #endregion
}
