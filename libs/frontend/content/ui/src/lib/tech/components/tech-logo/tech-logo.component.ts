import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  TECH_LOGOS,
  UNKNOWN_TECH_LOGO,
} from '@internal/content-web-ui/lib/tech/constants/tech-logos.constants';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/**
 * Class TechLogoComponent
 * @class TechLogoComponent
 *
 * @description
 * Draws the catalogue logo of one technology. Used only inside the `@defer` block of
 * `TechIconComponent`, so that `TECH_LOGOS` lands in a lazy chunk (D53).
 */
@Component({
  selector: 'content-tech-logo',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: ` <ng-icon [svg]="logo()" size="100%" strokeWidth="1.5" /> `,
})
export class TechLogoComponent {
  // #region Properties
  /**
   * Property tech
   * @readonly
   *
   * @description
   * Catalogue key or alias whose logo is drawn.
   *
   * @type {InputSignal<string>}
   */
  public readonly tech: InputSignal<string> = input.required<string>();

  /**
   * Property logo
   * @readonly
   *
   * @description
   * SVG of the canonical entry, or a plain symbol for a name that the catalogue does not know.
   *
   * @type {Signal<string>}
   */
  protected readonly logo: Signal<string> = computed<string>((): string => {
    const key: string = techKey(this.tech());
    return (Object.hasOwn(TECH_LOGOS, key) ? TECH_LOGOS[key] : undefined) ?? UNKNOWN_TECH_LOGO;
  });
  // #endregion
}
