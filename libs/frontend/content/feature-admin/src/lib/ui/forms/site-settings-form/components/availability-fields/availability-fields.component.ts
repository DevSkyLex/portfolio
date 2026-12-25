import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  Injector,
  afterNextRender,
  booleanAttribute,
  computed,
  inject,
  input,
  type InputSignal,
  type InputSignalWithTransform,
  type Signal,
} from '@angular/core';
import type { FieldState, FieldTree } from '@angular/forms/signals';
import { NgIcon } from '@ng-icons/core';
import { lucideTriangleAlert } from '@ng-icons/lucide';
import { SITE_SETTINGS_LIMITS, type BilingualText } from '@vfortin/content-web-data-access/admin';
import {
  ButtonDirective,
  DatePickerComponent,
  FieldComponent,
  ItemDirective,
  type ContentLocale,
} from '@vfortin/ui';
import { BilingualFieldComponent } from '@internal/content-web-feature-admin/lib/ui/components/bilingual-field/bilingual-field.component';
import {
  dateToDay,
  dayToDate,
  siteToday,
} from '@internal/content-web-feature-admin/lib/utils/calendar-day/calendar-day.utils';

/**
 * Component AvailabilityFieldsComponent
 * @class AvailabilityFieldsComponent
 *
 * @description
 * Availability of the owner: a short text in both languages, its last day, and the line as the site draws it
 * under the buttons of the first screen and in the contact. The line leaves the preview when the site no
 * longer shows it, and a sentence says why.
 */
@Component({
  selector: 'content-availability-fields',
  imports: [
    BilingualFieldComponent,
    ButtonDirective,
    DatePickerComponent,
    FieldComponent,
    ItemDirective,
    NgIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: '@container/availability flex min-w-0 flex-col gap-6',
    'data-slot': 'availability-fields',
  },
  templateUrl: './availability-fields.component.html',
})
export class AvailabilityFieldsComponent {
  // #region Properties
  /**
   * Property texts
   * @readonly
   *
   * @description
   * Text in the form.
   *
   * @type {InputSignal<FieldTree<BilingualText, string | number, 'writable'>>}
   */
  public readonly texts: InputSignal<FieldTree<BilingualText, string | number, 'writable'>> =
    input.required<FieldTree<BilingualText, string | number, 'writable'>>();

  /**
   * Property until
   * @readonly
   *
   * @description
   * Last day in the form, `YYYY-MM-DD` or empty.
   *
   * @type {InputSignal<FieldTree<string, string | number, 'writable'>>}
   */
  public readonly until: InputSignal<FieldTree<string, string | number, 'writable'>> =
    input.required<FieldTree<string, string | number, 'writable'>>();

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a save is running.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly pending: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property limit
   * @readonly
   *
   * @description
   * Longest text.
   *
   * @type {number}
   */
  protected readonly limit: number = SITE_SETTINGS_LIMITS.availability;

  /**
   * Property today
   * @readonly
   *
   * @description
   * Today in Paris, the first day the calendar offers.
   *
   * @type {Date | undefined}
   */
  protected readonly today: Date | undefined = dayToDate(siteToday()) ?? undefined;

  /**
   * Property date
   * @readonly
   *
   * @description
   * Last day, as the calendar holds it.
   *
   * @type {Signal<Date | null>}
   */
  protected readonly date: Signal<Date | null> = computed<Date | null>((): Date | null =>
    dayToDate(this.until()().value()),
  );

  /**
   * Property untilError
   * @readonly
   *
   * @description
   * Visible error of the last day.
   *
   * @type {Signal<string | null>}
   */
  protected readonly untilError: Signal<string | null> = computed<string | null>(
    (): string | null => {
      const state: FieldState<string, string | number> = this.until()();
      return state.touched() ? (state.errors()[0]?.message ?? null) : null;
    },
  );

  /**
   * Property written
   * @readonly
   *
   * @description
   * Languages in which the text is written.
   *
   * @type {Signal<readonly { readonly locale: ContentLocale; readonly text: string }[]>}
   */
  private readonly written: Signal<
    readonly { readonly locale: ContentLocale; readonly text: string }[]
  > = computed<readonly { readonly locale: ContentLocale; readonly text: string }[]>(() =>
    (['fr', 'en'] as const)
      .map((locale: ContentLocale): { readonly locale: ContentLocale; readonly text: string } => ({
        locale,
        text: this.texts()[locale]().value().trim(),
      }))
      .filter(({ text }: { readonly text: string }): boolean => text !== ''),
  );

  /**
   * Property expired
   * @readonly
   *
   * @description
   * Whether the last day is past on the site.
   *
   * @type {Signal<boolean>}
   */
  private readonly expired: Signal<boolean> = computed<boolean>((): boolean => {
    const day: string = this.until()().value();
    return day !== '' && day < siteToday();
  });

  /**
   * Property lines
   * @readonly
   *
   * @description
   * Lines that the site shows.
   *
   * @type {Signal<readonly { readonly locale: ContentLocale; readonly text: string }[]>}
   */
  protected readonly lines: Signal<
    readonly { readonly locale: ContentLocale; readonly text: string }[]
  > = computed<readonly { readonly locale: ContentLocale; readonly text: string }[]>(() =>
    this.expired() ? [] : this.written(),
  );

  /**
   * Property notice
   * @readonly
   *
   * @description
   * Why the last day shows nothing: it is past, or it has no text to end.
   *
   * @type {Signal<string | null>}
   */
  protected readonly notice: Signal<string | null> = computed<string | null>((): string | null => {
    if (this.until()().value() === '') return null;
    if (this.written().length === 0)
      return $localize`:@@admin.site.availability.dateAlone:Ajoutez un texte\u00a0: une date seule n’est pas enregistrée.`;
    return this.expired()
      ? $localize`:@@admin.site.availability.expired:Cette date est passée\u00a0: le site n’affiche plus la ligne.`
      : null;
  });

  /**
   * Property describedBy
   * @readonly
   *
   * @description
   * Descriptions of the button of the calendar; its error takes the place of its hint.
   *
   * @type {Signal<string>}
   */
  protected readonly describedBy: Signal<string> = computed<string>((): string =>
    this.untilError() ? 'edit-site-until-error' : 'edit-site-until-hint edit-site-until-state',
  );

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Icon of the notice.
   */
  protected readonly icons: { readonly alert: typeof lucideTriangleAlert } = {
    alert: lucideTriangleAlert,
  } as const;

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document of the button of the calendar.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property injector
   * @readonly
   *
   * @description
   * Injector of the focus return.
   *
   * @type {Injector}
   */
  private readonly injector: Injector = inject<Injector>(Injector);
  // #endregion

  // #region Methods
  /**
   * Method setDate
   * @method setDate
   *
   * @description
   * Stores the chosen day.
   *
   * @param {Date | null} date - Day.
   *
   * @returns {void}
   */
  protected setDate(date: Date | null): void {
    const state: FieldState<string, string | number> = this.until()();
    const day: string = dateToDay(date);
    if (day === state.value()) return;
    state.value.set(day);
    state.markAsDirty();
  }

  /**
   * Method clearDate
   * @method clearDate
   *
   * @description
   * Removes the last day; its button leaves, so the calendar takes the focus.
   *
   * @returns {void}
   */
  protected clearDate(): void {
    this.setDate(null);
    afterNextRender(
      { write: (): void => this.document.getElementById('edit-site-until')?.focus() },
      { injector: this.injector },
    );
  }
  // #endregion
}
