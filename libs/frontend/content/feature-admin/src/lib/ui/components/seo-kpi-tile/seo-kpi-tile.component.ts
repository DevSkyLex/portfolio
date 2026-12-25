import {
  ChangeDetectionStrategy,
  Component,
  booleanAttribute,
  input,
  type InputSignal,
  type InputSignalWithTransform,
} from '@angular/core';
import { SEO_DELTA_TONE_CLASSES } from '@internal/content-web-feature-admin/lib/constants/seo-delta-tones.constants';
import type { SeoDelta } from '@internal/content-web-feature-admin/lib/models/seo-delta/seo-delta.interface';
import type { SeoFigure } from '@internal/content-web-feature-admin/lib/models/seo-figure/seo-figure.interface';

/**
 * Component SeoKpiTileComponent
 * @class SeoKpiTileComponent
 *
 * @description
 * Key figure of the « Tableau de bord »: its name, its value of the window and, beside it, its change
 * against the period before in the ink of its meaning for the site; screen readers also hear whether the
 * change is favourable, so the colour never carries it alone. Without a value, the figure's note says
 * why in words. It draws no ground: the tile of `content-seo-figure-list` or a selectable button of the overview
 * holds it, hence its inline elements only.
 */
@Component({
  selector: 'content-seo-kpi-tile',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'flex min-w-0 flex-col gap-2 p-5 transition-opacity duration-(--dur-pop) data-stale:opacity-50 motion-reduce:transition-none @max-[640px]:px-3 @max-[640px]:py-4',
    '[attr.data-stale]': 'stale() ? "" : null',
  },
  template: `
    <span class="flex items-center gap-2 text-sm/5 font-normal text-fg-muted">
      {{ figure().label }}
      <!-- The figure drawn by a chart, among those that choose it. -->
      <span
        class="hidden size-2 scale-0 rounded-full bg-brand transition-[scale] duration-(--dur-roll) ease-orbit in-[[aria-pressed=true]]:scale-100 in-[button]:block motion-reduce:transition-none"
        aria-hidden="true"
      ></span>
    </span>
    <span class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      @if (figure().value; as value) {
        <span
          class="font-display text-[2.25rem]/10 text-fg tabular-nums transition-colors duration-(--dur-pop) ease-orbit in-[[aria-pressed=false]:not(:hover)]:text-fg-faint motion-reduce:transition-none @max-[640px]:text-[1.75rem]/8"
          >{{ value }}</span
        >
        @if (figure().delta; as change) {
          <span class="text-sm/5 font-medium tabular-nums" [class]="toneClasses[change.tone]">
            {{ change.display }}
            @if (change.tone === 'good') {
              <span class="sr-only" i18n="@@admin.dashboard.kpi.favourable">(favorable)</span>
            } @else if (change.tone === 'bad') {
              <span class="sr-only" i18n="@@admin.dashboard.kpi.unfavourable">(défavorable)</span>
            }
          </span>
        }
      } @else {
        <span class="text-base/10 font-medium text-fg-muted">{{ figure().note }}</span>
      }
    </span>
  `,
})
export class SeoKpiTileComponent {
  // #region Properties
  /**
   * Property figure
   * @readonly
   *
   * @description
   * Figure shown.
   *
   * @type {InputSignal<SeoFigure>}
   */
  public readonly figure: InputSignal<SeoFigure> = input.required<SeoFigure>();

  /**
   * Property stale
   * @readonly
   *
   * @description
   * Whether another window is loading: the previous figure stays, dimmed.
   *
   * @type {InputSignalWithTransform<boolean, unknown>}
   */
  public readonly stale: InputSignalWithTransform<boolean, unknown> = input<boolean, unknown>(
    false,
    { transform: booleanAttribute },
  );

  /**
   * Property toneClasses
   * @readonly
   *
   * @description
   * Ink of the change by its tone.
   *
   * @type {Readonly<Record<SeoDelta['tone'], string>>}
   */
  protected readonly toneClasses: Readonly<Record<SeoDelta['tone'], string>> =
    SEO_DELTA_TONE_CLASSES;
  // #endregion
}
