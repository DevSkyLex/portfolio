import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { TechLogoComponent } from '@internal/content-web-ui/lib/tech/components/tech-logo/tech-logo.component';
import { TECHS } from '@internal/content-web-ui/lib/tech/constants/techs.constants';
import { techKey } from '@internal/content-web-ui/lib/tech/utils/tech-key/tech-key.utils';

/**
 * Class TechIconComponent
 * @class TechIconComponent
 *
 * @description
 * Renders a monochrome decorative technology logo; the adjacent tag supplies its accessible name.
 * The logos sit in a deferred chunk (D53): server-rendered pages keep the drawing from the HTML and
 * never load it (`hydrate never`, the logo is static and decorative); views rendered in the browser
 * load it at once (`on immediate`). The icon keeps its place while the logo loads, so that the names
 * beside it do not wrap again; a technology without a logo takes no room.
 */
@Component({
  selector: 'content-tech-icon',
  imports: [TechLogoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'shrink-0', '[class]': 'display()', 'aria-hidden': 'true' },
  template: `
    @defer (on immediate; hydrate never) {
      <content-tech-logo [tech]="tech()" />
    }
  `,
})
export class TechIconComponent {
  // #region Properties
  /**
   * Property tech
   * @readonly
   *
   * @description
   * Catalogue key or alias used to resolve the logo displayed by this component.
   *
   * @type {InputSignal<string>}
   */
  public readonly tech: InputSignal<string> = input.required<string>();

  /** Known without the logos, which load apart. */
  protected readonly display: Signal<string> = computed<string>((): string =>
    Object.hasOwn(TECHS, techKey(this.tech())) ? 'inline-flex' : 'hidden',
  );
  // #endregion
}
