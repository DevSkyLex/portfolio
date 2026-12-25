import type { SiteSettingsDraft } from '@vfortin/content-web-data-access/admin';
import type { ServerFieldError } from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';
import {
  siteFileMedia,
  siteSettingsErrors,
} from '@internal/content-web-feature-admin/lib/utils/site-settings-errors/site-settings-errors.utils';

/**
 * Constant SENT
 *
 * @description
 * Files of a save: a new image, the stored French CV and a new English one.
 */
const SENT: SiteSettingsDraft = {
  sections: [],
  copy: {} as SiteSettingsDraft['copy'],
  heroTechs: [],
  socialImage: 'new-image',
  cv: { fr: 'stored-cv', en: 'new-cv' },
  availability: { fr: '', en: '' },
  availableUntil: '',
};

/**
 * Constant STORED
 *
 * @description
 * Media of the stored settings.
 */
const STORED: ReadonlySet<string> = new Set<string>(['stored-cv']);

/**
 * Function fields
 *
 * @description
 * Fields that a problem without field errors reaches.
 *
 * @param {string} code - Problem code.
 *
 * @returns {readonly string[]} Paths.
 */
const fields = (code: string): readonly string[] =>
  siteSettingsErrors({ code, fieldErrors: [] }, SENT, STORED).map(
    (error: ServerFieldError): string => error.field,
  );

describe('siteSettingsErrors', (): void => {
  it('says nothing without a refusal', (): void => {
    expect(siteSettingsErrors(null, SENT, STORED)).toEqual([]);
  });

  it('renames the fields that the service calls otherwise and keeps the others', (): void => {
    const paths: readonly string[] = [
      'availability.text.fr',
      'availability.until',
      'heroTechs.3',
      'copy.hero.titleFirst.en',
      'sections.0.title.fr',
    ];
    const errors: readonly ServerFieldError[] = siteSettingsErrors(
      {
        code: 'validation',
        fieldErrors: paths.map((field: string): ServerFieldError => ({ field, message: 'Non.' })),
      },
      SENT,
      STORED,
    );
    expect(errors.map((error: ServerFieldError): string => error.field)).toEqual([
      'availability.fr',
      'availableUntil',
      'heroTechs',
      'copy.hero.titleFirst.en',
      'sections.0.title.fr',
    ]);
    expect(errors.every((error: ServerFieldError): boolean => error.message === 'Non.')).toBe(true);
  });

  it('puts a refused file on the files just sent, never on a stored one', (): void => {
    expect(fields('content.media-not-found')).toEqual(['socialImage', 'cv.en']);
    expect(fields('content.cover-not-image')).toEqual(['socialImage']);
    expect(fields('content.cv-not-document')).toEqual(['cv.en']);
    expect(fields('content.something-else')).toEqual([]);
  });

  it('tells an image from a document', (): void => {
    expect(
      siteSettingsErrors({ code: 'content.media-not-found', fieldErrors: [] }, SENT, STORED).map(
        (error: ServerFieldError): string => error.message,
      ),
    ).toEqual([
      'Cette image n’est plus utilisable. Envoyez-la de nouveau.',
      'Ce fichier n’est plus utilisable. Envoyez-le de nouveau.',
    ]);
  });
});

describe('siteFileMedia', (): void => {
  it('reads the media of each file', (): void => {
    expect(siteFileMedia(SENT, 'socialImage')).toBe('new-image');
    expect(siteFileMedia(SENT, 'cv.fr')).toBe('stored-cv');
    expect(siteFileMedia(SENT, 'cv.en')).toBe('new-cv');
  });
});
