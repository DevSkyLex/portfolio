import type { AdminProject, BilingualText } from '@vfortin/content-web-data-access/admin';

/** Category and tags of a publication that has some. */
type Taxonomy = NonNullable<AdminProject['taxonomy']>;

/** Both languages of a text. */
const both = (fr: string, en: string): BilingualText => ({ fr, en });

/**
 * Constant PROJECTS
 *
 * @description
 * Taxonomy of a publication that the site shows among its projects.
 */
const PROJECTS: Taxonomy = {
  category: { key: 'projects', label: both('Projets', 'Projects') },
  tags: [],
};

/**
 * Constant NOTES
 *
 * @description
 * Taxonomy of a publication that the site shows among its articles.
 */
export const NOTES: Taxonomy = {
  category: { key: 'notes', label: both('Notes', 'Notes') },
  tags: [],
};

/**
 * Function publication
 *
 * @description
 * Complete publication as the API answers it, at version 2: a published project unless told otherwise.
 *
 * @param {string} id - Identifier and slug.
 * @param {Partial<AdminProject>} [overrides] - Changed fields.
 *
 * @returns {AdminProject} Publication.
 */
export const publication = (id: string, overrides: Partial<AdminProject> = {}): AdminProject => ({
  id,
  slug: id,
  status: 'published',
  version: 2,
  position: 0,
  title: both(`Titre ${id}`, `Title ${id}`),
  summary: both('Résumé', 'Summary'),
  lead: both('Chapô', 'Lead'),
  period: { start: { year: 2026, month: null }, end: null },
  client: both('Client', 'Client'),
  role: both('Rôle', 'Role'),
  place: both('Lieu', 'Place'),
  siteUrl: null,
  techs: [],
  featured: false,
  article: {
    fr: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Un.' }] }] },
    en: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One.' }] }],
    },
  },
  cover: null,
  media: [],
  seo: { title: {}, description: {}, keywords: { fr: [], en: [] } },
  taxonomy: PROJECTS,
  missing: [],
  ...overrides,
});
