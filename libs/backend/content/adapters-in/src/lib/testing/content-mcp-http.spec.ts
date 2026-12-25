import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { type INestApplication, Logger } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import { MCP_TOKEN_VERIFIER, McpAuthModule, type McpPrincipal } from '@vfortin/backend-auth';
import { PROBLEM_MAPPER, ProblemDetailsFilter } from '@vfortin/backend-http';
import {
  ArticlePublishedError,
  CreateFaqEntry,
  CreateTimelineEntry,
  DeleteArticle,
  DeleteFaqEntry,
  DeleteTimelineEntry,
  DuplicateArticle,
  GetAdminFaqEntry,
  GetAdminMaintenance,
  GetAdminSiteSettings,
  GetAdminSkills,
  ListAdminFaq,
  ReorderFaq,
  ReviseFaqEntry,
  GetAdminLegalDocument,
  GetAdminProfile,
  GetAdminArticle,
  GetAdminTimelineEntry,
  ImportRemoteMedia,
  ListAdminArticles,
  ManagePublication,
  ListAdminTimeline,
  type MediaRecord,
  MediaUnreachableError,
  NotFoundError,
  PublishArticle,
  ReorderArticles,
  ReorderTimeline,
  ReviseLegalDocument,
  ReviseMaintenance,
  ReviseSiteSettings,
  ReviseSkills,
  ReviseProfile,
  ReviseArticle,
  CreateArticle,
  ReviseTimelineEntry,
  UnpublishArticle,
  UploadMedia,
  VersionMismatchError,
} from '@vfortin/content-application';
import {
  type AdminProjectDto,
  type ProfileRevisionRequest,
  SITE_SECTION_KEYS,
  type SiteSettingsRequest,
  type SkillsRequest,
  ProjectRevisionRequestSchema,
  type FaqEntryRequest,
  type TimelineEntryRequest,
} from '@vfortin/content-contracts';
import {
  type ArticleDocumentProps,
  FaqEntry,
  LegalDocument,
  MaintenanceMode,
  SiteSettings,
  Article,
  type ArticleRevision,
  Slug,
  TimelineEntry,
  reviseProfile,
} from '@vfortin/content-domain';
import { readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import request from 'supertest';
import { ContentMcpController } from '@internal/content-adapters-in/lib/http/controllers/content-mcp/content-mcp.controller';
import { ContentMcpTools } from '@internal/content-adapters-in/lib/mcp/content-mcp-tools/content-mcp-tools';
import { contentProblemMapper } from '@internal/content-adapters-in/lib/http/mappers/content-problem/content-problem.mapper';
import { toArticleRevision } from '@internal/content-adapters-in/lib/http/presenters/admin-article/admin-article.presenter';

const FIXTURE: AdminProjectDto = JSON.parse(
  readFileSync(
    new URL(
      '../../../../../../contracts/content/src/lib/testing/admin-project.fixture.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as AdminProjectDto;
/** Site settings of the MCP cases, as the contract sends them. */
const SETTINGS: SiteSettingsRequest = {
  sections: SITE_SECTION_KEYS.map((key): SiteSettingsRequest['sections'][number] => ({
    key,
    visible: true,
    title: null,
    menu: null,
    intro: null,
    link: null,
  })),
  copy: { 'hero.hello': { fr: 'Bonjour', en: 'Hello' } },
  heroTechs: ['vue'],
  socialImage: null,
  cv: { fr: '5a6b7c8d-9e0f-4a1b-8c2d-3e4f5a6b7c8d', en: null },
  availability: null,
};

/** Skill group of the MCP cases, without identifier: a new one. */
const SKILL: SkillsRequest['groups'][number] = {
  domain: { fr: 'Outils', en: 'Tools' },
  usage: { fr: 'Maquettes.', en: 'Mockups.' },
  techs: ['figma'],
};

const PROFILE: ProfileRevisionRequest = {
  heroIntro: { fr: 'Introduction', en: 'Introduction' },
  aboutStatement: { fr: 'Phrase', en: 'Statement' },
  aboutLead: { fr: 'Chapeau', en: 'Lead' },
  facts: [],
  links: [{ kind: 'github', url: 'https://github.com/example', label: null }],
};
const ENTRY: TimelineEntryRequest = {
  title: { fr: 'Développeur', en: 'Developer' },
  place: { fr: 'Ville-Exemple', en: 'Ville-Exemple' },
  description: { fr: 'Interfaces', en: 'Interfaces' },
  start: { year: 2025, month: 2 },
  end: null,
  techs: ['angular'],
};
const QUESTION: FaqEntryRequest = {
  question: { fr: 'Travailles-tu à distance ?', en: 'Do you work remotely?' },
  answer: { fr: 'Oui.', en: 'Yes.' },
};
const DOC: ArticleDocumentProps = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Publisher' }] }],
};

function project(status: 'draft' | 'published' = 'published'): Article {
  const request: ReturnType<typeof ProjectRevisionRequestSchema.parse> =
    ProjectRevisionRequestSchema.parse(FIXTURE);
  return Article.rehydrate({
    ...toArticleRevision(request),
    techs: request.techs,
    id: FIXTURE.id,
    slug: Slug.of(FIXTURE.slug),
    status,
    position: 0,
    version: 3,
  });
}

describe('ContentMcpController and ContentMcpTools', (): void => {
  let app: INestApplication<Server>;
  let tools: ContentMcpTools;
  const useCases = {
    listProjects: { execute: vi.fn<ListAdminArticles['execute']>() },
    getProject: { execute: vi.fn<GetAdminArticle['execute']>() },
    createProject: { execute: vi.fn<CreateArticle['execute']>() },
    reviseProject: { execute: vi.fn<ReviseArticle['execute']>() },
    publish: { execute: vi.fn<PublishArticle['execute']>() },
    unpublish: { execute: vi.fn<UnpublishArticle['execute']>() },
    reorderArticles: { execute: vi.fn<ReorderArticles['execute']>() },
    duplicateArticle: { execute: vi.fn<DuplicateArticle['execute']>() },
    deleteArticle: { execute: vi.fn<DeleteArticle['execute']>() },
    listTimeline: { execute: vi.fn<ListAdminTimeline['execute']>() },
    getEntry: { execute: vi.fn<GetAdminTimelineEntry['execute']>() },
    createEntry: { execute: vi.fn<CreateTimelineEntry['execute']>() },
    reviseEntry: { execute: vi.fn<ReviseTimelineEntry['execute']>() },
    reorder: { execute: vi.fn<ReorderTimeline['execute']>() },
    deleteEntry: { execute: vi.fn<DeleteTimelineEntry['execute']>() },
    listFaq: { execute: vi.fn<ListAdminFaq['execute']>() },
    getFaqEntry: { execute: vi.fn<GetAdminFaqEntry['execute']>() },
    createFaqEntry: { execute: vi.fn<CreateFaqEntry['execute']>() },
    reviseFaqEntry: { execute: vi.fn<ReviseFaqEntry['execute']>() },
    reorderFaq: { execute: vi.fn<ReorderFaq['execute']>() },
    deleteFaqEntry: { execute: vi.fn<DeleteFaqEntry['execute']>() },
    getMaintenance: { execute: vi.fn<GetAdminMaintenance['execute']>() },
    reviseMaintenance: { execute: vi.fn<ReviseMaintenance['execute']>() },
    getSiteSettings: { execute: vi.fn<GetAdminSiteSettings['execute']>() },
    reviseSiteSettings: { execute: vi.fn<ReviseSiteSettings['execute']>() },
    getSkills: { execute: vi.fn<GetAdminSkills['execute']>() },
    reviseSkills: { execute: vi.fn<ReviseSkills['execute']>() },
    getProfile: { execute: vi.fn<GetAdminProfile['execute']>() },
    reviseProfile: { execute: vi.fn<ReviseProfile['execute']>() },
    getLegal: { execute: vi.fn<GetAdminLegalDocument['execute']>() },
    reviseLegal: { execute: vi.fn<ReviseLegalDocument['execute']>() },
    importMedia: { execute: vi.fn<ImportRemoteMedia['execute']>() },
    uploadMedia: { execute: vi.fn<UploadMedia['execute']>() },
  } as const;

  const rpc = (method: string, params: unknown = {}, token: string = 'full'): request.Test =>
    request(app.getHttpServer())
      .post('/content/mcp')
      .set('authorization', `Bearer ${token}`)
      .set('accept', 'application/json, text/event-stream')
      .send({ jsonrpc: '2.0', id: 1, method, params });
  const call = (name: string, args: unknown = {}, token: string = 'full'): request.Test =>
    rpc('tools/call', { name, arguments: args }, token);

  beforeAll(async (): Promise<void> => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        McpAuthModule.forRoot({
          issuer: 'https://exemple.fr/api/auth',
          resource: 'https://exemple.fr/api/content/mcp',
          jwks: { keys: [] },
        }),
      ],
      controllers: [ContentMcpController],
      providers: [
        ContentMcpTools,
        {
          provide: ManagePublication,
          useValue: {
            status: vi.fn().mockResolvedValue({
              version: 1,
              batching: false,
              pendingChanges: false,
              revision: 0,
              publishedRevision: 0,
            }),
            start: vi.fn(),
            publish: vi.fn(),
          },
        },
        { provide: ListAdminArticles, useValue: useCases.listProjects },
        { provide: GetAdminArticle, useValue: useCases.getProject },
        { provide: CreateArticle, useValue: useCases.createProject },
        { provide: ReviseArticle, useValue: useCases.reviseProject },
        { provide: PublishArticle, useValue: useCases.publish },
        { provide: UnpublishArticle, useValue: useCases.unpublish },
        { provide: ReorderArticles, useValue: useCases.reorderArticles },
        { provide: DuplicateArticle, useValue: useCases.duplicateArticle },
        { provide: DeleteArticle, useValue: useCases.deleteArticle },
        { provide: ListAdminTimeline, useValue: useCases.listTimeline },
        { provide: GetAdminTimelineEntry, useValue: useCases.getEntry },
        { provide: CreateTimelineEntry, useValue: useCases.createEntry },
        { provide: ReviseTimelineEntry, useValue: useCases.reviseEntry },
        { provide: ReorderTimeline, useValue: useCases.reorder },
        { provide: DeleteTimelineEntry, useValue: useCases.deleteEntry },
        { provide: ListAdminFaq, useValue: useCases.listFaq },
        { provide: GetAdminFaqEntry, useValue: useCases.getFaqEntry },
        { provide: CreateFaqEntry, useValue: useCases.createFaqEntry },
        { provide: ReviseFaqEntry, useValue: useCases.reviseFaqEntry },
        { provide: ReorderFaq, useValue: useCases.reorderFaq },
        { provide: DeleteFaqEntry, useValue: useCases.deleteFaqEntry },
        { provide: GetAdminMaintenance, useValue: useCases.getMaintenance },
        { provide: ReviseMaintenance, useValue: useCases.reviseMaintenance },
        { provide: GetAdminSiteSettings, useValue: useCases.getSiteSettings },
        { provide: ReviseSiteSettings, useValue: useCases.reviseSiteSettings },
        { provide: GetAdminSkills, useValue: useCases.getSkills },
        { provide: ReviseSkills, useValue: useCases.reviseSkills },
        { provide: GetAdminProfile, useValue: useCases.getProfile },
        { provide: ReviseProfile, useValue: useCases.reviseProfile },
        { provide: GetAdminLegalDocument, useValue: useCases.getLegal },
        { provide: ReviseLegalDocument, useValue: useCases.reviseLegal },
        { provide: ImportRemoteMedia, useValue: useCases.importMedia },
        { provide: UploadMedia, useValue: useCases.uploadMedia },
        { provide: PROBLEM_MAPPER, useValue: contentProblemMapper },
        { provide: APP_FILTER, useClass: ProblemDetailsFilter },
      ],
    })
      .overrideProvider(MCP_TOKEN_VERIFIER)
      .useValue({
        verify: async (token: string): Promise<McpPrincipal> => ({
          subject: 'owner',
          clientId: 'test-client',
          tokenId: 'test-token',
          scopes:
            token === 'full'
              ? ['content:write', 'content:publish', 'content:delete']
              : token === 'write'
                ? ['content:write']
                : ['content:read'],
        }),
      })
      .compile();
    app = moduleRef.createNestApplication<INestApplication<Server>>();
    tools = moduleRef.get<ContentMcpTools>(ContentMcpTools);
    await app.init();
  });
  afterAll(async (): Promise<void> => {
    await app.close();
  });

  beforeEach((): void => {
    vi.clearAllMocks();
    const aggregate: Article = project();
    const entry: TimelineEntry = TimelineEntry.rehydrate({
      ...TimelineEntry.revisionOf(ENTRY),
      id: 'entry',
      kind: 'experience',
      position: 0,
      version: 2,
    });
    const legal: LegalDocument = LegalDocument.rehydrate({
      kind: 'notice',
      body: LegalDocument.bodyOf({ fr: DOC, en: DOC }),
      version: 4,
      updatedAt: new Date('2026-11-05T09:00:00Z'),
    });
    useCases.listProjects.execute.mockResolvedValue({
      version: 9,
      articles: [{ article: aggregate, media: [] }],
    });
    useCases.reorderArticles.execute.mockResolvedValue({
      version: 10,
      articles: [{ article: aggregate, media: [] }],
      revision: 11,
    });
    useCases.duplicateArticle.execute.mockResolvedValue({
      article: aggregate,
      media: [],
      version: 1,
      revision: null,
    });
    useCases.deleteArticle.execute.mockResolvedValue({ version: 11 });
    useCases.getProject.execute.mockResolvedValue({ article: aggregate, media: [] });
    useCases.createProject.execute.mockResolvedValue({
      article: aggregate,
      media: [],
      version: 1,
      revision: null,
    });
    for (const mock of [useCases.reviseProject, useCases.publish, useCases.unpublish])
      mock.execute.mockResolvedValue({ article: aggregate, media: [], version: 5, revision: null });
    for (const mock of [useCases.listTimeline, useCases.reorder, useCases.deleteEntry])
      mock.execute.mockResolvedValue({
        kind: 'experience',
        version: 7,
        entries: [entry],
        media: [],
        revision: 10,
      });
    useCases.getEntry.execute.mockResolvedValue({ entry, media: [] });
    const question: FaqEntry = FaqEntry.rehydrate({
      ...FaqEntry.revisionOf(QUESTION),
      id: 'remote-work',
      position: 0,
      version: 2,
    });
    for (const mock of [useCases.listFaq, useCases.reorderFaq, useCases.deleteFaqEntry])
      mock.execute.mockResolvedValue({ version: 8, entries: [question], revision: 10 });
    useCases.getFaqEntry.execute.mockResolvedValue(question);
    for (const mock of [useCases.createFaqEntry, useCases.reviseFaqEntry])
      mock.execute.mockResolvedValue({ entry: question, version: 3, revision: 10 });
    for (const mock of [useCases.createEntry, useCases.reviseEntry])
      mock.execute.mockResolvedValue({ entry, media: [], version: 6, revision: 10 });
    useCases.getMaintenance.execute.mockResolvedValue(MaintenanceMode.initial());
    useCases.reviseMaintenance.execute.mockResolvedValue(
      MaintenanceMode.rehydrate({ enabled: true, message: { fr: 'Retour à 14 h.' }, version: 2 }),
    );
    useCases.getSiteSettings.execute.mockResolvedValue({
      settings: SiteSettings.initial(),
      media: [],
    });
    useCases.reviseSiteSettings.execute.mockResolvedValue({
      settings: SiteSettings.rehydrate({ ...SETTINGS, version: 2 }),
      media: [],
      revision: 10,
    });
    useCases.getSkills.execute.mockResolvedValue({ groups: [], version: 4 });
    useCases.reviseSkills.execute.mockResolvedValue({ groups: [], version: 5, revision: 10 });
    useCases.getProfile.execute.mockResolvedValue(reviseProfile(PROFILE, 3));
    useCases.reviseProfile.execute.mockResolvedValue({
      profile: reviseProfile(PROFILE, 4),
      revision: 10,
    });
    useCases.getLegal.execute.mockResolvedValue(legal);
    useCases.reviseLegal.execute.mockResolvedValue({ document: legal, version: 5, revision: 10 });
  });

  it('presents every tool result and passes validated inputs and optimistic versions to use cases', async (): Promise<void> => {
    const cases: [string, Record<string, unknown>, Record<string, unknown>][] = [
      ['list_articles', {}, { version: 9, totalItems: 1 }],
      [
        'reorder_articles',
        { expectedVersion: 9, ids: [FIXTURE.id] },
        { version: 10, ids: [FIXTURE.id] },
      ],
      ['duplicate_article', { id: FIXTURE.id }, { id: FIXTURE.id, version: 1 }],
      ['delete_article', { id: FIXTURE.id, expectedVersion: 3 }, { version: 11 }],
      ['list_projects', {}, { version: 9, totalItems: 1 }],
      ['get_project', { id: FIXTURE.id }, { id: FIXTURE.id, version: 3 }],
      ['create_project', { project: FIXTURE }, { version: 1 }],
      ['revise_project', { id: FIXTURE.id, expectedVersion: 3, revision: FIXTURE }, { version: 5 }],
      ['publish_project', { id: FIXTURE.id, expectedVersion: 3 }, { version: 5 }],
      ['unpublish_project', { id: FIXTURE.id, expectedVersion: 3 }, { version: 5 }],
      ['list_timeline', { kind: 'experience' }, { version: 7, totalItems: 1 }],
      ['get_timeline_entry', { kind: 'experience', id: 'entry' }, { id: 'entry', version: 2 }],
      ['create_timeline_entry', { kind: 'experience', entry: ENTRY }, { version: 6 }],
      [
        'revise_timeline_entry',
        { kind: 'experience', id: 'entry', expectedVersion: 2, entry: ENTRY },
        { version: 6 },
      ],
      [
        'reorder_timeline',
        { kind: 'experience', expectedVersion: 7, ids: ['entry'] },
        { version: 7 },
      ],
      [
        'delete_timeline_entry',
        { kind: 'experience', id: 'entry', expectedVersion: 2 },
        { version: 7 },
      ],
      ['list_faq', {}, { version: 8, totalItems: 1 }],
      ['get_faq_entry', { id: 'remote-work' }, { id: 'remote-work', version: 2 }],
      ['create_faq_entry', { entry: QUESTION }, { version: 3 }],
      [
        'revise_faq_entry',
        { id: 'remote-work', expectedVersion: 2, entry: QUESTION },
        { version: 3, answer: { fr: 'Oui.', en: 'Yes.' } },
      ],
      ['reorder_faq', { expectedVersion: 8, ids: ['remote-work'] }, { version: 8 }],
      ['delete_faq_entry', { id: 'remote-work', expectedVersion: 2 }, { version: 8 }],
      ['get_maintenance', {}, { enabled: false, message: { fr: '' }, version: 1 }],
      [
        'set_maintenance',
        { expectedVersion: 1, maintenance: { enabled: true, message: { fr: 'Retour à 14 h.' } } },
        { enabled: true, message: { fr: 'Retour à 14 h.' }, version: 2 },
      ],
      ['get_site_settings', {}, { heroTechs: [], media: [], version: 1 }],
      [
        'revise_site_settings',
        { expectedVersion: 1, settings: SETTINGS },
        { heroTechs: ['vue'], version: 2 },
      ],
      ['get_skills', {}, { groups: [], version: 4 }],
      ['revise_skills', { expectedVersion: 4, groups: [SKILL] }, { version: 5 }],
      ['get_profile', {}, { version: 3 }],
      ['revise_profile', { expectedVersion: 3, profile: PROFILE }, { version: 4 }],
      ['get_legal_document', { kind: 'notice' }, { version: 4 }],
      [
        'revise_legal_document',
        { kind: 'notice', expectedVersion: 4, body: { fr: DOC, en: DOC } },
        { version: 5 },
      ],
    ];
    for (const [name, args, expected] of cases) {
      const response: request.Response = await call(name, args);
      expect([name, response.status, response.body.error]).toEqual([name, 200, undefined]);
      expect(response.body.result.isError).not.toBe(true);
      expect(response.body.result.structuredContent).toMatchObject(expected);
      expect(JSON.parse(response.body.result.content[0].text)).toEqual(
        response.body.result.structuredContent,
      );
    }
    expect(useCases.createProject.execute).toHaveBeenCalledWith(
      toArticleRevision(ProjectRevisionRequestSchema.parse(FIXTURE)),
      'project',
    );
    expect(useCases.reviseProject.execute).toHaveBeenCalledWith(
      FIXTURE.id,
      3,
      toArticleRevision(ProjectRevisionRequestSchema.parse(FIXTURE)),
      'project',
    );
    expect(useCases.reorderArticles.execute).toHaveBeenCalledWith(9, [FIXTURE.id]);
    expect(useCases.duplicateArticle.execute).toHaveBeenCalledWith(FIXTURE.id);
    expect(useCases.deleteArticle.execute).toHaveBeenCalledWith(FIXTURE.id, 3);
    expect(useCases.reviseEntry.execute).toHaveBeenCalledWith('experience', 'entry', 2, ENTRY);
    expect(useCases.reorder.execute).toHaveBeenCalledWith('experience', 7, ['entry']);
    expect(useCases.deleteEntry.execute).toHaveBeenCalledWith('experience', 'entry', 2);
    expect(useCases.createFaqEntry.execute).toHaveBeenCalledWith(QUESTION);
    expect(useCases.reviseFaqEntry.execute).toHaveBeenCalledWith('remote-work', 2, QUESTION);
    expect(useCases.reorderFaq.execute).toHaveBeenCalledWith(8, ['remote-work']);
    expect(useCases.deleteFaqEntry.execute).toHaveBeenCalledWith('remote-work', 2);
    expect(useCases.reviseSiteSettings.execute).toHaveBeenCalledWith(1, SETTINGS);
    expect(useCases.reviseSkills.execute).toHaveBeenCalledWith(4, [SKILL]);
    expect(useCases.reviseProfile.execute).toHaveBeenCalledWith(3, PROFILE);
    expect(useCases.reviseLegal.execute).toHaveBeenCalledWith('notice', 4, { fr: DOC, en: DOC });
  });

  it('advertises schemas, handles notifications and reports unknown methods and tools', async (): Promise<void> => {
    const listed: request.Response = await rpc('tools/list');
    expect(listed.body.result.tools).toHaveLength(33);
    const revise: { inputSchema: unknown } = listed.body.result.tools.find(
      (entry: { name: string }): boolean => entry.name === 'revise_article',
    );
    // The article is described by the Markdown guide, not by the 88 kB editor JSON Schema (D54).
    expect(JSON.stringify(revise.inputSchema).length).toBeLessThan(20_000);
    expect(JSON.stringify(revise.inputSchema)).toContain('media:<media id>');
    const unknownMethod: request.Response = await rpc('no-such-method');
    expect(unknownMethod.body.error.code).toBe(-32601);
    expect((await call('unknown')).body.error.code).toBe(-32602);
    expect(
      (await rpc('tools/call', { name: 'list_projects' })).body.result.structuredContent.totalItems,
    ).toBe(1);
    const notification: request.Response = await request(app.getHttpServer())
      .post('/content/mcp')
      .set('authorization', 'Bearer full')
      .set('accept', 'application/json, text/event-stream')
      .send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    expect(notification.status).toBe(202);
    for (const body of [
      null,
      {},
      { method: 'tools/call' },
      { method: 'tools/call', params: null },
      { method: 'tools/call', params: { name: 7 } },
    ]) {
      const malformed: request.Response = await request(app.getHttpServer())
        .post('/content/mcp')
        .set('authorization', 'Bearer full')
        .set('accept', 'application/json, text/event-stream')
        .set('content-type', 'application/json')
        .send(body ?? 'null');
      expect([400, 202]).toContain(malformed.status);
    }
  });

  it('writes the phone capture of a cover and returns it, so that a read can be sent back', async (): Promise<void> => {
    const cover: AdminProjectDto['cover'] = {
      media: FIXTURE.media[0]?.id ?? '',
      alt: { fr: 'Accueil', en: 'Home' },
      phone: { media: FIXTURE.media[1]?.id ?? '', alt: { fr: 'Mobile', en: 'Phone' } },
    };
    const revised: request.Response = await call('revise_project', {
      id: FIXTURE.id,
      expectedVersion: 3,
      revision: { ...FIXTURE, cover },
    });
    expect(revised.body.result.isError).toBeUndefined();
    const revision: ArticleRevision | undefined = useCases.reviseProject.execute.mock.lastCall?.[2];
    expect(revision?.cover).toEqual(cover);

    useCases.getProject.execute.mockResolvedValueOnce({
      article: Article.rehydrate({ ...project().snapshot(), cover }),
      media: [],
    });
    const read: request.Response = await call('get_project', { id: FIXTURE.id });
    expect(read.body.result.structuredContent.cover).toEqual(cover);
  });

  it('writes the logo of a timeline entry and returns it, so that a read can be sent back', async (): Promise<void> => {
    const logo: string = FIXTURE.media[0]?.id ?? '';
    const withLogo: TimelineEntry = TimelineEntry.rehydrate({
      ...TimelineEntry.revisionOf({ ...ENTRY, logo }),
      id: 'entry',
      kind: 'experience',
      position: 0,
      version: 2,
    });
    const media: MediaRecord[] = [
      {
        id: logo,
        kind: 'image',
        width: 256,
        height: 256,
        bytes: 1000,
        sha256: 'a'.repeat(64),
        hasSmall: false,
        createdAt: new Date('2026-11-05T09:00:00Z'),
        unlinkedAt: null,
      },
    ];
    useCases.getEntry.execute.mockResolvedValueOnce({ entry: withLogo, media });
    const read: request.Response = await call('get_timeline_entry', {
      kind: 'experience',
      id: 'entry',
    });
    const content: Record<string, unknown> = read.body.result.structuredContent;
    expect(content).toMatchObject({ logo, media: [{ id: logo, src: `/media/${logo}.webp` }] });

    const revised: request.Response = await call('revise_timeline_entry', {
      kind: 'experience',
      id: 'entry',
      expectedVersion: 2,
      entry: content,
    });
    expect(revised.body.result.isError).toBeUndefined();
    expect(useCases.reviseEntry.execute.mock.lastCall?.[3].logo).toBe(logo);
    await call('create_timeline_entry', { kind: 'experience', entry: { ...ENTRY, logo } });
    expect(useCases.createEntry.execute.mock.lastCall?.[1].logo).toBe(logo);

    const listed: request.Response = await rpc('tools/list');
    for (const name of ['create_timeline_entry', 'revise_timeline_entry']) {
      const described: { inputSchema: unknown } = listed.body.result.tools.find(
        (tool: { name: string }): boolean => tool.name === name,
      );
      expect(JSON.stringify(described.inputSchema)).toContain('logo: media id from upload_media');
    }
  });

  it('reads and writes rich documents as Markdown, and stores images by URL or bytes', async (): Promise<void> => {
    const read: request.Response = await call('get_project', { id: FIXTURE.id });
    const markdown: unknown = read.body.result.structuredContent.article.fr;
    expect(typeof markdown).toBe('string');
    expect(markdown).toContain('## Contexte');
    expect(markdown).toContain('[la démo](https://example.com/demos/library-trails)');

    const media: string = FIXTURE.media[1]?.id ?? '';
    const article: string = `## Objectif

Un site **rapide**.

![Accueil](media:${media} "Page d'accueil")
`;
    const revised: request.Response = await call('revise_project', {
      id: FIXTURE.id,
      expectedVersion: 3,
      revision: { ...FIXTURE, article: { fr: article, en: FIXTURE.article.en } },
    });
    expect(revised.body.result.isError).toBeUndefined();
    expect(useCases.reviseProject.execute).toHaveBeenLastCalledWith(
      FIXTURE.id,
      3,
      toArticleRevision(
        ProjectRevisionRequestSchema.parse({
          ...FIXTURE,
          article: {
            fr: {
              type: 'doc',
              content: [
                {
                  type: 'heading',
                  attrs: { level: 2 },
                  content: [{ type: 'text', text: 'Objectif' }],
                },
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', text: 'Un site ' },
                    { type: 'text', text: 'rapide', marks: [{ type: 'bold' }] },
                    { type: 'text', text: '.' },
                  ],
                },
                { type: 'figure', attrs: { media, alt: 'Accueil', caption: "Page d'accueil" } },
              ],
            },
            en: FIXTURE.article.en,
          },
        }),
      ),
      'project',
    );

    const refused: request.Response = await call('revise_project', {
      id: FIXTURE.id,
      expectedVersion: 3,
      revision: { ...FIXTURE, article: { fr: '# Titre', en: FIXTURE.article.en } },
    });
    expect(refused.body.error.code).toBe(-32602);
    expect(refused.body.error.data.errors).toEqual([
      {
        field: 'revision.article.fr',
        message: 'Headings are "## " (level 2) or "### " (level 3) (line 1)',
      },
    ]);

    const record = {
      id: '0b7c1d2e-3f40-4a51-8b62-7c83d94e0a15',
      width: 1600,
      height: 900,
      bytes: 1234,
      sha256: 'a'.repeat(64),
      kind: 'image',
      hasSmall: true,
      createdAt: new Date('2026-11-06T00:00:00Z'),
      unlinkedAt: new Date('2026-11-06T00:00:00Z'),
    } as const;
    useCases.importMedia.execute.mockResolvedValue(record);
    useCases.uploadMedia.execute.mockResolvedValue(record);
    const byUrl: request.Response = await call('upload_media', {
      url: 'https://images.example/photo.png',
    });
    expect(byUrl.body.result.structuredContent).toEqual({
      id: record.id,
      kind: 'image',
      src: `/media/${record.id}.webp`,
      width: 1600,
      height: 900,
      bytes: 1234,
      figure: `![](media:${record.id})`,
    });
    expect(useCases.importMedia.execute).toHaveBeenCalledWith('https://images.example/photo.png');
    await call('upload_media', { data: Buffer.from('image bytes').toString('base64') });
    expect(Buffer.from(useCases.uploadMedia.execute.mock.calls.at(-1)?.[0] ?? []).toString()).toBe(
      'image bytes',
    );
    // A PDF is a CV of the site settings, stored from the administration only (D62).
    expect(useCases.uploadMedia.execute.mock.calls.at(-1)?.[1]).toEqual(['image', 'video']);
    expect(
      (await call('upload_media', { url: 'http://images.example/x.png' })).body.error.code,
    ).toBe(-32602);
    expect((await call('upload_media', {})).body.error.code).toBe(-32602);

    useCases.importMedia.execute.mockRejectedValueOnce(
      new MediaUnreachableError('Refused response (404).'),
    );
    const unreachable: request.Response = await call('upload_media', {
      url: 'https://images.example/missing.png',
    });
    expect(unreachable.body.result.isError).toBe(true);
    expect(unreachable.body.result.structuredContent).toMatchObject({
      status: 422,
      code: 'content.media-unreachable',
    });
  });

  it('writes legal documents and French-only drafts as Markdown, naming contract violations', async (): Promise<void> => {
    const legal: request.Response = await call('revise_legal_document', {
      kind: 'notice',
      expectedVersion: 4,
      body: { fr: 'Publisher', en: 'Publisher' },
    });
    expect(legal.body.result.isError).toBeUndefined();
    expect(useCases.reviseLegal.execute).toHaveBeenLastCalledWith('notice', 4, {
      fr: DOC,
      en: DOC,
    });
    expect(typeof legal.body.result.structuredContent.body.fr).toBe('string');

    // A heading inside a quote is valid Markdown but not in the editor: the contract names the path.
    const quoted: request.Response = await call('revise_legal_document', {
      kind: 'notice',
      expectedVersion: 4,
      body: { fr: '> ## Titre', en: 'Publisher' },
    });
    expect(quoted.body.error.code).toBe(-32602);
    expect(quoted.body.error.data.errors[0].field).toMatch(/^body\.fr\.content\.0/);

    const created: request.Response = await call('create_project', {
      project: { ...FIXTURE, article: { fr: 'Texte du projet.' } },
    });
    expect(created.body.result.isError).toBeUndefined();
    expect(useCases.createProject.execute).toHaveBeenLastCalledWith(
      toArticleRevision(
        ProjectRevisionRequestSchema.parse({
          ...FIXTURE,
          article: {
            fr: {
              type: 'doc',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'Texte du projet.' }] },
              ],
            },
          },
        }),
      ),
      'project',
    );
  });

  it('exposes publication state without manual batch tools', async (): Promise<void> => {
    const status: request.Response = await call('get_publication_status');
    expect(status.body.result.structuredContent).toEqual({
      version: 1,
      batching: false,
      pendingChanges: false,
      revision: 0,
      publishedRevision: 0,
    });
    expect((await call('start_publication_batch', { expectedVersion: 1 })).body.error.code).toBe(
      -32602,
    );
    expect((await call('publish_publication_batch', { expectedVersion: 1 })).body.error.code).toBe(
      -32602,
    );
  });

  it('validates tool arguments and exposes safe application failures without internal details', async (): Promise<void> => {
    const invalid: request.Response = await call('publish_project', {
      id: FIXTURE.id,
      expectedVersion: 0,
    });
    expect(invalid.body.error).toMatchObject({
      code: -32602,
      data: { errors: [{ field: 'expectedVersion' }] },
    });
    expect(useCases.publish.execute).not.toHaveBeenCalled();
    useCases.getProject.execute.mockRejectedValueOnce(new NotFoundError('Missing.'));
    expect(
      (await call('get_project', { id: 'missing' })).body.result.structuredContent,
    ).toMatchObject({ status: 404, code: 'content.not-found' });
    useCases.publish.execute.mockRejectedValueOnce(new VersionMismatchError('Changed.'));
    expect(
      (await call('publish_project', { id: FIXTURE.id, expectedVersion: 3 })).body.result
        .structuredContent,
    ).toMatchObject({ status: 412 });
    useCases.deleteArticle.execute.mockRejectedValueOnce(new ArticlePublishedError());
    expect(
      (await call('delete_article', { id: FIXTURE.id, expectedVersion: 3 })).body.result
        .structuredContent,
    ).toMatchObject({ status: 409, code: 'content.article-published' });
    const log: ReturnType<typeof vi.spyOn> = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation((): void => undefined);
    try {
      useCases.getProfile.execute.mockRejectedValueOnce(new Error('private-database-detail'));
      const failed: request.Response = await call('get_profile');
      expect(failed.body.result).toMatchObject({
        isError: true,
        structuredContent: { status: 500, code: 'content.internal-error' },
      });
      expect(JSON.stringify(failed.body)).not.toContain('private-database-detail');
    } finally {
      log.mockRestore();
    }
  });

  it('enforces write and publication permissions before execution, including failed lookups', async (): Promise<void> => {
    const args: Record<string, unknown> = { id: FIXTURE.id, expectedVersion: 3, revision: FIXTURE };
    const denied: request.Response = await call('revise_project', args, 'write');
    expect(denied.status).toBe(403);
    expect(denied.headers['www-authenticate']).toContain('content:publish');
    expect(useCases.reviseProject.execute).not.toHaveBeenCalled();
    useCases.getProject.execute.mockResolvedValue({ article: project('draft'), media: [] });
    expect((await call('revise_project', args, 'write')).body.result.isError).not.toBe(true);
    useCases.getProject.execute.mockRejectedValueOnce(new Error('lookup failed'));
    expect((await call('revise_project', args, 'write')).status).toBe(403);
    expect((await call('revise_project', {}, 'read')).status).toBe(403);
    expect((await call('delete_timeline_entry', {}, 'read')).status).toBe(403);
    expect((await call('reorder_articles', {}, 'write')).status).toBe(403);
    expect((await call('delete_article', {}, 'write')).status).toBe(403);
    expect((await call('revise_site_settings', {}, 'write')).status).toBe(403);
    expect((await call('revise_skills', {}, 'write')).status).toBe(403);
    expect((await call('duplicate_article', { id: FIXTURE.id }, 'read')).status).toBe(403);
    expect((await call('duplicate_article', { id: FIXTURE.id }, 'write')).status).toBe(200);
    const malformedId: request.Response = await call('revise_project', { id: 7 }, 'full');
    expect(malformedId.body.error.code).toBe(-32602);
  });

  it('denies write-only edits with predicted future or stale draft versions before mutation', async (): Promise<void> => {
    const draft: Article = project('draft');
    useCases.getProject.execute.mockResolvedValue({ article: draft, media: [] });
    for (const expectedVersion of [draft.version + 1, draft.version - 1]) {
      const denied: request.Response = await call(
        'revise_project',
        {
          id: draft.id,
          expectedVersion,
          revision: FIXTURE,
        },
        'write',
      );
      expect(denied.status).toBe(403);
      expect(denied.headers['www-authenticate']).toContain('content:publish');
    }
    expect(useCases.reviseProject.execute).not.toHaveBeenCalled();
  });

  it('keeps the SDK permission check when invoked without the HTTP scope preflight', async (): Promise<void> => {
    const client: Client = new Client({ name: 'permission-test', version: '1' });
    const server: ReturnType<ContentMcpTools['createServer']> = tools.createServer([
      'content:read',
    ]);
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    try {
      await expect(
        client.callTool({
          name: 'publish_project',
          arguments: { id: FIXTURE.id, expectedVersion: 3 },
        }),
      ).rejects.toThrow('Insufficient scope');
    } finally {
      await client.close();
      await server.close();
    }
    expect(useCases.publish.execute).not.toHaveBeenCalled();
  });

  it('serves discovery and CORS before authentication and rejects untrusted browser origins', async (): Promise<void> => {
    const metadata: request.Response = await request(app.getHttpServer()).get(
      '/content/mcp/.well-known/oauth-protected-resource',
    );
    expect(metadata.body).toMatchObject({
      resource: 'https://exemple.fr/api/content/mcp',
      authorization_servers: ['https://exemple.fr/api/auth'],
    });
    const challenge: request.Response = await request(app.getHttpServer())
      .post('/content/mcp')
      .set('origin', 'https://exemple.fr')
      .send({});
    expect(challenge.status).toBe(401);
    expect(challenge.headers['access-control-allow-origin']).toBe('https://exemple.fr');
    expect(challenge.headers['access-control-expose-headers']).toContain('WWW-Authenticate');
    expect(challenge.headers['www-authenticate']).toContain('content:read');
    expect((await rpc('tools/list').set('origin', 'null')).status).toBe(403);
    expect((await rpc('tools/list').set('origin', 'https://attacker.example')).status).toBe(403);
    expect((await request(app.getHttpServer()).options('/content/mcp')).status).toBe(204);
    for (const method of ['get', 'delete'] as const) {
      const unsupported: request.Response = await request(app.getHttpServer())
        [method]('/content/mcp')
        .set('authorization', 'Bearer read');
      expect(unsupported.status).toBe(405);
      expect(unsupported.headers['allow']).toBe('POST, OPTIONS');
    }
  });
});
