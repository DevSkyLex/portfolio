import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { SiteContentService, SiteCopyService } from '@vfortin/content-web-data-access';
import {
  SkillColumnsComponent,
  projectTechs,
  skillProofs,
  type SkillProof,
} from '@vfortin/content-web-ui';
import { SectionHeadingComponent } from '@vfortin/ui';
import { OWNER_TITLE } from '@internal/content-web-feature/lib/ui/sections/constants/owner-title.constants';
import { homeProjects } from '@internal/content-web-feature/lib/ui/sections/utils/home-projects/home-projects.utils';
import { homeTechnologies } from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';
import { sectionTexts } from '@internal/content-web-feature/lib/ui/sections/utils/owner-texts/owner-texts.utils';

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
  imports: [SectionHeadingComponent, SkillColumnsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="@container scroll-mt-(--section-anchor) pt-section"
      id="skills"
      aria-labelledby="skills-title"
    >
      <div class="wrap">
        <ui-section-heading
          class="mb-10 block @max-[48rem]:mb-7"
          headingId="skills-title"
          [class]="texts().title === null ? '' : ownerTitle"
          [intro]="texts().intro"
          >{{ texts().title ?? title }}</ui-section-heading
        >
        <content-skill-columns [columns]="columns()" [linked]="linked()" [proofs]="proofs()" />
      </div>
    </section>
  `,
})
export class SkillsSectionComponent {
  // #region Properties
  private readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  protected readonly texts: Signal<ReturnType<typeof sectionTexts>> = computed<
    ReturnType<typeof sectionTexts>
  >((): ReturnType<typeof sectionTexts> => sectionTexts(this.copy, 'skills'));

  /** Title of the site, which the one of the owner replaces. */
  protected readonly title: string = $localize`:@@section.work:Ce que je fais`;

  protected readonly ownerTitle: string = OWNER_TITLE;

  protected readonly columns: Signal<ReturnType<SiteContentService['skills']>> = computed<
    ReturnType<SiteContentService['skills']>
  >((): ReturnType<SiteContentService['skills']> => homeTechnologies(this.content));

  /** Technologies the articles page can filter on. */
  protected readonly linked: Signal<ReadonlySet<string>> = computed<ReadonlySet<string>>(
    (): ReadonlySet<string> => new Set<string>(this.content.publications().flatMap(projectTechs)),
  );

  /** Case study that shows each column, taken in the order of the projects above. */
  protected readonly proofs: Signal<ReadonlyMap<string, SkillProof>> = computed<
    ReadonlyMap<string, SkillProof>
  >((): ReadonlyMap<string, SkillProof> => {
    const proofs: Map<string, SkillProof> = new Map<string, SkillProof>();
    for (const [column, project] of skillProofs(this.columns(), homeProjects(this.content))) {
      proofs.set(column, { title: project.title, link: ['/articles', project.slug] });
    }
    return proofs;
  });
  // #endregion
}
