import {
  type InputSignal,
  type Signal,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowLeft } from '@ng-icons/lucide';
import { cn } from '@internal/ui/lib/class-names/class-names.utils';

/**
 * Component PageHeaderBackComponent
 * @class PageHeaderBackComponent
 *
 * @description
 * Link of a `ui-page-header` to the parent list, set on the page's own `<a routerLink>`: the name of
 * the list in muted text, before the chevron the header draws. Below a 640 px page container it shows
 * a left arrow only; its text stays the accessible name.
 */
@Component({
  // eslint-disable-next-line -- component-selector: keeps the native link and its routerLink
  selector: 'a[uiPageHeaderBack]',
  imports: [NgIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'classes()', 'data-slot': 'page-header-back' },
  template: `
    <!-- An icon's own display wins over a utility: the box around it shows and hides it. -->
    <span class="hidden @max-[640px]:flex" data-slot="page-header-back-arrow" aria-hidden="true"
      ><ng-icon class="rtl:-scale-x-100" [svg]="icons.back" size="16"
    /></span>
    <span class="truncate @max-[640px]:sr-only"><ng-content /></span>
  `,
})
export class PageHeaderBackComponent {
  // #region Properties
  /**
   * Property class
   * @readonly
   *
   * @description
   * Additional classes merged with the link.
   *
   * @type {InputSignal<string>}
   */
  public readonly class: InputSignal<string> = input<string>('');

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Lucide glyph standing for the text on a narrow page.
   *
   * @type {{ readonly back: typeof lucideArrowLeft }}
   */
  protected readonly icons: { readonly back: typeof lucideArrowLeft } = {
    back: lucideArrowLeft,
  } as const;

  /**
   * Property classes
   * @readonly
   *
   * @description
   * 28 px pointer target whose negative margins cancel its padding, so that the text and the arrow keep
   * the spacing of the bar; a 32 px square (40 px on touch) once it only shows the arrow.
   *
   * @type {Signal<string>}
   */
  protected readonly classes: Signal<string> = computed<string>((): string =>
    cn(
      'relative -mx-1.5 inline-flex h-7 max-w-48 shrink-0 items-center rounded-sm px-1.5 text-[13px]/5 font-medium text-fg-muted',
      'outline-2 outline-transparent transition-colors duration-(--dur-pop) ease-orbit hover:bg-surface-hover hover:text-fg focus-visible:outline-accent/55 motion-reduce:transition-none',
      '@max-[640px]:-mx-2 @max-[640px]:size-8 @max-[640px]:justify-center @max-[640px]:px-0 @max-[640px]:pointer-coarse:-mx-3 @max-[640px]:pointer-coarse:size-10',
      // The square of a touch screen reaches the title and the edge of the window: its ring stays inside.
      '@max-[640px]:pointer-coarse:rounded-lg @max-[640px]:pointer-coarse:-outline-offset-4',
      this.class(),
    ),
  );
  // #endregion
}
