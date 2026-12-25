import { Directive, computed, input, type InputSignal, type Signal } from '@angular/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import {
  type SettingsSectionLayout,
  type SettingsSize,
  settingsSectionVariants,
  settingsVariants,
} from '@internal/ui/lib/settings/constants/settings.variants';

/**
 * Directive SettingsDirective
 * @class SettingsDirective
 *
 * @description
 * Stack of the sections of a settings page, or of a side panel with `size="sm"`: each one apart from the
 * next by a hairline, on the ground of the page (D36). Not a form: put it in one, or around read-only
 * facts.
 */
@Directive({
  selector: '[uiSettings]',
  host: { '[class]': 'classes()', '[attr.data-size]': 'size()', 'data-slot': 'settings' },
})
export class SettingsDirective {
  // #region Properties
  /**
   * Property size
   * @readonly
   *
   * @description
   * Density of the stack and of the titles in it.
   *
   * @type {InputSignal<SettingsSize>}
   */
  public readonly size: InputSignal<SettingsSize> = input<SettingsSize>('md');

  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with those of the part.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Stack classes of the density, with the caller's.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(settingsVariants({ size: this.size() }), this.class()),
  );
  // #endregion
}

/**
 * Directive SettingsSectionDirective
 * @class SettingsSectionDirective
 *
 * @description
 * One section: a `uiSettingsHeader` and a `uiSettingsFields`. Name it with the id of its title.
 */
@Directive({
  selector: '[uiSettingsSection]',
  host: { '[class]': 'classes()', 'data-slot': 'settings-section' },
})
export class SettingsSectionDirective {
  // #region Properties
  /**
   * Property layout
   * @readonly
   *
   * @description
   * Whether the header stands beside the fields or above them.
   *
   * @type {InputSignal<SettingsSectionLayout>}
   */
  public readonly layout: InputSignal<SettingsSectionLayout> =
    input<SettingsSectionLayout>('columns');

  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with those of the part.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Grid classes of the layout, with the caller's.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(settingsSectionVariants({ layout: this.layout() }), this.class()),
  );
  // #endregion
}

/**
 * Directive SettingsHeaderDirective
 * @class SettingsHeaderDirective
 *
 * @description
 * Title, description and secondary action of a section.
 */
@Directive({
  selector: '[uiSettingsHeader]',
  host: { '[class]': 'classes()', 'data-slot': 'settings-header' },
})
export class SettingsHeaderDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with those of the part.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Column classes, with the caller's.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn('flex min-w-0 flex-col items-start gap-1', this.class()),
  );
  // #endregion
}

/**
 * Directive SettingsTitleDirective
 * @class SettingsTitleDirective
 *
 * @description
 * Title of a section, on its heading element.
 */
@Directive({
  selector: '[uiSettingsTitle]',
  host: { '[class]': 'classes()', 'data-slot': 'settings-title' },
})
export class SettingsTitleDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with those of the part.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Type of the title in the density of the stack, with the caller's classes.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'text-[0.9375rem]/6 font-semibold text-balance text-fg group-data-[size=sm]/settings:text-sm/6',
      this.class(),
    ),
  );
  // #endregion
}

/**
 * Directive SettingsDescriptionDirective
 * @class SettingsDescriptionDirective
 *
 * @description
 * What the section changes, in a sentence or two.
 */
@Directive({
  selector: '[uiSettingsDescription]',
  host: { '[class]': 'classes()', 'data-slot': 'settings-description' },
})
export class SettingsDescriptionDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with those of the part.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Quiet type of the description, with the caller's classes.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'max-w-[68ch] text-sm/6 text-pretty text-fg-muted group-data-[size=sm]/settings:text-[0.8125rem]/5 [&_a]:text-fg [&_a]:underline [&_a]:underline-offset-4',
      this.class(),
    ),
  );
  // #endregion
}

/**
 * Directive SettingsFieldsDirective
 * @class SettingsFieldsDirective
 *
 * @description
 * Fields, list or facts of a section, that stop at 84rem so that a field stays readable on a wide window.
 */
@Directive({
  selector: '[uiSettingsFields]',
  host: { '[class]': 'classes()', 'data-slot': 'settings-fields' },
})
export class SettingsFieldsDirective {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Caller classes merged with those of the part.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property classes
   * @readonly
   *
   * @description
   * Column classes, with the caller's.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn('flex w-full max-w-[84rem] min-w-0 flex-col gap-5', this.class()),
  );
  // #endregion
}
