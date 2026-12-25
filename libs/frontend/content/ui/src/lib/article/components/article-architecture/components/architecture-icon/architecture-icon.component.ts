import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { GENERIC_ICONS } from '@internal/content-web-ui/lib/article/components/article-architecture/components/architecture-icon/constants/generic-icons.constants';
import { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';
import { hasTechLogo } from '@internal/content-web-ui/lib/tech/utils/has-tech-logo/has-tech-logo.utils';

/**
 * Component ArchitectureIconComponent
 * @class ArchitectureIconComponent
 *
 * @description
 * Decorative icon of a card or a group: a generic icon, or the logo of a technology. Its consumer sets
 * its size; a name that has no drawing takes no room.
 */
@Component({
  selector: 'content-architecture-icon',
  imports: [NgIcon, TechIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'shrink-0', '[class]': "drawn() ? 'flex' : 'hidden'", 'aria-hidden': 'true' },
  template: `
    @if (generic(); as svg) {
      <ng-icon [svg]="svg" size="100%" strokeWidth="1.75" />
    } @else if (drawn()) {
      <content-tech-icon class="size-full" [tech]="icon()" />
    }
  `,
})
export class ArchitectureIconComponent {
  /** Name written by the author: generic, or a technology key. */
  public readonly icon: InputSignal<string> = input.required<string>();

  protected readonly generic: Signal<string | null> = computed(
    (): string | null => GENERIC_ICONS.get(this.icon().toLowerCase()) ?? null,
  );
  protected readonly drawn: Signal<boolean> = computed(
    (): boolean => this.generic() !== null || hasTechLogo(this.icon()),
  );
}
