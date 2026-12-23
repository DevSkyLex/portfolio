import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { bootstrapGithub, bootstrapLinkedin } from '@ng-icons/bootstrap-icons';
import { NgIcon } from '@ng-icons/core';
import { lucideGlobe, lucideMail } from '@ng-icons/lucide';
import { MALT_ICON } from '@internal/ui/lib/profile-icon/constants/malt-icon.constants';

/** Icon of each kind of link. */
const PROFILE_ICONS: Readonly<Record<string, string>> = {
  email: lucideMail,
  github: bootstrapGithub,
  linkedin: bootstrapLinkedin,
  malt: MALT_ICON,
  website: lucideGlobe,
};

/**
 * Component ProfileIconComponent
 * @class ProfileIconComponent
 *
 * @description
 * Decorative icon of a profile or contact link, sized by its host class. The link beside it carries the
 * name; an unknown kind renders nothing.
 */
@Component({
  selector: 'ui-profile-icon',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true', 'data-slot': 'profile-icon' },
  template: `
    @if (icon(); as svg) {
      <ng-icon [svg]="svg" size="100%" strokeWidth="1.75" />
    }
  `,
})
export class ProfileIconComponent {
  // #region Properties
  /**
   * Property kind
   * @readonly
   *
   * @description
   * Kind of the link, as the content service names it.
   *
   * @type {InputSignal<string>}
   */
  public readonly kind: InputSignal<string> = input.required<string>();

  /**
   * Property icon
   * @readonly
   *
   * @description
   * Markup of the icon, or `undefined` for an unknown kind.
   *
   * @type {Signal<string | undefined>}
   */
  protected readonly icon: Signal<string | undefined> = computed<string | undefined>(
    (): string | undefined => PROFILE_ICONS[this.kind()],
  );
  // #endregion
}
