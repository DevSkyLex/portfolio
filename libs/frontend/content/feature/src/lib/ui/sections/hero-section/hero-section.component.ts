import { ChangeDetectionStrategy, Component, computed, inject, type Signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteContentService } from '@vfortin/content-web-data-access';
import { TechListComponent, TechStageComponent, leadingTechs } from '@vfortin/content-web-ui';
import { ButtonDirective, ProfileIconComponent } from '@vfortin/ui';
import { homeTechnologies } from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';

/** Public link of the profile. */
type ProfileLink = ReturnType<SiteContentService['profile']>['links'][number];

/** Technologies named under the introduction. */
const STACK_SIZE: number = 6;

/**
 * Component HeroSectionComponent
 * @class HeroSectionComponent
 *
 * @description
 * First screen: what job and where in large type, then who, with which technologies, and the ways to go
 * further, beside the logos of these technologies on a pad of lit keys (D59). The text is prerendered and never waits for a script.
 */
@Component({
  selector: 'content-hero-section',
  imports: [
    ButtonDirective,
    ProfileIconComponent,
    RouterLink,
    TechListComponent,
    TechStageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './hero-section.component.html',
  host: { class: 'block' },
})
export class HeroSectionComponent {
  // #region Properties
  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  private readonly rows: Signal<ReturnType<typeof homeTechnologies>> = computed(
    (): ReturnType<typeof homeTechnologies> => homeTechnologies(this.content),
  );

  /** Main technologies: the first ones of each domain. */
  protected readonly stack: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => leadingTechs(this.rows(), STACK_SIZE),
  );

  /** Every technology of the home page, for the keys around the main ones. */
  protected readonly technologies: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] =>
      this.rows().flatMap(({ techs }: ReturnType<typeof homeTechnologies>[number]): string[] =>
        techs.map(({ key }: { readonly key: string }): string => key),
      ),
  );

  /** Public profiles; the e-mail address stays in the contact section. */
  protected readonly profiles: Signal<readonly ProfileLink[]> = computed<readonly ProfileLink[]>(
    (): readonly ProfileLink[] =>
      this.content.profile().links.filter((link: ProfileLink): boolean => link.kind !== 'email'),
  );
  // #endregion
}
