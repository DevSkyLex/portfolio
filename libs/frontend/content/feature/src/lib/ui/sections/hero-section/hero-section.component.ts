import { NgTemplateOutlet } from '@angular/common';
import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  untracked,
  viewChild,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  SiteContentService,
  SiteCopyService,
  SiteSectionsService,
} from '@vfortin/content-web-data-access';
import { hasTechHue, TechListComponent, TechStageComponent } from '@vfortin/content-web-ui';
import { ButtonDirective, ProfileIconComponent, bindPunctuation } from '@vfortin/ui';
import { SiteTintService } from '@internal/content-web-feature/lib/services/site-tint/site-tint.service';
import { LARGE_OWNER_LABEL } from '@internal/content-web-feature/lib/ui/sections/constants/owner-label.constants';
import {
  leadingTechnologies,
  mainTechnologies,
  padTechnologies,
} from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';
import { titleScale } from '@internal/content-web-feature/lib/ui/sections/utils/title-scale/title-scale.utils';

/** Time between two words of the title. */
const WORD_STEP_MS: number = 50;

/** A word of the title, and when it comes up. */
interface TitleWord {
  readonly text: string;
  readonly delay: number;
}

/** Public link of the profile. */
type ProfileLink = ReturnType<SiteContentService['profile']>['links'][number];

/**
 * Component HeroSectionComponent
 * @class HeroSectionComponent
 *
 * @description
 * First screen: what job and where in large type, then who, with which technologies, and the ways to go
 * further, beside the logos of these technologies on a pad of lit keys (D59). The key that is down gives its colour to
 * the site. The text is prerendered and never waits for a script. The owner may replace each text and choose the
 * technologies (D61).
 */
@Component({
  selector: 'content-hero-section',
  imports: [
    ButtonDirective,
    NgTemplateOutlet,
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
  /** Whether a phone shows the link to the contact here: the header around the page has no room for its label. */
  public readonly contactOnPhone: InputSignal<boolean> = input<boolean>(false);

  protected readonly content: SiteContentService = inject<SiteContentService>(SiteContentService);

  protected readonly tint: SiteTintService = inject<SiteTintService>(SiteTintService);

  private readonly sections: SiteSectionsService = inject<SiteSectionsService>(SiteSectionsService);

  private readonly copy: SiteCopyService = inject<SiteCopyService>(SiteCopyService);

  /** Words of the title by line, each a little after the one before it. The two lines are part of the drawing. */
  protected readonly title: Signal<readonly (readonly TitleWord[])[]> = computed<
    readonly (readonly TitleWord[])[]
  >((): TitleWord[][] => {
    let turn: number = 0;
    return [
      this.copy.text('hero.titleFirst') ?? $localize`:@@hero.titleFirst:Développeur web`,
      this.copy.text('hero.titleSecond') ?? $localize`:@@hero.titleSecond:fullstack à Blois.`,
    ].map((line: string): TitleWord[] =>
      bindPunctuation(line)
        .split(' ')
        .map((text: string): TitleWord => ({ text, delay: turn++ * WORD_STEP_MS })),
    );
  });

  /** Size of its lines beside the one of the drawing; null keeps it. */
  protected readonly scale: Signal<number | null> = computed<number | null>((): number | null =>
    titleScale([this.copy.text('hero.titleFirst'), this.copy.text('hero.titleSecond')]),
  );

  protected readonly hello: Signal<string | null> = computed<string | null>((): string | null =>
    bindPunctuation(this.copy.text('hero.hello')),
  );

  protected readonly subtitle: Signal<string | null> = computed<string | null>((): string | null =>
    bindPunctuation(this.copy.text('hero.subtitle')),
  );

  protected readonly projects: Signal<string | null> = computed<string | null>((): string | null =>
    bindPunctuation(this.copy.text('hero.projects')),
  );

  protected readonly contact: Signal<string | null> = computed<string | null>((): string | null =>
    bindPunctuation(this.copy.text('hero.contact')),
  );

  protected readonly availability: Signal<string | null> = computed<string | null>(
    (): string | null => bindPunctuation(this.content.site().availability),
  );

  /** Texts of the site, which those of the owner replace. */
  protected readonly own: Readonly<Record<'hello' | 'subtitle' | 'projects' | 'contact', string>> =
    {
      hello: $localize`:@@hero.hello: Hello, moi c’est Valentin. `,
      subtitle: $localize`:@@hero.subtitle: Je crée des applications web et mobiles, de l’interface jusqu’à l’API et la base de données. `,
      projects: $localize`:@@hero.projects:Voir les projets`,
      contact: $localize`:@@hero.contact:Me contacter`,
    };

  protected readonly ownerLabel: string = LARGE_OWNER_LABEL;

  /** Whether the projects are on the home page; the first button leads to their list otherwise. */
  protected readonly projectsHere: Signal<boolean> = computed<boolean>((): boolean =>
    this.sections.optional().includes('projects'),
  );

  /** Section under the hero; the contact is always on the page. */
  protected readonly next: Signal<string> = computed<string>(
    (): string => this.sections.optional()[0] ?? 'contact',
  );

  /** Whether the owner chose the technologies: their names may be longer than those that the site picks. */
  protected readonly chosen: Signal<boolean> = computed<boolean>(
    (): boolean => this.content.site().heroTechs.length > 0,
  );

  /** Main technologies, named in the words. */
  protected readonly stack: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => mainTechnologies(this.content),
  );

  /** Technologies whose keys light up. */
  protected readonly leading: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => leadingTechnologies(this.content),
  );

  /** Technologies of the keys around them. */
  protected readonly technologies: Signal<readonly string[]> = computed<readonly string[]>(
    (): readonly string[] => padTechnologies(this.content),
  );

  /** Public profiles; the e-mail address stays in the contact section. */
  protected readonly profiles: Signal<readonly ProfileLink[]> = computed<readonly ProfileLink[]>(
    (): readonly ProfileLink[] =>
      this.content.profile().links.filter((link: ProfileLink): boolean => link.kind !== 'email'),
  );

  private readonly pad: Signal<TechStageComponent> =
    viewChild.required<TechStageComponent>(TechStageComponent);
  // #endregion

  // #region Constructor
  /** Without a key left down, the site follows those that the pad puts down, but a neutral one: it has no colour. */
  public constructor() {
    afterRenderEffect((): void => {
      if (this.tint.kept() !== null) return;
      const tech: string | null = this.pad().down();
      if (tech !== null && hasTechHue(tech)) untracked((): void => this.tint.lend(tech));
    });
  }
  // #endregion
}
