import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { AdminOnly } from '@vfortin/backend-auth';
import { IfMatchVersion, ZodValidationPipe, versionEtag } from '@vfortin/backend-http';
import {
  CreateArticle,
  DeleteArticle,
  DuplicateArticle,
  GetAdminArticle,
  ListAdminArticles,
  PublishArticle,
  ReorderArticles,
  ReviseArticle,
  UnpublishArticle,
  type AdminArticleView,
  type AdminArticlesView,
  type ArticleChangeResult,
} from '@vfortin/content-application';
import {
  ArticleOrderRequestSchema,
  ArticleRevisionRequestSchema,
  ContentSnapshotQuerySchema,
  PublicationKindQuerySchema,
  type AdminArticleDto,
  type AdminArticleList,
  type ArticleOrderRequest,
  type ArticlePreviewDto,
  type ArticleRevisionRequest,
  type ContentSnapshotQuery,
  type PublicationKindQuery,
} from '@vfortin/content-contracts';
import type { PublicationKind } from '@vfortin/content-domain';
import type { Request, Response } from 'express';
import {
  toAdminArticleDto,
  toArticleRevision,
  toLegacyArticleDto,
} from '@internal/content-adapters-in/lib/http/presenters/admin-article/admin-article.presenter';
import { toArticlePreview } from '@internal/content-adapters-in/lib/http/presenters/content/content.presenter';

const legacyPath: RegExp = /\/content\/admin\/projects(?:\/|$)/;

/** Publishes the article administration API and its filtered compatibility routes. */
@Controller(['content/admin/articles', 'content/admin/projects'])
@AdminOnly()
export class AdminContentController {
  public constructor(
    @Inject(ListAdminArticles) private readonly listArticles: ListAdminArticles,
    @Inject(GetAdminArticle) private readonly getArticle: GetAdminArticle,
    @Inject(CreateArticle) private readonly createArticle: CreateArticle,
    @Inject(ReviseArticle) private readonly reviseArticle: ReviseArticle,
    @Inject(PublishArticle) private readonly publishArticle: PublishArticle,
    @Inject(UnpublishArticle) private readonly unpublishArticle: UnpublishArticle,
    @Inject(ReorderArticles) private readonly reorderArticles: ReorderArticles,
    @Inject(DuplicateArticle) private readonly duplicateArticle: DuplicateArticle,
    @Inject(DeleteArticle) private readonly deleteArticle: DeleteArticle,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  public async list(
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminArticleList> {
    return this.respondList(
      request,
      response,
      await this.listArticles.execute(this.kind(request, query)),
    );
  }

  /** Orders every publication, projects and articles together; `If-Match` quotes the list version. */
  @Put('order')
  public async reorder(
    @IfMatchVersion() expectedVersion: number,
    @Body(new ZodValidationPipe(ArticleOrderRequestSchema)) body: ArticleOrderRequest,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminArticleList> {
    return this.respondList(
      request,
      response,
      await this.reorderArticles.execute(expectedVersion, body.ids),
    );
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  public async get(
    @Param('id') id: string,
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminArticleDto> {
    return this.respond(
      request,
      response,
      await this.getArticle.execute(id, this.kind(request, query)),
    );
  }

  /** Stored version in the public shape, whether or not it is published (D62). */
  @Get(':id/preview')
  @Header('Cache-Control', 'no-store')
  public async preview(
    @Param('id') id: string,
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
    @Query(new ZodValidationPipe(ContentSnapshotQuerySchema)) { locale }: ContentSnapshotQuery,
  ): Promise<ArticlePreviewDto> {
    return toArticlePreview(await this.getArticle.execute(id, this.kind(request, query)), locale);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  public async create(
    @Body(new ZodValidationPipe(ArticleRevisionRequestSchema)) body: ArticleRevisionRequest,
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminArticleDto> {
    const result: ArticleChangeResult = await this.createArticle.execute(
      toArticleRevision(body),
      this.kind(request, query),
    );
    return this.respond(request, response, result, result.version);
  }

  @Put(':id')
  public async revise(
    @Param('id') id: string,
    @IfMatchVersion() expectedVersion: number,
    @Body(new ZodValidationPipe(ArticleRevisionRequestSchema)) body: ArticleRevisionRequest,
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminArticleDto> {
    const result: ArticleChangeResult = await this.reviseArticle.execute(
      id,
      expectedVersion,
      toArticleRevision(body),
      this.kind(request, query),
    );
    return this.respond(request, response, result, result.version);
  }

  @Post(':id/publish')
  @HttpCode(HttpStatus.OK)
  public async publish(
    @Param('id') id: string,
    @IfMatchVersion() expectedVersion: number,
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminArticleDto> {
    const result: ArticleChangeResult = await this.publishArticle.execute(
      id,
      expectedVersion,
      this.kind(request, query),
    );
    return this.respond(request, response, result, result.version);
  }

  @Post(':id/unpublish')
  @HttpCode(HttpStatus.OK)
  public async unpublish(
    @Param('id') id: string,
    @IfMatchVersion() expectedVersion: number,
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminArticleDto> {
    const result: ArticleChangeResult = await this.unpublishArticle.execute(
      id,
      expectedVersion,
      this.kind(request, query),
    );
    return this.respond(request, response, result, result.version);
  }

  @Post(':id/duplicate')
  @HttpCode(HttpStatus.CREATED)
  public async duplicate(
    @Param('id') id: string,
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AdminArticleDto> {
    const result: ArticleChangeResult = await this.duplicateArticle.execute(
      id,
      this.kind(request, query),
    );
    return this.respond(request, response, result, result.version);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  public async remove(
    @Param('id') id: string,
    @IfMatchVersion() expectedVersion: number,
    @Req() request: Request,
    @Query(new ZodValidationPipe(PublicationKindQuerySchema)) query: PublicationKindQuery,
  ): Promise<void> {
    await this.deleteArticle.execute(id, expectedVersion, this.kind(request, query));
  }

  private respondList(
    request: Request,
    response: Response,
    { version, articles }: AdminArticlesView,
  ): AdminArticleList {
    const presenter: typeof toAdminArticleDto = this.presenter(request);
    response.setHeader('ETag', versionEtag(version));
    return {
      version,
      member: articles.map((view: AdminArticleView): AdminArticleDto =>
        presenter(view.article, view.media),
      ),
      totalItems: articles.length,
    };
  }

  private respond(
    request: Request,
    response: Response,
    { article, media }: AdminArticleView,
    version: number = article.version,
  ): AdminArticleDto {
    response.setHeader('ETag', versionEtag(version));
    return this.presenter(request)(article, media, version);
  }

  private presenter(request: Request): typeof toAdminArticleDto {
    return legacyPath.test(request.path) ? toLegacyArticleDto : toAdminArticleDto;
  }

  private kind(request: Request, query: PublicationKindQuery): PublicationKind | undefined {
    return legacyPath.test(request.path) ? query.kind : undefined;
  }
}
