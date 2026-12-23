import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { SiteContentService } from '@vfortin/content-web-data-access';
import {
  SkillCellsComponent,
  projectTechs,
  skillProofs,
  type SkillProof,
} from '@vfortin/content-web-ui';
import { SectionHeadingComponent } from '@vfortin/ui';
import { homeProjects } from '@internal/content-web-feature/lib/ui/sections/utils/home-projects/home-projects.utils';
import { homeTechnologies } from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';

/**
 * Component SkillsSectionComponent
 * @class SkillsSectionComponent
 *
 * @description
 * « Ce que je fais »: the kinds of work, each with its technologies, which lead to the publications that
 * use them, and one project that shows it.
 */
@Component({
  selector: 'content-skills-section',
  imports: [SectionHeadingComponent, SkillCellsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container scroll-mt-(--section-anchor) pt-section"
      id="skills"
      aria-labelledby="skills-title"
    >
      <div class="wrap">
        <ui-section-heading
          class="mb-10 block @max-[768px]:mb-7"
          headingId="skills-title"
          i18n="@@section.work"
          >Ce que je fais</ui-section-heading
        >
        <content-skill-cells [rows]="rows()" [linked]="linked()" [proofs]="proofs()" />
      </div>
    </section>
  `,
})
export class SkillsSectionComponent {
  // #region Properties
  private readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  protected readonly rows: Signal<ReturnType<SiteContentService['skills']>> = computed<
    ReturnType<SiteContentService['skills']>
  >((): ReturnType<SiteContentService['skills']> => homeTechnologies(this.content));

  /** Technologies the articles page can filter on. */
  protected readonly linked: Signal<ReadonlySet<string>> = computed<ReadonlySet<string>>(
    (): ReadonlySet<string> => new Set<string>(this.content.publications().flatMap(projectTechs)),
  );

  /** Case study that shows each row, taken in the order of the projects above. */
  protected readonly proofs: Signal<ReadonlyMap<string, SkillProof>> = computed<
    ReadonlyMap<string, SkillProof>
  >((): ReadonlyMap<string, SkillProof> => {
    const proofs: Map<string, SkillProof> = new Map<string, SkillProof>();
    for (const [row, project] of skillProofs(this.rows(), homeProjects(this.content))) {
      proofs.set(row, { title: project.title, link: ['/articles', project.slug] });
    }
    return proofs;
  });
  // #endregion
}
