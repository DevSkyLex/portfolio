import type { AccessibilitySettings } from '@internal/web-shell/lib/accessibility/models/accessibility-settings/accessibility-settings.interface';

/**
 * Constant ACCESSIBILITY_STORAGE_KEY
 *
 * @description
 * Storage key of the settings, shared with the blocking script that applies them before the first paint
 * (`apps/web/public/theme.js`). Its name says nothing about the reader.
 */
export const ACCESSIBILITY_STORAGE_KEY = 'display' as const;

/**
 * Constant ACCESSIBILITY_VALUES
 *
 * @description
 * Values that each setting may take. The root carries them as `data-<setting>`, which the stylesheets read; the blocking
 * script knows the same ones.
 */
export const ACCESSIBILITY_VALUES: Readonly<
  Record<keyof AccessibilitySettings, readonly string[]>
> = {
  motion: ['less'],
  text: ['125', '150'],
  spacing: ['wide'],
  font: ['legible'],
  contrast: ['more'],
  links: ['underlined'],
  focus: ['strong'],
};
