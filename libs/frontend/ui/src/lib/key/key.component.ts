import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';
import {
  keyFaceVariants,
  keyVariants,
  type KeySize,
} from '@internal/ui/lib/key/constants/key.variants';

/** Side of the icon of each key, in pixels. */
const ICON_SIZES: Readonly<Record<KeySize, string>> = { sm: '16', md: '20', lg: '26' };

/**
 * Component KeyComponent
 * @class KeyComponent
 *
 * @description
 * A key of the first screen (D59) with an icon on its face, in the colour of the site. Decorative: the text beside it says
 * what it stands for. Without an icon it is an empty key, that an icon laid over it completes.
 */
@Component({
  selector: 'ui-key',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', 'data-slot': 'key', 'aria-hidden': 'true' },
  template: `
    <span [class]="face()">
      @if (icon(); as glyph) {
        <ng-icon [svg]="glyph" [size]="side()" strokeWidth="2.5" />
      }
    </span>
  `,
})
export class KeyComponent {
  // #region Properties
  /** Icon of the face; none for an empty key. */
  public readonly icon: InputSignal<string | null> = input<string | null>(null);

  /** Width of the key. */
  public readonly size: InputSignal<KeySize> = input<KeySize>('md');

  /** Classes added to the key. */
  public readonly class: InputSignal<string> = input<string>('');

  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(keyVariants({ size: this.size() }), this.class()),
  );

  protected readonly face: Signal<string> = computed<string>((): string =>
    keyFaceVariants({ size: this.size() }),
  );

  protected readonly side: Signal<string> = computed<string>((): string => ICON_SIZES[this.size()]);
  // #endregion
}
