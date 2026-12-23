import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  type InputSignal,
  type InputSignalWithTransform,
  type OutputEmitterRef,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import {
  FormField,
  disabled,
  form,
  validate,
  type FieldState,
  type FieldTree,
} from '@angular/forms/signals';
import {
  type ArticleDocumentDraft,
  type LegalDocumentKind,
  emptyArticleDocument,
  isArticleEmpty,
} from '@vfortin/content-web-data-access/admin';
import { ConfirmDialogService, FieldComponent } from '@vfortin/ui';
import type { ContentLocale } from '@internal/content-web-feature-admin/lib/models/content-locale/content-locale.type';
import type { LocaleFieldReading } from '@internal/content-web-feature-admin/lib/models/locale-field-reading/locale-field-reading.interface';
import type { LocaleFieldState } from '@internal/content-web-feature-admin/lib/models/locale-field-state/locale-field-state.type';
import type { LegalDocumentTexts } from '@internal/content-web-feature-admin/lib/models/legal-document-texts/legal-document-texts.interface';
import { ArticleEditorComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/article-editor.component';
import { LocaleSwitchComponent } from '@internal/content-web-feature-admin/lib/ui/components/locale-switch/locale-switch.component';
import { SaveBarComponent } from '@internal/content-web-feature-admin/lib/ui/components/save-bar/save-bar.component';
import type { LegalDocumentFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/legal-document-form/models/legal-document-form-values.model';
import { exceedsArticleLimits } from '@internal/content-web-feature-admin/lib/utils/article-limits/article-limits.utils';
import { focusFirstError } from '@internal/content-web-feature-admin/lib/utils/focus-error/focus-error.utils';
import { localeFieldStates } from '@internal/content-web-feature-admin/lib/utils/locale-field-states/locale-field-states.utils';
import { localizedFieldName } from '@internal/content-web-feature-admin/lib/utils/localized-field-name/localized-field-name.utils';

/**
 * Type FormError
 * @type FormError
 *
 * @description
 * Result of a field validator.
 */
type FormError = { kind: string; message: string } | null;

/**
 * Component LegalDocumentFormComponent
 * @class LegalDocumentFormComponent
 *
 * @description
 * Form of one legal document on the « Légal » page: what it covers and where it is published, then the
 * document in the article editor (D40, without image: legal documents hold no figure, so the editor
 * gets no upload), one language shown at a time (both editors stay alive, as in the project editor)
 * with the language toggle in the label row, and the `content-save-bar`. An invalid submit or a refused
 * save shows the language in error. Both languages are required, the page being public at once; server
 * field errors (`body.fr`, `body.en`) stay until the document changes; « Abandonner » asks before
 * restoring the loaded documents.
 */
@Component({
  selector: 'content-legal-document-form',
  imports: [
    ArticleEditorComponent,
    FieldComponent,
    FormField,
    LocaleSwitchComponent,
    SaveBarComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './legal-document-form.component.html',
})
export class LegalDocumentFormComponent {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * Document edited, which names the ids of the form.
   *
   * @type {InputSignal<LegalDocumentKind>}
   */
  public readonly kind: InputSignal<LegalDocumentKind> = input.required<LegalDocumentKind>();

  /**
   * Property texts
   * @readonly
   *
   * @description
   * Copy of the document.
   *
   * @type {InputSignal<LegalDocumentTexts>}
   */
  public readonly texts: InputSignal<LegalDocumentTexts> = input.required<LegalDocumentTexts>();

  /**
   * Property values
   * @readonly
   *
   * @description
   * Documents loaded or last saved; a new value resets the form.
   *
   * @type {InputSignal<LegalDocumentFormValues>}
   */
  public readonly values: InputSignal<LegalDocumentFormValues> =
    input.required<LegalDocumentFormValues>();

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a save is running, of either document: the editors are locked.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property serverErrors
   * @readonly
   *
   * @description
   * Field errors of the last save of this document (`body.fr`, `body.en`).
   *
   * @type {InputSignal<readonly { readonly field: string; readonly message: string }[]>}
   */
  public readonly serverErrors: InputSignal<
    readonly { readonly field: string; readonly message: string }[]
  > = input<readonly { readonly field: string; readonly message: string }[]>([]);

  /**
   * Property submitted
   * @readonly
   *
   * @description
   * Emits valid documents to save.
   *
   * @type {OutputEmitterRef<LegalDocumentFormValues>}
   */
  public readonly submitted: OutputEmitterRef<LegalDocumentFormValues> =
    output<LegalDocumentFormValues>();

  /**
   * Property locales
   * @readonly
   *
   * @description
   * Languages, one editor each.
   *
   * @type {readonly ContentLocale[]}
   */
  protected readonly locales: readonly ContentLocale[] = ['fr', 'en'];

  /**
   * Property shown
   * @readonly
   *
   * @description
   * Language the editor shows.
   *
   * @type {WritableSignal<ContentLocale>}
   */
  protected readonly shown: WritableSignal<ContentLocale> = signal<ContentLocale>('fr');

  /**
   * Property label
   * @readonly
   *
   * @description
   * Label of the document field, also naming its language toggle; the tab already names the document.
   *
   * @type {string}
   */
  protected readonly label: string = $localize`:@@admin.legal.form.text:Texte`;

  /**
   * Property fieldName
   * @readonly
   *
   * @description
   * Accessible name of a localized control (« Texte en français »).
   *
   * @type {typeof localizedFieldName}
   */
  protected readonly fieldName: typeof localizedFieldName = localizedFieldName;

  /**
   * Property editorClasses
   * @readonly
   *
   * @description
   * Measure of the text in the article editor: the 760 px of the public page, left aligned in the full
   * width frame, so that a line ends where the reader sees it end.
   *
   * @type {string}
   */
  protected readonly editorClasses: string = '[&_[role=textbox]>*]:max-w-[760px]';

  /**
   * Property host
   * @readonly
   *
   * @description
   * Host element, searched for the first field in error.
   *
   * @type {HTMLElement}
   */
  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus on the first error, once the messages are rendered.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);

  /**
   * Property confirmations
   * @readonly
   *
   * @description
   * Asks before discarding the changes.
   *
   * @type {ConfirmDialogService}
   */
  private readonly confirmations: ConfirmDialogService =
    inject<ConfirmDialogService>(ConfirmDialogService);

  /**
   * Property sentValues
   * @readonly
   *
   * @description
   * Documents of the last submission, against which server errors are matched.
   *
   * @type {WritableSignal<LegalDocumentFormValues | null>}
   */
  private readonly sentValues: WritableSignal<LegalDocumentFormValues | null> =
    signal<LegalDocumentFormValues | null>(null);

  /**
   * Property model
   * @readonly
   *
   * @description
   * Documents edited by the form.
   *
   * @type {WritableSignal<LegalDocumentFormValues>}
   */
  private readonly model: WritableSignal<LegalDocumentFormValues> = signal<LegalDocumentFormValues>(
    { fr: emptyArticleDocument(), en: emptyArticleDocument() },
  );

  /**
   * Property legalForm
   * @readonly
   *
   * @description
   * Signal Form of both documents.
   *
   * @type {FieldTree<LegalDocumentFormValues, string | number, 'writable'>}
   */
  protected readonly legalForm: FieldTree<LegalDocumentFormValues, string | number, 'writable'> =
    form(this.model, (path): void => {
      for (const locale of ['fr', 'en'] as const) {
        // The answer of a save replaces both documents: nothing may be typed meanwhile.
        disabled(path[locale], (): boolean => this.pending());
        validate(path[locale], ({ value }): FormError => {
          const document: ArticleDocumentDraft = value();
          if (isArticleEmpty(document))
            return {
              kind: 'required',
              message:
                locale === 'fr'
                  ? $localize`:@@admin.legal.form.required.fr:Le document français est obligatoire.`
                  : $localize`:@@admin.legal.form.required.en:Le document anglais est obligatoire : la page est publiée dès son enregistrement.`,
            };
          if (exceedsArticleLimits(document))
            return {
              kind: 'limits',
              message: $localize`:@@admin.legal.form.limits:Le document dépasse 100 000 caractères ou 5 000 blocs.`,
            };
          return this.serverError(`body.${locale}`, locale, document);
        });
      }
    });

  /**
   * Property dirty
   * @readonly
   *
   * @description
   * Whether the form holds unsaved changes.
   *
   * @type {Signal<boolean>}
   */
  public readonly dirty: Signal<boolean> = computed<boolean>((): boolean =>
    this.legalForm().dirty(),
  );
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Resets the form to every new input value; shows a language refused by the API.
   */
  public constructor() {
    effect((): void => {
      const values: LegalDocumentFormValues = this.values();
      untracked((): void => {
        this.legalForm().reset(structuredClone(values));
        this.sentValues.set(null);
      });
    });
    effect((): void => {
      if (this.serverErrors().length > 0) untracked((): void => this.revealErrors());
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method submit
   * @method submit
   *
   * @description
   * Emits the documents when valid; otherwise shows the errors, in the language holding one.
   */
  public submit(): void {
    if (this.pending()) return;
    const state: FieldState<LegalDocumentFormValues, string | number> = this.legalForm();
    if (state.invalid()) {
      this.revealErrors();
      return;
    }
    this.sentValues.set(structuredClone(this.model()));
    this.submitted.emit(structuredClone(this.model()));
  }

  /**
   * Method onSubmit
   * @method onSubmit
   *
   * @description
   * Submits on the save button, without the browser's navigation.
   *
   * @param {Event} event - Submit event.
   */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.submit();
  }

  /**
   * Method discard
   * @method discard
   *
   * @description
   * Restores the loaded documents once confirmed; the save bar then leaves and hands its focus to the
   * form.
   *
   * @returns {Promise<void>} Completion after the dialog.
   */
  protected async discard(): Promise<void> {
    if (this.pending() || !this.dirty()) return;
    const name: string = this.texts().tab;
    const accepted: boolean = await this.confirmations.confirm({
      title: $localize`:@@admin.legal.discard.title:Abandonner les modifications ?`,
      description: $localize`:@@admin.legal.discard.description:Les modifications de « ${name}:document: » seront perdues.`,
      confirmLabel: $localize`:@@admin.legal.form.discard:Abandonner`,
      cancelLabel: $localize`:@@admin.legal.keepEditing:Continuer la modification`,
      tone: 'danger',
    });
    if (!accepted || this.pending()) return;
    this.legalForm().reset(structuredClone(this.values()));
  }

  /**
   * Method error
   * @method error
   *
   * @description
   * Message under a document: once touched, or once the server answered errors.
   *
   * @param {ContentLocale} locale - Language.
   *
   * @returns {string | null} Message, or `null`.
   */
  protected error(locale: ContentLocale): string | null {
    const state: FieldState<ArticleDocumentDraft, string | number> = this.legalForm[locale]();
    return state.touched() || this.serverErrors().length > 0
      ? (state.errors()[0]?.message ?? null)
      : null;
  }

  /**
   * Method localeStates
   * @method localeStates
   *
   * @description
   * State of each language for the switch.
   *
   * @returns {Readonly<Record<ContentLocale, LocaleFieldState>>} States.
   */
  protected localeStates(): Readonly<Record<ContentLocale, LocaleFieldState>> {
    return localeFieldStates((locale: ContentLocale): LocaleFieldReading => ({
      error: this.error(locale) !== null,
      empty: isArticleEmpty(this.legalForm[locale]().value()),
    }));
  }

  /**
   * Method revealErrors
   * @method revealErrors
   *
   * @description
   * Shows the errors, in the other language when the shown one is valid and the other holds one, and
   * focuses the document in error.
   */
  private revealErrors(): void {
    this.legalForm().markAsTouched();
    const current: ContentLocale = this.shown();
    const other: ContentLocale = current === 'fr' ? 'en' : 'fr';
    if (!this.legalForm[current]().invalid() && this.legalForm[other]().invalid()) {
      this.shown.set(other);
    }
    focusFirstError(this.host, this.injector);
  }

  /**
   * Method serverError
   * @method serverError
   *
   * @description
   * Server error of a document, kept while it still holds the document submitted.
   *
   * @param {string} path - Contract path (`body.en`).
   * @param {ContentLocale} locale - Language.
   * @param {ArticleDocumentDraft} value - Current document.
   *
   * @returns {FormError} Error, or `null`.
   */
  private serverError(path: string, locale: ContentLocale, value: ArticleDocumentDraft): FormError {
    const sent: LegalDocumentFormValues | null = this.sentValues();
    if (!sent || JSON.stringify(sent[locale]) !== JSON.stringify(value)) return null;
    const error: { readonly field: string; readonly message: string } | undefined =
      this.serverErrors().find(
        (candidate: { readonly field: string }): boolean => candidate.field === path,
      );
    return error ? { kind: 'server', message: error.message } : null;
  }
  // #endregion
}
