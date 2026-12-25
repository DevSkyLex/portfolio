import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { ProfileIconComponent } from '@vfortin/ui';
import type { KeyLink } from '@internal/web-shell/lib/pages/maintenance-page/components/link-keys/models/key-link.interface';
import { LitKeyComponent } from '@internal/web-shell/lib/pages/components/lit-key/lit-key.component';
import type { LightSide } from '@internal/web-shell/lib/pages/components/lit-key/models/light-side.model';

/** Most keys on one line. */
const LINE: number = 4;

/** A link, on its key. */
interface Key {
  readonly link: KeyLink;
  readonly down: boolean;
  readonly light: LightSide | null;
}

/**
 * Component LinkKeysComponent
 * @class LinkKeysComponent
 *
 * @description
 * Links of the profile on keys of the first screen (D59), each with its name under it. The e-mail stands in the middle and
 * is down; the light goes to the key under the pointer, or that has the focus, and comes back with them.
 */
@Component({
  selector: 'app-link-keys',
  imports: [LitKeyComponent, ProfileIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul
      class="isolate grid grid-cols-[repeat(var(--line),minmax(0,8.75rem))] gap-x-5.5 gap-y-8 @min-[62.5rem]:justify-center"
      role="list"
      [style.--line]="line()"
      (pointerleave)="chosen.set(null)"
      (focusout)="chosen.set(null)"
    >
      @for (key of keys(); track key.link.href) {
        <li>
          <a
            class="flex flex-col items-center gap-6 rounded-xl text-[1rem]/6 font-medium text-fg outline-offset-4 @max-[48rem]:gap-4 @max-[48rem]:text-[0.9375rem]/6"
            [href]="key.link.href"
            (pointerenter)="chosen.set($index)"
            (focusin)="chosen.set($index)"
          >
            <app-lit-key class="w-full" [down]="key.down" [light]="key.light">
              <ui-profile-icon class="size-[42cqw]" [kind]="key.link.kind" />
            </app-lit-key>
            <span class="max-w-full wrap-anywhere">
              @if (key.link.kind === 'email') {
                <ng-container i18n="@@layout.menuEmail">E-mail</ng-container>
              } @else {
                {{ key.link.label }}
              }
            </span>
          </a>
        </li>
      }
    </ul>
  `,
})
export class LinkKeysComponent {
  // #region Properties
  /** Links of the profile, in its order. */
  public readonly links: InputSignal<readonly KeyLink[]> = input.required<readonly KeyLink[]>();

  /** Key under the pointer or that has the focus. */
  protected readonly chosen: WritableSignal<number | null> = signal<number | null>(null);

  /** Links in the order of the keys. */
  private readonly order: Signal<readonly KeyLink[]> = computed<readonly KeyLink[]>(
    (): readonly KeyLink[] => {
      const isEmail = (link: KeyLink): boolean => link.kind === 'email';
      const others: readonly KeyLink[] = this.links().filter(
        (link: KeyLink): boolean => !isEmail(link),
      );
      const middle: number = Math.floor(Math.min(others.length, LINE) / 2);
      return [...others.slice(0, middle), ...this.links().filter(isEmail), ...others.slice(middle)];
    },
  );

  /** Keys on a line. */
  protected readonly line: Signal<number> = computed<number>((): number =>
    this.order().length > LINE ? LINE - 1 : this.order().length,
  );

  protected readonly keys: Signal<readonly Key[]> = computed<readonly Key[]>((): readonly Key[] => {
    const order: readonly KeyLink[] = this.order();
    const email: number = order.findIndex((link: KeyLink): boolean => link.kind === 'email');
    const down: number = this.chosen() ?? Math.max(email, 0);
    const row = (index: number): number => Math.floor(index / this.line());
    return order.map((link: KeyLink, index: number): Key => {
      const beside: boolean = Math.abs(index - down) === 1 && row(index) === row(down);
      return {
        link,
        down: index === down,
        light: beside ? (index < down ? 'right' : 'left') : null,
      };
    });
  });
  // #endregion
}
