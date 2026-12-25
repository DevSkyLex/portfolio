export { AdminMediaController } from '@internal/content-adapters-in/lib/http/controllers/admin-media/admin-media.controller';
export { AdminLegalController } from '@internal/content-adapters-in/lib/http/controllers/admin-legal/admin-legal.controller';
export { AdminProfileController } from '@internal/content-adapters-in/lib/http/controllers/admin-profile/admin-profile.controller';
export { AdminTimelineController } from '@internal/content-adapters-in/lib/http/controllers/admin-timeline/admin-timeline.controller';
export { AdminMaintenanceController } from '@internal/content-adapters-in/lib/http/controllers/admin-maintenance/admin-maintenance.controller';
export { AdminSiteSettingsController } from '@internal/content-adapters-in/lib/http/controllers/admin-site-settings/admin-site-settings.controller';
export { AdminSkillsController } from '@internal/content-adapters-in/lib/http/controllers/admin-skills/admin-skills.controller';
export { AdminFaqController } from '@internal/content-adapters-in/lib/http/controllers/admin-faq/admin-faq.controller';
export { AdminContentController } from '@internal/content-adapters-in/lib/http/controllers/admin-content/admin-content.controller';
export { AdminDiagramController } from '@internal/content-adapters-in/lib/http/controllers/admin-diagram/admin-diagram.controller';
export { ContentController } from '@internal/content-adapters-in/lib/http/controllers/content/content.controller';
export { contentProblemMapper } from '@internal/content-adapters-in/lib/http/mappers/content-problem/content-problem.mapper';
export { MediaPurgeJobs } from '@internal/content-adapters-in/lib/jobs/media-purge/media-purge.jobs';
export { AdminSeoDashboardController } from '@internal/content-adapters-in/lib/http/controllers/admin-seo-dashboard/admin-seo-dashboard.controller';
export { SeoDashboardJobs } from '@internal/content-adapters-in/lib/jobs/seo-dashboard/seo-dashboard.jobs';
/** OAuth-protected content MCP transport and its application-backed tool catalogue (D49). */
export { ContentMcpController } from '@internal/content-adapters-in/lib/http/controllers/content-mcp/content-mcp.controller';
export { ContentMcpTools } from '@internal/content-adapters-in/lib/mcp/content-mcp-tools/content-mcp-tools';

export { AdminPublicationController } from '@internal/content-adapters-in/lib/http/controllers/admin-publication/admin-publication.controller';

/** Largest accepted media of each kind, for the downloader (D54) and the upload the composition wires. */
export {
  MEDIA_DOCUMENT_MAX_BYTES,
  MEDIA_MAX_BYTES,
  MEDIA_VIDEO_MAX_BYTES,
} from '@internal/content-adapters-in/lib/http/interceptors/media-upload/media-upload.interceptor';
