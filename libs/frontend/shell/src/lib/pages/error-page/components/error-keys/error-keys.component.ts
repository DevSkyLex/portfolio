import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import { LitKeyComponent } from '@internal/web-shell/lib/pages/components/lit-key/lit-key.component';
import type { LightSide } from '@internal/web-shell/lib/pages/components/lit-key/models/light-side.model';
import type { ErrorCode } from '@internal/web-shell/lib/pages/error-page/models/error-code.model';

/** A digit of the code, on its key. */
interface Key {
  readonly digit: string;
  /** Side of the light, that the key in the middle gives; none on that one, which is down. */
  readonly light: LightSide | null;
}

/** Side that the key in the middle lights on each key. */
const LIGHTS: readonly (LightSide | null)[] = ['right', null, 'left'];

/**
 * Component ErrorKeysComponent
 * @class ErrorKeysComponent
 *
 * @description
 * The three digits of an error code on three keys of the first screen (D59): the one in the middle is down and lights
 * the others with the colour of the site. Decorative: the title of the page says the code.
 */
@Component({
  selector: 'app-error-keys',
  imports: [LitKeyComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'isolate grid grid-cols-3 gap-[4.74%] p-[3.97%]',
    'aria-hidden': 'true',
  },
  template: `
    @for (key of keys(); track $index) {
      <app-lit-key [down]="!key.light" [light]="key.light">
        <span class="font-display text-[55.7cqw]/none font-semibold">{{ key.digit }}</span>
      </app-lit-key>
    }
  `,
})
export class ErrorKeysComponent {
  // #region Properties
  public readonly code: InputSignal<ErrorCode> = input.required<ErrorCode>();

  protected readonly keys: Signal<readonly Key[]> = computed<readonly Key[]>((): readonly Key[] =>
    [...this.code()].map((digit: string, index: number): Key => ({
      digit,
      light: LIGHTS[index] ?? null,
    })),
  );
  // #endregion
}
