import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  input,
  signal,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { MotionService } from '@vfortin/ui';
import type { StackLayers } from '@internal/content-web-ui/lib/stack-layers/models/stack-layers/stack-layers.interface';
import { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';
import { techDefinition } from '@internal/content-web-ui/lib/tech/utils/tech-definition/tech-definition.utils';

/** Part of the drawing in sight from which its sheets come apart. */
const SEEN: number = 0.35;

/**
 * Component StackLayersComponent
 * @class StackLayersComponent
 *
 * @description
 * What fullstack means, in three sheets: an interface, its API and its database, crossed by one line that
 * goes from a button of the screen to a row of the table (D59). What the request touches, and nothing else, takes
 * the colour of the logo (`--brand`), the one of the key left down on the first screen. The interface is drawn, never the capture
 * of a project: projects are shown for themselves, not as decoration. No word stands on the drawing or
 * around it: the text of the section is read in one place, and the drawing says its layers in its
 * accessible name.
 *
 * In the browser the sheets come apart the first time they are seen, then a request goes round: the button is pushed,
 * the API works, the row is found, and the answer goes back up to fill the cards. It rests off screen, and does not exist
 * for a reader who wants less motion, on the device or on the site (`MotionService`): the drawing of the server is whole.
 *
 * Geometry: a sheet is 1000 x 520 units with corners of 20, turned by -45 degrees then flattened by half,
 * which is `matrix(.7071, -.35355, .7071, .35355, 0, 0)`; the sheets are 300 units apart and 10 thick in a
 * viewBox of 1077 x 1150. The logo of the API is HTML laid on the drawing with the same matrix: its
 * percentages come from that viewBox.
 */
@Component({
  selector: 'content-stack-layers',
  imports: [TechIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stack-layers.component.html',
  /* Tailwind has no class for the steps of one round, that every part shares: a hundredth lasts 68 ms. */
  styles: `
    .motion {
      display: none;
    }

    @media screen and (prefers-reduced-motion: no-preference) {
      .sheet,
      .wire {
        transition: transform 1s cubic-bezier(0.22, 1, 0.36, 1);
      }
      /* Gathered around the API, 190 units closer; the lower line shortens with its sheet. */
      :host(.gathered) .face {
        transform: translateY(190px);
      }
      :host(.gathered) .table {
        transform: translateY(-190px);
      }
      :host(.gathered) .wire {
        transform: scaleY(0.3667);
      }
      .wire {
        transform-origin: 0 669.9px;
      }
      /* Laid over the svg, the logo would show on the interface that covers its tile. */
      .logo {
        transition: opacity 0.3s 0.2s;
      }
      :host(.gathered) .logo {
        opacity: 0;
      }
      .cells {
        transition: opacity 1s;
      }

      :host(.live) {
        .motion {
          display: inline;
        }
        .motion,
        .sheet,
        .logo,
        .button {
          animation: 6.8s linear 0.9s infinite both;
          animation-play-state: var(--play);
        }
        .pulse,
        .read,
        .answer {
          stroke-linecap: round;
        }
        .pulse {
          stroke: color-mix(in oklab, var(--brand) 55%, var(--fg));
          stroke-width: 7px;
          stroke-dasharray: 34 200;
        }
        .ask {
          animation-name: ask;
        }
        .in {
          animation-name: in;
        }
        .out {
          animation-name: out;
        }
        .down {
          animation-name: down;
        }
        .button {
          transform-origin: 740px 260px;
          animation-name: push;
        }
        .ring {
          stroke: var(--brand);
          stroke-width: 5px;
          transform-origin: 740px 260px;
          animation-name: ring;
        }
        .work {
          fill: var(--brand);
          animation-name: work;
        }
        .found {
          fill: color-mix(in srgb, var(--brand) 22%, transparent);
          transform-origin: 380px 0;
          animation-name: found;
        }
        .cells {
          opacity: 0.4;
        }
        .read {
          stroke: var(--brand);
          stroke-width: 9px;
          stroke-dasharray: 180 400;
          animation-name: read;
        }
        .answer {
          stroke: var(--fg);
          stroke-width: 9px;
          stroke-dasharray: 150 400;
          animation-name: answer;
        }
        .rest {
          stroke: var(--fg-muted);
        }
        /* A sheet gives way under what reaches it, like a key. */
        .sheet {
          --dip: 6px;
        }
        .api,
        .logo {
          animation-name: dip-api;
        }
        .logo {
          --dip: 6.7%;
        }
        .table {
          animation-name: dip-table;
        }
        .face {
          animation-name: dip-face;
        }
      }
    }

    @keyframes push {
      0%,
      7%,
      100% {
        transform: none;
      }
      3% {
        transform: scale(0.9);
      }
    }
    @keyframes ring {
      0%,
      3% {
        transform: none;
        opacity: 0;
      }
      4% {
        opacity: 0.9;
      }
      14%,
      100% {
        transform: scale(1.24, 1.8);
        opacity: 0;
      }
    }
    /* Each line carries the request one way, then the answer the other way. */
    @keyframes ask {
      0%,
      4% {
        stroke-dashoffset: 34;
        opacity: 0;
      }
      4.1% {
        opacity: 1;
      }
      11% {
        stroke-dashoffset: -100;
        opacity: 1;
      }
      11.1%,
      64% {
        stroke-dashoffset: -100;
        opacity: 0;
      }
      64.1% {
        opacity: 1;
      }
      71% {
        stroke-dashoffset: 34;
        opacity: 1;
      }
      71.1%,
      100% {
        stroke-dashoffset: 34;
        opacity: 0;
      }
    }
    @keyframes in {
      0%,
      10% {
        stroke-dashoffset: 34;
        opacity: 0;
      }
      10.1% {
        opacity: 1;
      }
      15% {
        stroke-dashoffset: -100;
        opacity: 1;
      }
      15.1%,
      60% {
        stroke-dashoffset: -100;
        opacity: 0;
      }
      60.1% {
        opacity: 1;
      }
      65% {
        stroke-dashoffset: 34;
        opacity: 1;
      }
      65.1%,
      100% {
        stroke-dashoffset: 34;
        opacity: 0;
      }
    }
    @keyframes out {
      0%,
      21% {
        stroke-dashoffset: 34;
        opacity: 0;
      }
      21.1% {
        opacity: 1;
      }
      26% {
        stroke-dashoffset: -100;
        opacity: 1;
      }
      26.1%,
      52% {
        stroke-dashoffset: -100;
        opacity: 0;
      }
      52.1% {
        opacity: 1;
      }
      57% {
        stroke-dashoffset: 34;
        opacity: 1;
      }
      57.1%,
      100% {
        stroke-dashoffset: 34;
        opacity: 0;
      }
    }
    @keyframes down {
      0%,
      24% {
        stroke-dashoffset: 34;
        opacity: 0;
      }
      24.1% {
        opacity: 1;
      }
      32% {
        stroke-dashoffset: -100;
        opacity: 1;
      }
      32.1%,
      46% {
        stroke-dashoffset: -100;
        opacity: 0;
      }
      46.1% {
        opacity: 1;
      }
      54% {
        stroke-dashoffset: 34;
        opacity: 1;
      }
      54.1%,
      100% {
        stroke-dashoffset: 34;
        opacity: 0;
      }
    }
    @keyframes work {
      0%,
      14%,
      25%,
      56%,
      66%,
      100% {
        opacity: 0;
      }
      17%,
      59% {
        opacity: 0.42;
      }
    }
    @keyframes found {
      0%,
      31% {
        transform: scaleX(0);
        opacity: 1;
        animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
      }
      41%,
      90% {
        transform: none;
        opacity: 1;
      }
      100% {
        transform: none;
        opacity: 0;
      }
    }
    @keyframes read {
      0%,
      33% {
        stroke-dashoffset: 180;
        opacity: 0;
      }
      33.1% {
        opacity: 1;
      }
      43%,
      90% {
        stroke-dashoffset: 0;
        opacity: 1;
      }
      100% {
        stroke-dashoffset: 0;
        opacity: 0;
      }
    }
    @keyframes answer {
      0%,
      71% {
        stroke-dashoffset: 150;
        opacity: 0;
      }
      71.1% {
        opacity: 1;
      }
      81%,
      90% {
        stroke-dashoffset: 0;
        opacity: 1;
      }
      100% {
        stroke-dashoffset: 0;
        opacity: 0;
      }
    }
    @keyframes dip-api {
      0%,
      14%,
      21%,
      56%,
      63%,
      100% {
        translate: 0;
      }
      16.5%,
      58.5% {
        translate: 0 var(--dip);
      }
    }
    @keyframes dip-table {
      0%,
      31%,
      38%,
      100% {
        translate: 0;
      }
      33.5% {
        translate: 0 var(--dip);
      }
    }
    @keyframes dip-face {
      0%,
      70%,
      77%,
      100% {
        translate: 0;
      }
      72.5% {
        translate: 0 var(--dip);
      }
    }
  `,
  host: {
    class: 'relative block min-w-0',
    '[class.gathered]': 'gathered() && !motion.less()',
    '[class.live]': 'live() && !motion.less()',
    '[style.--play]': "visible() ? 'running' : 'paused'",
  },
})
export class StackLayersComponent {
  // #region Properties
  public readonly layers: InputSignal<StackLayers> = input.required<StackLayers>();

  /** What the drawing shows, for a reader who does not see it. */
  protected readonly label: Signal<string> = computed<string>((): string => {
    const { face, api, database }: StackLayers = this.layers();
    return $localize`:@@about.layers:Une application en trois couches\u00a0: interface ${techDefinition(face).label}:interface:, API ${techDefinition(api).label}:api:, base de données ${techDefinition(database).label}:database:`;
  });

  /** Whether the sheets wait close to each other, out of sight, to come apart when they are seen. */
  protected readonly gathered: WritableSignal<boolean> = signal<boolean>(false);

  /** Whether a request goes round. */
  protected readonly live: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly visible: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly motion: MotionService = inject<MotionService>(MotionService);

  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  // #endregion

  // #region Constructor
  public constructor() {
    const destroyed: DestroyRef = inject<DestroyRef>(DestroyRef);
    afterNextRender((): void => {
      if (typeof IntersectionObserver === 'undefined') return;
      const see: IntersectionObserver = new IntersectionObserver(
        (entries: IntersectionObserverEntry[]): void => {
          const last: IntersectionObserverEntry | undefined = entries.at(-1);
          if (last) this.show(last);
        },
        { threshold: [0, SEEN] },
      );
      see.observe(this.host);
      destroyed.onDestroy((): void => see.disconnect());
    });
  }
  // #endregion

  // #region Methods
  /** Gathers the sheets while nobody sees them, and starts the round once they are in sight. */
  private show({ isIntersecting, intersectionRatio }: IntersectionObserverEntry): void {
    this.visible.set(isIntersecting);
    if (this.live()) return;
    if (!isIntersecting) this.gathered.set(true);
    else if (intersectionRatio >= SEEN) {
      this.gathered.set(false);
      this.live.set(true);
    }
  }
  // #endregion
}
