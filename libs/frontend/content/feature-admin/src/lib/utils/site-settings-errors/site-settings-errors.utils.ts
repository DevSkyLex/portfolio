import type { SiteSettingsDraft } from '@vfortin/content-web-data-access/admin';
import type { SiteFile } from '@internal/content-web-feature-admin/lib/models/site-file/site-file.type';
import type { ServerFieldError } from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';

/**
 * Interface SiteSettingsRefusal
 * @interface SiteSettingsRefusal
 *
 * @description
 * What a refused save of the settings says.
 */
export interface SiteSettingsRefusal {
  // #region Properties
  /**
   * Property code
   * @readonly
   *
   * @description
   * Problem code of the service.
   *
   * @type {string | null}
   */
  readonly code: string | null;

  /**
   * Property fieldErrors
   * @readonly
   *
   * @description
   * Refused fields, by their path in the request.
   *
   * @type {readonly ServerFieldError[]}
   */
  readonly fieldErrors: readonly ServerFieldError[];
  // #endregion
}

/**
 * Function siteFileMedia
 *
 * @description
 * Media of a file in the form.
 *
 * @param {SiteSettingsDraft} draft - Form values.
 * @param {SiteFile} file - Field of the file.
 *
 * @returns {string} Its id, empty without file.
 */
export function siteFileMedia(draft: SiteSettingsDraft, file: SiteFile): string {
  if (file === 'socialImage') return draft.socialImage;
  return file === 'cv.fr' ? draft.cv.fr : draft.cv.en;
}

/**
 * Function siteSettingsErrors
 *
 * @description
 * Errors of a refused save by field of the form. The service names two fields otherwise
 * (`availability.text.fr`, `availability.until`) and a technology by its position. It names no field when
 * it refuses a file, purged since its upload for example: the error goes to the files that the stored
 * settings do not hold yet, the only ones it can be about.
 *
 * @param {SiteSettingsRefusal | null} refusal - Error of the last save.
 * @param {SiteSettingsDraft | null} sent - Values of that save.
 * @param {ReadonlySet<string>} stored - Media held by the stored settings.
 *
 * @returns {readonly ServerFieldError[]} Errors, by path in the form.
 */
export function siteSettingsErrors(
  refusal: SiteSettingsRefusal | null,
  sent: SiteSettingsDraft | null,
  stored: ReadonlySet<string>,
): readonly ServerFieldError[] {
  if (!refusal) return [];
  const files: readonly SiteFile[] = refusedFiles(refusal.code);
  if (files.length > 0 && sent)
    return files
      .filter((file: SiteFile): boolean => {
        const media: string = siteFileMedia(sent, file);
        return media !== '' && !stored.has(media);
      })
      .map((field: SiteFile): ServerFieldError => ({
        field,
        message:
          field === 'socialImage'
            ? $localize`:@@admin.site.error.image:Cette image n’est plus utilisable. Envoyez-la de nouveau.`
            : $localize`:@@admin.site.error.document:Ce fichier n’est plus utilisable. Envoyez-le de nouveau.`,
      }));
  return refusal.fieldErrors.map((error: ServerFieldError): ServerFieldError => ({
    field: error.field
      .replace(/^availability\.text\./, 'availability.')
      .replace(/^availability\.until$/, 'availableUntil')
      .replace(/^heroTechs\.\d+$/, 'heroTechs'),
    message: error.message,
  }));
}

/**
 * Function refusedFiles
 *
 * @description
 * Files that a problem code can be about.
 *
 * @param {string | null} code - Problem code (`SITE_SETTINGS_ERROR_CODES`).
 *
 * @returns {readonly SiteFile[]} Fields, none for another problem.
 */
function refusedFiles(code: string | null): readonly SiteFile[] {
  if (code === 'content.media-not-found') return ['socialImage', 'cv.fr', 'cv.en'];
  if (code === 'content.cover-not-image') return ['socialImage'];
  return code === 'content.cv-not-document' ? ['cv.fr', 'cv.en'] : [];
}
