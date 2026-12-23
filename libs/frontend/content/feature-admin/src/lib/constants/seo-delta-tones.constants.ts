import type { SeoDelta } from '@internal/content-web-feature-admin/lib/models/seo-delta/seo-delta.interface';

/**
 * Constant SEO_DELTA_TONE_CLASSES
 *
 * @description
 * Ink of a change by its meaning for the site (D37: success and danger inks for text).
 *
 * @type {Readonly<Record<SeoDelta['tone'], string>>}
 */
export const SEO_DELTA_TONE_CLASSES: Readonly<Record<SeoDelta['tone'], string>> = {
  good: 'text-success-ink',
  bad: 'text-danger-ink',
  flat: 'text-fg-muted',
};
