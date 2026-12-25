import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  input,
  type InputSignal,
  type InputSignalWithTransform,
} from '@angular/core';
import { FormField, type FieldState, type FieldTree } from '@angular/forms/signals';
import type { BilingualText } from '@vfortin/content-web-data-access/admin';
import {
  FieldComponent,
  InputDirective,
  localizedFieldName,
  type ContentLocale,
} from '@vfortin/ui';

/**
 * Constant COUNTER_SHARE
 *
 * @description
 * Share of the limit from which a one-line text shows how many characters it holds.
 *
 * @type {number}
 */
const COUNTER_SHARE: number = 0.8;

/**
 * Component BilingualFieldComponent
 * @class BilingualFieldComponent
 *
 * @description
 * A text in French and in English, both in sight: one label, then the two fields side by side, or one under
 * the other when the form is narrow. For the short texts of the site, where comparing the languages matters
 * more than room; a long text keeps one field and its `ui-locale-switch`.
 *
 * `placeholders` shows the text the site uses while the field is empty. A one-line field counts its
 * characters near its limit (from the start with `counted`), a `multiline` one always does.
 *
 * ```html
 * <content-bilingual-field
 *   label="Titre"
 *   controlId="edit-site-projects-title"
 *   [texts]="siteForm.sections[0].title"
 *   [limit]="48"
 *   [placeholders]="{ fr: 'Projets', en: 'Projects' }"
 * />
 * ```
 */
@Component({
  selector: 'content-bilingual-field',
  imports: [FieldComponent, FormField, InputDirective],
  templateUrl: './bilingual-field.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: '@container/bilingual flex min-w-0 flex-col gap-2',
    role: 'group',
    'data-slot': 'bilingual-field',
    '[attr.aria-labelledby]': "controlId() + '-label'",
    '[attr.aria-describedby]': "hint() ? controlId() + '-hint' : null",
  },
})
export class BilingualFieldComponent {
  // #region Properties
  /**
   * Property label
   * @readonly
   *
   * @description
   * Name of the text; each field adds its language to it for a screen reader.
   *
   * @type {InputSignal<string>}
   */
  public readonly label: InputSignal<string> = input.required<string>();

  /**
   * Property controlId
   * @readonly
   *
   * @description
   * Stem of the ids: the fields are `<controlId>-fr` and `<controlId>-en`.
   *
   * @type {InputSignal<string>}
   */
  public readonly controlId: InputSignal<string> = input.required<string>();

  /**
   * Property texts
   * @readonly
   *
   * @description
   * Both languages of the text in the form.
   *
   * @type {InputSignal<FieldTree<BilingualText, string | number, 'writable'>>}
   */
  public readonly texts: InputSignal<FieldTree<BilingualText, string | number, 'writable'>> =
    input.required<FieldTree<BilingualText, string | number, 'writable'>>();

  /**
   * Property limit
   * @readonly
   *
   * @description
   * Most characters allowed in each language.
   *
   * @type {InputSignal<number>}
   */
  public readonly limit: InputSignal<number> = input.required<number>();

  /**
   * Property placeholders
   * @readonly
   *
   * @description
   * Text shown in each empty field: the one the site uses in the meantime.
   *
   * @type {InputSignal<Readonly<BilingualText> | null>}
   */
  public readonly placeholders: InputSignal<Readonly<BilingualText> | null> =
    input<Readonly<BilingualText> | null>(null);

  /**
   * Property hint
   * @readonly
   *
   * @description
   * Sentence under the label.
   *
   * @type {InputSignal<string | null>}
   */
  public readonly hint: InputSignal<string | null> = input<string | null>(null);

  /**
   * Property required
   * @readonly
   *
   * @description
   * Whether the text must be written; the schema of the form checks it (`bilingualText`).
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly required: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property multiline
   * @readonly
   *
   * @description
   * Whether the text runs over several lines.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly multiline: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property counted
   * @readonly
   *
   * @description
   * Shows the counter of a one-line text from its first character.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly counted: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property locales
   * @readonly
   *
   * @description
   * Languages, the source first.
   *
   * @type {readonly ContentLocale[]}
   */
  protected readonly locales: readonly ContentLocale[] = ['fr', 'en'];

  /**
   * Property fieldName
   * @readonly
   *
   * @description
   * Accessible name of the field of one language.
   *
   * @type {typeof localizedFieldName}
   */
  protected readonly fieldName: typeof localizedFieldName = localizedFieldName;
  // #endregion

  // #region Methods
  /**
   * Method error
   * @method error
   *
   * @description
   * Message under a field once the reader has left it, or once the form shows every error.
   *
   * @param {FieldState<string, string | number>} state - State of the field.
   *
   * @returns {string | null} The message.
   */
  protected error(state: FieldState<string, string | number>): string | null {
    return state.touched() ? (state.errors()[0]?.message ?? null) : null;
  }

  /**
   * Method count
   * @method count
   *
   * @description
   * Characters that count towards the limit, or null while a one-line text is far from it.
   *
   * @param {string} value - Text of the field.
   *
   * @returns {number | null} The number to show.
   */
  protected count(value: string): number | null {
    const length: number = value.trim().length;
    return this.multiline() || this.counted() || length >= this.limit() * COUNTER_SHARE
      ? length
      : null;
  }

  /**
   * Method describedBy
   * @method describedBy
   *
   * @description
   * Ids of the error and of the counter of a field.
   *
   * @param {string} id - Id of the field.
   * @param {string | null} error - Its message.
   * @param {number | null} count - Its counter.
   *
   * @returns {string | null} The ids, or null.
   */
  protected describedBy(id: string, error: string | null, count: number | null): string | null {
    const ids: readonly string[] = [
      ...(error ? [`${id}-error`] : []),
      ...(count === null ? [] : [`${id}-count`]),
    ];
    return ids.length > 0 ? ids.join(' ') : null;
  }
  // #endregion
}
