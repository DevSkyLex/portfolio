import type {
  AdminTimelineEntryDto,
  AdminTimelineList as AdminTimelineListDto,
} from '@vfortin/content-contracts';
import {
  toAdminTimelineEntry,
  toAdminTimelineList,
} from '@internal/content-web-data-access/lib/admin/adapters/admin-timeline/admin-timeline.adapter';
import type { AdminTimelineEntry } from '@internal/content-web-data-access/lib/admin/models/admin-timeline-entry/admin-timeline-entry.interface';
import type { AdminTimelineList } from '@internal/content-web-data-access/lib/admin/models/admin-timeline-list/admin-timeline-list.interface';

/**
 * Function dto
 *
 * @description
 * Builds an administration entry DTO.
 *
 * @param {string} id - Identifier.
 * @param {number} position - Position.
 * @param {AdminTimelineEntryDto['end']} end - Last month.
 *
 * @returns {AdminTimelineEntryDto} Entry DTO.
 */
const dto = (
  id: string,
  position: number,
  end: AdminTimelineEntryDto['end'],
): AdminTimelineEntryDto => ({
  id,
  kind: 'experience',
  position,
  version: 2,
  title: { fr: 'Développeur', en: 'Developer' },
  place: { fr: 'Ville-Exemple', en: 'Ville-Exemple' },
  description: { fr: 'CRM.', en: 'CRM.' },
  start: { year: 2023, month: 3 },
  end,
  techs: ['codeigniter', 'php'],
  logo: null,
  media: [],
});

describe('toAdminTimelineList', (): void => {
  it('keeps the list version and orders the entries by position', (): void => {
    const list: AdminTimelineListDto = {
      kind: 'experience',
      version: 4,
      totalItems: 2,
      member: [dto('open-reading-collective', 1, { year: 2023, month: 4 }), dto('oaas', 0, null)],
    };
    const view: AdminTimelineList = toAdminTimelineList(list);
    expect(view).toMatchObject({ kind: 'experience', version: 4 });
    expect(view.entries.map((entry: AdminTimelineEntry): string => entry.id)).toEqual([
      'oaas',
      'open-reading-collective',
    ]);
    expect(view.entries[0]?.end).toBeNull();
    expect(view.entries[1]?.end).toEqual({ year: 2023, month: 4 });
  });
});

describe('toAdminTimelineEntry', (): void => {
  it('leaves out an absent English text and copies the technologies', (): void => {
    const source: AdminTimelineEntryDto = {
      ...dto('open-reading-collective', 1, null),
      title: { fr: 'Seul' },
    };
    const entry: AdminTimelineEntry = toAdminTimelineEntry(source);
    expect(entry.title).toEqual({ fr: 'Seul' });
    expect(entry.place).toEqual({ fr: 'Ville-Exemple', en: 'Ville-Exemple' });
    expect(entry.techs).toEqual(['codeigniter', 'php']);
    expect(entry.techs).not.toBe(source.techs);
  });

  it('keeps the logo with its media', (): void => {
    const media: AdminTimelineEntryDto['media'][number] = {
      id: '0b9f5c1e-6d2a-4c3b-9e8f-1a2b3c4d5e6f',
      kind: 'image',
      src: '/media/0b9f5c1e-6d2a-4c3b-9e8f-1a2b3c4d5e6f.webp',
      width: 256,
      height: 256,
      bytes: 1000,
    };
    const entry: AdminTimelineEntry = toAdminTimelineEntry({
      ...dto('oaas', 0, null),
      logo: media.id,
      media: [media],
    });
    expect(entry.logo).toBe(media.id);
    expect(entry.media).toEqual([media]);
  });

  it('reads an answer older than the logo as an entry without one', (): void => {
    const older: Partial<AdminTimelineEntryDto> = dto('oaas', 0, null);
    delete older.logo;
    delete older.media;
    expect(toAdminTimelineEntry(older as AdminTimelineEntryDto)).toMatchObject({
      logo: null,
      media: [],
    });
  });
});
