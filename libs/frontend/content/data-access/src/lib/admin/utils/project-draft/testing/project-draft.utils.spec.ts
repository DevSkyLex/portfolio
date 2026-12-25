import type { ProjectRevisionRequest } from '@vfortin/content-contracts';
import { ProjectRevisionRequestSchema } from '@vfortin/content-contracts';
import type { AdminProject } from '@internal/content-web-data-access/lib/admin/models/admin-project/admin-project.type';
import type { ArticleDocumentDraft } from '@internal/content-web-data-access/lib/admin/models/article-document/article-document-draft.interface';
import type { ProjectDraft } from '@internal/content-web-data-access/lib/admin/models/project-draft/project-draft.interface';
import {
  technologyTagKey,
  toProjectDraft,
  toRevisionRequest,
} from '@internal/content-web-data-access/lib/admin/utils/project-draft/project-draft.utils';

/**
 * Function t
 *
 * @description
 * Creates a localized project fixture field and omits English when no translation is supplied.
 *
 * @param {string} fr - French source text.
 * @param {string} [en] - Optional English translation.
 *
 * @returns {{ fr: string; en?: string }} Localized fixture value.
 */
const t = (fr: string, en?: string): { fr: string; en?: string } =>
  en === undefined ? { fr } : { fr, en };

/**
 * Constant MEDIA
 *
 * @description
 * Media referenced by the figure and the cover of the fixture.
 */
const MEDIA: string = '3f2b8c1e-7a4d-4e2f-9b1a-0c5d6e7f8a90';

/**
 * Constant PHONE
 *
 * @description
 * Media of the phone capture.
 */
const PHONE: string = '8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f';

/**
 * Constant FRENCH
 *
 * @description
 * French document with a heading, a paragraph and a figure.
 *
 * @type {ArticleDocumentDraft}
 */
const FRENCH: ArticleDocumentDraft = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Contexte' }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'Un.' }] },
    { type: 'figure', attrs: { media: MEDIA, alt: 'Écran', caption: '' } },
  ],
};

/**
 * Constant project
 *
 * @description
 * Published project fixture without English article, with a cover and its media.
 *
 * @type {AdminProject}
 */
const project: AdminProject = {
  id: 'p1',
  slug: 'library-trails',
  status: 'published',
  version: 3,
  position: 0,
  title: t('Library Trails', 'Library Trails'),
  summary: t('Résumé', 'Summary'),
  lead: t('Chapô'),
  period: { start: { year: 2026, month: null }, end: null },
  client: t('Perso', 'Personal'),
  role: t('Dév', 'Dev'),
  place: t('Ville-Exemple', 'Ville-Exemple'),
  siteUrl: null,
  techs: ['flutter', 'dart'],
  featured: true,
  article: { fr: FRENCH, en: null },
  cover: { media: MEDIA, alt: t('Couverture') },
  media: [
    {
      id: MEDIA,
      kind: 'image',
      src: `/media/${MEDIA}.webp`,
      width: 1600,
      height: 900,
      bytes: 1000,
    },
  ],
  seo: {
    title: { fr: 'Library Trails, app de covoiturage' },
    description: {},
    keywords: { fr: ['covoiturage', 'Flutter'], en: [] },
  },
  missing: ['lead.en', 'article.en', 'cover.alt.en'],
};

describe('toProjectDraft', (): void => {
  it('round-trips article taxonomy while preserving existing keys and normalizing new tags', (): void => {
    const draft: ProjectDraft = toProjectDraft({
      ...project,
      kind: 'article',
      taxonomy: {
        category: { key: 'architecture', label: { fr: 'Architecture', en: 'Architecture' } },
        tags: [],
      },
    });
    expect(draft.taxonomy).toBeDefined();
    draft.taxonomy.tags.push({
      key: '',
      label: { fr: 'État applicatif', en: 'Application state' },
    });
    expect(toRevisionRequest(draft).taxonomy).toEqual({
      category: { key: 'architecture', label: { fr: 'Architecture', en: 'Architecture' } },
      tags: [
        { key: 'flutter', label: { fr: 'flutter', en: 'flutter' } },
        { key: 'dart', label: { fr: 'dart', en: 'dart' } },
        { key: 'etat-applicatif', label: { fr: 'État applicatif', en: 'Application state' } },
      ],
    });
    expect(toRevisionRequest(toProjectDraft(project)).taxonomy).toEqual({
      category: { key: 'projects', label: { fr: 'Projets', en: 'Projects' } },
      tags: [
        { key: 'flutter', label: { fr: 'flutter', en: 'flutter' } },
        { key: 'dart', label: { fr: 'dart', en: 'dart' } },
      ],
    });
  });

  it('keeps one bounded tag for an overlong legacy technology the API already projected', (): void => {
    const tech: string = 'long-technology-key-'.repeat(7) + 'name';
    // The key the domain's technologyTagKey gives the same technology (64-bit FNV-1a suffix).
    const bounded: string =
      'long-technology-key-long-technology-key-long-technology-key-lon-4fbe57d615fb77ca';
    expect(technologyTagKey(tech)).toBe(bounded);
    expect(technologyTagKey('angular')).toBe('angular');
    const label: string = tech.slice(0, 80);
    const draft: ProjectDraft = toProjectDraft({
      ...project,
      techs: [tech],
      taxonomy: {
        category: { key: 'projects', label: { fr: 'Projets', en: 'Projects' } },
        tags: [{ key: bounded, label: { fr: label, en: label } }],
      },
    });
    expect(draft.taxonomy.tags).toEqual([{ key: bounded, label: { fr: label, en: label } }]);
    // Without the projected tag (legacy API), the technology still becomes one valid tag.
    expect(toProjectDraft({ ...project, techs: [tech] }).taxonomy.tags).toEqual([
      { key: bounded, label: { fr: label, en: label } },
    ]);
  });

  it('resolves the figure URLs for display and opens an unwritten English article empty', (): void => {
    const draft: ProjectDraft = toProjectDraft(project);
    expect(draft.article.fr.content[2]).toEqual({
      type: 'figure',
      attrs: { media: MEDIA, alt: 'Écran', caption: '', src: `/media/${MEDIA}.webp` },
    });
    expect(draft.article.en).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
    expect(draft.cover).toEqual({
      media: MEDIA,
      alt: { fr: 'Couverture', en: '' },
      phone: { media: '', alt: { fr: '', en: '' } },
    });
    expect(project.article.fr.content[2]).toEqual(FRENCH.content[2]);
  });

  it('opens the absent search texts as empty fields', (): void => {
    expect(toProjectDraft(project).seo).toEqual({
      title: { fr: 'Library Trails, app de covoiturage', en: '' },
      description: { fr: '', en: '' },
      keywords: { fr: ['covoiturage', 'Flutter'], en: [] },
    });
  });

  it('leaves an unknown media without URL and a project without cover with a blank one', (): void => {
    const draft: ProjectDraft = toProjectDraft({
      ...project,
      article: { fr: FRENCH, en: FRENCH },
      cover: null,
      media: [],
    });
    expect(draft.article.en.content[2]).toMatchObject({ attrs: { src: null } });
    expect(draft.cover).toEqual({
      media: '',
      alt: { fr: '', en: '' },
      phone: { media: '', alt: { fr: '', en: '' } },
    });
  });
});

describe('toRevisionRequest', (): void => {
  it('round-trips without the display URL, omitting the empty English article', (): void => {
    const request: ProjectRevisionRequest = toRevisionRequest(toProjectDraft(project));
    expect(ProjectRevisionRequestSchema.safeParse(request).success).toBe(true);
    expect(request.article).toEqual({ fr: FRENCH });
    expect(request.cover).toEqual({ media: MEDIA, alt: { fr: 'Couverture' } });
    expect(request.lead).toEqual({ fr: 'Chapô' });
    expect(request.techs).toEqual([]);
    expect(request.seo).toEqual({
      title: { fr: 'Library Trails, app de covoiturage' },
      description: {},
      keywords: { fr: ['covoiturage', 'Flutter'] },
    });
    expect(request.period).toEqual({ start: { year: 2026, month: null }, end: null });
    expect(request).not.toHaveProperty('periodLabel');
  });

  it('round-trips the phone capture, dropped once removed or without cover', (): void => {
    const phone: ProjectDraft['cover']['phone'] = { media: PHONE, alt: { fr: 'Mobile', en: '' } };
    const draft: ProjectDraft = toProjectDraft({
      ...project,
      cover: { media: MEDIA, alt: t('Couverture'), phone: { media: PHONE, alt: t('Mobile') } },
    });
    expect(draft.cover.phone).toEqual(phone);
    draft.cover.phone.alt.en = ' Phone ';
    const request: ProjectRevisionRequest = toRevisionRequest(draft);
    expect(request.cover).toEqual({
      media: MEDIA,
      alt: { fr: 'Couverture' },
      phone: { media: PHONE, alt: { fr: 'Mobile', en: 'Phone' } },
    });
    expect(ProjectRevisionRequestSchema.safeParse(request).success).toBe(true);
    draft.cover.phone = { media: '', alt: { fr: '', en: '' } };
    expect(toRevisionRequest(draft).cover).not.toHaveProperty('phone');
    draft.cover = { media: '', alt: { fr: '', en: '' }, phone };
    expect(toRevisionRequest(draft).cover).toBeNull();
  });

  it('copies the period both ways and refuses a draft without one', (): void => {
    const draft: ProjectDraft = toProjectDraft(project);
    expect(draft.period).toEqual(project.period);
    expect(draft.period?.start).not.toBe(project.period.start);
    draft.period = { start: { year: 2023, month: 3 }, end: { year: 2023, month: 4 } };
    expect(toRevisionRequest(draft).period).toEqual({
      start: { year: 2023, month: 3 },
      end: { year: 2023, month: 4 },
    });
    draft.period = null;
    expect((): ProjectRevisionRequest => toRevisionRequest(draft)).toThrow(
      'A project period is required.',
    );
  });

  it('trims the search values and omits the blank languages, which fall back', (): void => {
    const draft: ProjectDraft = toProjectDraft(project);
    draft.seo = {
      title: { fr: '   ', en: '  Library Trails, carpooling app  ' },
      description: { fr: ' Covoiturage local. ', en: '' },
      keywords: { fr: [], en: [' carpooling ', '  '] },
    };
    const request: ProjectRevisionRequest = toRevisionRequest(draft);
    expect(request.seo).toEqual({
      title: { en: 'Library Trails, carpooling app' },
      description: { fr: 'Covoiturage local.' },
      keywords: { fr: [], en: ['carpooling'] },
    });
    expect(Object.hasOwn(request.seo.title, 'fr')).toBe(false);
    expect(Object.hasOwn(request.seo.description, 'en')).toBe(false);
    expect(ProjectRevisionRequestSchema.safeParse(request).success).toBe(true);
  });

  it('sends a written English article and no cover once removed', (): void => {
    const draft: ProjectDraft = toProjectDraft(project);
    draft.article.en = {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One.' }] }],
    };
    draft.cover = { ...draft.cover, media: '', alt: { fr: 'Couverture', en: 'Cover' } };
    const request: ProjectRevisionRequest = toRevisionRequest(draft);
    expect(request.article.en).toEqual(draft.article.en);
    expect(request.cover).toBeNull();
  });

  it('treats an English document holding only blank text as unwritten', (): void => {
    const draft: ProjectDraft = toProjectDraft(project);
    draft.article.en = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: '   ' }] },
        { type: 'horizontalRule' },
      ],
    };
    expect(toRevisionRequest(draft).article).not.toHaveProperty('en');
  });
});
