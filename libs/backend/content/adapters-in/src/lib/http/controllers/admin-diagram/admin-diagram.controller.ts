import { Body, Controller, Header, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { AdminOnly } from '@vfortin/backend-auth';
import { ZodValidationPipe } from '@vfortin/backend-http';
import {
  type ArchitecturePreviewDto,
  type ArchitecturePreviewRequest,
  ArchitecturePreviewRequestSchema,
} from '@vfortin/content-contracts';
import { toArchitecturePreview } from '@internal/content-adapters-in/lib/http/presenters/architecture-layout/architecture-layout.presenter';

/**
 * Class AdminDiagramController
 * @class AdminDiagramController
 *
 * @description
 * Previews of the article editor under `/api/content/admin/diagrams`: the drawing a reader will get,
 * from a source that is not saved. Nothing is read or written, so no use case stands behind it.
 */
@Controller('content/admin/diagrams')
@AdminOnly()
export class AdminDiagramController {
  // #region Methods
  /**
   * Method architecture
   * @method architecture
   *
   * @description
   * Lays an architecture diagram out, or lists the errors of its source: both answer 200, a source
   * being typed is often broken.
   *
   * @param {ArchitecturePreviewRequest} body - Contract-validated source.
   * @returns {Promise<ArchitecturePreviewDto>} Drawing or errors.
   */
  @Post('architecture')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  public architecture(
    @Body(new ZodValidationPipe(ArchitecturePreviewRequestSchema)) body: ArchitecturePreviewRequest,
  ): Promise<ArchitecturePreviewDto> {
    return toArchitecturePreview(body.source);
  }
  // #endregion
}
