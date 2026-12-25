import { ChangeDetectionStrategy, Component, input, type InputSignal } from '@angular/core';
import { RouterLink, type Params } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowLeft } from '@ng-icons/lucide';

/**
 * Component BackLinkComponent
 * @class BackLinkComponent
 *
 * @description
 * Way back to the collection a page belongs to, above its title.
 */
@Component({
  selector: 'content-back-link',
  imports: [NgIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex' },
  template: `
    <a
      class="inline-flex min-h-11 items-center gap-2 text-control text-fg-muted transition-colors hover:text-fg"
      [routerLink]="link()"
      [queryParams]="queryParams()"
    >
      <ng-icon [svg]="icon" size="16" strokeWidth="1.75" aria-hidden="true" />
      {{ label() }}
    </a>
  `,
})
export class BackLinkComponent {
  // #region Properties
  public readonly link: InputSignal<string> = input.required<string>();

  public readonly queryParams: InputSignal<Params | null> = input<Params | null>(null);

  public readonly label: InputSignal<string> = input.required<string>();

  protected readonly icon: typeof lucideArrowLeft = lucideArrowLeft;
  // #endregion
}
