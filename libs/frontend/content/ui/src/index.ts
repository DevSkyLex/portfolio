/**
 * Constant technology catalogue exports
 *
 * @description
 * Exposes the technology catalogue and its lookup contract from the library entry point.
 */
export { TECHS } from '@internal/content-web-ui/lib/tech/constants/techs.constants';
export type { TechDefinition } from '@internal/content-web-ui/lib/tech/models/tech-definition/tech-definition.interface';
export { techDefinition } from '@internal/content-web-ui/lib/tech/utils/tech-definition/tech-definition.utils';
export { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';
export { projectTechs } from '@internal/content-web-ui/lib/tech/utils/project-techs/project-techs.utils';
export {
  leadingTechs,
  technologyRows,
} from '@internal/content-web-ui/lib/tech/utils/technology-rows/technology-rows.utils';
export { skillProofs } from '@internal/content-web-ui/lib/tech/utils/skill-proofs/skill-proofs.utils';
export { stackLayers } from '@internal/content-web-ui/lib/tech/utils/stack-layers/stack-layers.utils';
export { publicationTags } from '@internal/content-web-ui/lib/tech/utils/publication-tags/publication-tags.utils';

/**
 * Constant technology icon export
 *
 * @description
 * Exposes the decorative technology icon component to library consumers.
 */
export { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';

/**
 * Constant technology tags export
 *
 * @description
 * Exposes the technology tag list component to library consumers.
 */
export { TechTagsComponent } from '@internal/content-web-ui/lib/tech/components/tech-tags/tech-tags.component';

/**
 * Constant technology list export
 *
 * @description
 * Exposes the line of technologies, logo then name, to library consumers.
 */
export { TechListComponent } from '@internal/content-web-ui/lib/tech/components/tech-list/tech-list.component';

/**
 * Constant project card exports
 *
 * @description
 * Exposes the project card component.
 */
export { ProjectCardComponent } from '@internal/content-web-ui/lib/project-card/project-card.component';

/**
 * Constant skill cells exports
 *
 * @description
 * Exposes the grid of skills and the publication that proves one of them.
 */
export { SkillCellsComponent } from '@internal/content-web-ui/lib/skill-cells/skill-cells.component';
export type { SkillProof } from '@internal/content-web-ui/lib/skill-cells/models/skill-proof/skill-proof.interface';

/**
 * Constant technology stage export
 *
 * @description
 * Exposes the first screen of the home page: a pad of keys whose logos light the page (D59).
 */
export { TechStageComponent } from '@internal/content-web-ui/lib/tech-keys/components/tech-stage/tech-stage.component';

/**
 * Constant stack layers exports
 *
 * @description
 * Exposes the drawing of an application in its three layers, and what it shows (D59).
 */
export { StackLayersComponent } from '@internal/content-web-ui/lib/stack-layers/stack-layers.component';
export type { StackLayers } from '@internal/content-web-ui/lib/stack-layers/models/stack-layers/stack-layers.interface';

/**
 * Constant timeline export
 *
 * @description
 * Exposes the education and experience timeline component to library consumers.
 */
export { TimelineComponent } from '@internal/content-web-ui/lib/timeline/timeline.component';

/**
 * Constant project picture export
 *
 * @description
 * Exposes the 16:9 tile that shows a publication by its cover (D59).
 */
export { ProjectCoverComponent } from '@internal/content-web-ui/lib/project-cover/project-cover.component';

/**
 * Constant article cover export
 *
 * @description
 * Exposes the pictures of an article laid in the panel of its header (D59).
 */
export { ArticleCoverComponent } from '@internal/content-web-ui/lib/article-cover/article-cover.component';

/**
 * Constant article typography export
 *
 * @description
 * Exposes the classes of the article document nodes, shared by the public renderer and the
 * administrator editor (D40).
 */
export { ARTICLE_TYPOGRAPHY } from '@internal/content-web-ui/lib/article/constants/article-typography.constants';

/**
 * Constant article renderer export
 *
 * @description
 * Exposes the renderer of article documents (D40).
 */
export { ArticleBlocksComponent } from '@internal/content-web-ui/lib/article/components/article-blocks/article-blocks.component';
