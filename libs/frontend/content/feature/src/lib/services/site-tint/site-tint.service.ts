import {
  computed,
  DOCUMENT,
  inject,
  Injectable,
  signal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import type { SiteContentService } from '@vfortin/content-web-data-access';
import { hasTechHue, hasTechLogo, huedTechs, techKey, techTint } from '@vfortin/content-web-ui';
import { mainTechnologies } from '@internal/content-web-feature/lib/ui/sections/utils/home-technologies/home-technologies.utils';

/** Attribute, whose value is the technology, and properties of the document root that the design tokens read (`--brand`). */
const ATTRIBUTE: string = 'data-tint';
const FROM: string = '--tint-from';
const TO: string = '--tint-to';

/**
 * Service SiteTintService
 * @class SiteTintService
 *
 * @description
 * Technology that lends its hues to what carries the colours of the brand (`--brand*`), the logo and the icon of the
 * site among them; D59 has the whole list. Each load of the site draws one of the main technologies at random, whatever
 * the page; the reader then presses the key of another on the first screen, or lets it come back up, and the site
 * follows the keys that the pad puts down in turn. The colour lasts from page to page until the site is loaded again.
 */
@Injectable({ providedIn: 'root' })
export class SiteTintService {
  // #region Properties
  private readonly root: HTMLElement = inject<Document>(DOCUMENT).documentElement;

  private readonly current: WritableSignal<string | null> = signal<string | null>(null);

  private readonly down: WritableSignal<string | null> = signal<string | null>(null);

  /** Whether the first key was drawn from the content, or the reader chose before. */
  private started: boolean = false;

  /** Catalogue key of the technology that gives its colour; null before the first draw only. */
  public readonly tech: Signal<string | null> = this.current.asReadonly();

  /** Catalogue key of the technology whose key is left down; null while the pad plays by itself. */
  public readonly kept: Signal<string | null> = this.down.asReadonly();

  /** Two hues of `tech`, in CSS: `var(--fg)`, the ink of the theme, for a neutral technology. */
  public readonly hues: Signal<readonly [string, string] | null> = computed<
    readonly [string, string] | null
  >((): readonly [string, string] | null => {
    const tech: string | null = this.tech();
    return tech === null ? null : techTint(tech);
  });
  // #endregion

  // #region Methods
  /**
   * Method start
   * @method start
   *
   * @description
   * Puts down a key of the first screen, once: the next pages keep the choice of the reader. The server draws it at
   * random among the main technologies that have a hue, and the browser takes it from the page that it received.
   * Any technology that has a hue gives its colour when the content names none, and until the content is there.
   *
   * @param {SiteContentService | null} content - Content of the active locale; null when the page does not have it.
   */
  public start(content: SiteContentService | null): void {
    if (this.started || (content === null && this.current() !== null)) return;
    const keys: readonly string[] =
      content === null ? [] : mainTechnologies(content).filter(hasTechLogo).map(techKey);
    const known: readonly string[] = keys.length > 0 ? keys : huedTechs();
    const served: string | undefined = known.find(
      (key: string): boolean => key === this.root.getAttribute(ATTRIBUTE),
    );
    const hued: readonly string[] = known.filter(hasTechHue);
    const draw: readonly string[] = hued.length > 0 ? hued : known;
    const tech: string | undefined = served ?? draw[Math.floor(Math.random() * draw.length)];
    if (tech === undefined) return;
    this.started = content !== null;
    // Only a technology of the content has a key to put down.
    this.down.set(keys.length > 0 ? tech : null);
    this.lend(tech);
  }

  /**
   * Method keep
   * @method keep
   *
   * @description
   * Follows the reader, who leaves a key down or lets it come back up.
   *
   * @param {string | null} tech - Catalogue key of the technology; null leaves the site its last colour, until the pad
   *   puts another key down.
   */
  public keep(tech: string | null): void {
    this.started = true;
    this.down.set(tech);
    if (tech !== null) this.lend(tech);
  }

  /**
   * Method lend
   * @method lend
   *
   * @description
   * Gives the site the hues of a technology.
   *
   * @param {string} tech - Catalogue key of the technology.
   */
  public lend(tech: string): void {
    this.current.set(tech);
    const [from, to]: readonly [string, string] = techTint(tech);
    this.root.setAttribute(ATTRIBUTE, tech);
    this.root.style.setProperty(FROM, from);
    this.root.style.setProperty(TO, to);
  }
  // #endregion
}
