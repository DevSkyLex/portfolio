import {
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  type InputSignal,
  type InputSignalWithTransform,
  booleanAttribute,
} from '@angular/core';
import { RenderIdService } from '@vfortin/ui';
import type { LightSide } from '@internal/web-shell/lib/pages/components/lit-key/models/light-side.model';

/** Outlines of a key and of the face on top of it, in a box of 140 x 150. */
const OUTLINES = {
  body: 'M32 0H108C126 0 134 9 135 25L140 116C142 139 132 150 111 150H29C8 150-2 139 0 116L5 25C6 9 14 0 32 0Z',
  face: 'M33 3.5H107C122 3.5 127 11 127.8 25L131.6 103C132.6 121 126 128.5 109 128.5H31C14 128.5 7.4 121 8.4 103L12.2 25C13 11 18 3.5 33 3.5Z',
} as const;

/** Parts of the drawing that a definition of its own paints. */
type Paint = 'pool' | 'body' | 'face' | 'rim' | 'side' | 'sheen' | 'down' | 'blur';

/**
 * Component LitKeyComponent
 * @class LitKeyComponent
 *
 * @description
 * A key of the first screen (D59) for a page that must not need more than itself: a drawing that the server renders, with
 * neither script nor WebGL. The key that is `down` lights the page under it, and its neighbours by the side that faces it
 * (`light`), with the colour of the site. The keys are black in both themes, so the light keeps the lightness that a dark
 * ground asks for. Its content stands on its face, in units of its width (`cqw`). Decorative: the page says in words what
 * the key stands for. A group of keys isolates itself (`isolate`), for the light to stay under all of them.
 */
@Component({
  selector: 'app-lit-key',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'relative block [--light:var(--brand)] supports-[color:oklch(from_red_l_c_h)]:[--light:oklch(from_var(--brand)_max(l,0.72)_c_h)]',
    'aria-hidden': 'true',
    '[attr.data-down]': "down() ? '' : null",
    '[attr.data-light]': 'light()',
  },
  templateUrl: './lit-key.component.html',
})
export class LitKeyComponent {
  // #region Properties
  /** Whether the key is down. */
  public readonly down: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /** Side of the key that a neighbour lights; null for none. */
  public readonly light: InputSignal<LightSide | null> = input<LightSide | null>(null);

  protected readonly id: string = inject<RenderIdService>(RenderIdService).next('lit-key-');

  protected readonly outlines: typeof OUTLINES = OUTLINES;

  protected readonly paint: Readonly<Record<Paint, string>> = {
    pool: `url(#${this.id}-pool)`,
    body: `url(#${this.id}-body)`,
    face: `url(#${this.id}-face)`,
    rim: `url(#${this.id}-rim)`,
    side: `url(#${this.id}-side)`,
    sheen: `url(#${this.id}-sheen)`,
    down: `url(#${this.id}-down)`,
    blur: `url(#${this.id}-blur)`,
  };
  // #endregion
}
