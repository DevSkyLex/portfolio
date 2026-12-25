import {
  type InputSignal,
  type OutputEmitterRef,
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { SwitchDirective } from '@vfortin/ui';

/**
 * Component SettingSwitchComponent
 * @class SettingSwitchComponent
 *
 * @description
 * One setting of the accessibility panel that is on or off: its name, what it does, its switch. What the device already
 * asks for shows on, and cannot be taken back here.
 */
@Component({
  selector: 'app-setting-switch',
  imports: [SwitchDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-start justify-between gap-4' },
  template: `
    <div class="flex min-w-0 flex-col gap-0.5">
      <label
        class="cursor-pointer text-[0.9375rem]/[1.375rem] font-medium text-fg"
        [for]="'setting-' + name()"
      >
        {{ label() }}
      </label>
      <p class="text-[0.8125rem]/5 text-balance text-fg-muted" [id]="'setting-' + name() + '-help'">
        @if (device()) {
          <ng-container i18n="@@accessibility.byDevice"
            >Votre appareil le demande déjà.</ng-container
          >
        } @else {
          {{ help() }}
        }
      </p>
    </div>
    <button
      class="mt-0.5"
      uiSwitch
      [id]="'setting-' + name()"
      [attr.aria-label]="label()"
      [attr.aria-describedby]="'setting-' + name() + '-help'"
      [checked]="checked() || device()"
      [disabled]="device()"
      (checkedChange)="checkedChange.emit($event)"
    ></button>
  `,
})
export class SettingSwitchComponent {
  // #region Properties
  /** Names the elements of the switch: one per panel. */
  public readonly name: InputSignal<string> = input.required<string>();

  public readonly label: InputSignal<string> = input.required<string>();

  /** What the setting does, in a few words. */
  public readonly help: InputSignal<string> = input.required<string>();

  public readonly checked: InputSignal<boolean> = input.required<boolean>();

  /** Whether the device asks for it, whatever the reader chose here. */
  public readonly device: InputSignal<boolean> = input<boolean>(false);

  public readonly checkedChange: OutputEmitterRef<boolean> = output<boolean>();
  // #endregion
}
