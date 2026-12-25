import {
  SettingsDescriptionDirective,
  SettingsDirective,
  SettingsFieldsDirective,
  SettingsHeaderDirective,
  SettingsSectionDirective,
  SettingsTitleDirective,
} from '@internal/ui/lib/settings/settings.directive';

/**
 * Constant SETTINGS_IMPORTS
 *
 * @description
 * Parts of a settings page, for the `imports` of a component.
 *
 * @type {readonly [typeof SettingsDirective, typeof SettingsSectionDirective, typeof SettingsHeaderDirective, typeof SettingsTitleDirective, typeof SettingsDescriptionDirective, typeof SettingsFieldsDirective]}
 */
export const SETTINGS_IMPORTS = [
  SettingsDirective,
  SettingsSectionDirective,
  SettingsHeaderDirective,
  SettingsTitleDirective,
  SettingsDescriptionDirective,
  SettingsFieldsDirective,
] as const;
