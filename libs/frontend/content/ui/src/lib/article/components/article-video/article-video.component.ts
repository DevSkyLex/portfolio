import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  inject,
  Injector,
  input,
  signal,
  viewChild,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideMaximize,
  lucideMinimize,
  lucidePause,
  lucidePlay,
  lucideVolume1,
  lucideVolume2,
  lucideVolumeX,
} from '@ng-icons/lucide';
import type { ProjectVideo } from '@vfortin/content-web-model';
import { ButtonDirective, followEdgeLight, SpinnerComponent } from '@vfortin/ui';
import { mediaTime } from '@internal/content-web-ui/lib/article/components/article-video/utils/media-time/media-time.utils';

/**
 * Time of the frame that a video shows before it plays, in seconds: a recording often opens on a title or a dark
 * transition. A shorter video shows its last frame.
 */
const PREVIEW_TIME: number = 3;

/** Jump of an arrow key, in seconds. */
const STEP: number = 5;

/** Time without a move of the pointer after which the controls of a playing video leave it alone, in milliseconds. */
const REST: number = 2600;

/** Time without a change after which a volume is the one that the reader stays at, in milliseconds. */
const SETTLED: number = 1000;

/** What only some browsers say of a video: whether it has a sound track, and the full screen of an iPhone. */
interface BrowserVideo extends HTMLVideoElement {
  readonly mozHasAudio?: boolean;
  readonly webkitAudioDecodedByteCount?: number;
  readonly audioTracks?: { readonly length: number };
  readonly webkitEnterFullscreen?: () => void;
}

/**
 * Component ArticleVideoComponent
 * @class ArticleVideoComponent
 *
 * @description
 * Player of a video of an article (D57): played on demand, without sound until the reader asks for it, and looped. At rest
 * it shows one frame and a key of the first screen; then a bar with the line of time, the sound of a video that has one,
 * its volume and the full screen, which leaves the picture alone while it plays under a still pointer. The controls are those of
 * the dark theme on every page, since they stand on the picture. Without scripts the browser shows its own controls.
 *
 * Keys, from any of its controls: the space bar or K plays and pauses, the arrows move by 5 s, M is the sound and F the
 * full screen. On the slider of the volume the arrows change it.
 */
@Component({
  selector: 'content-article-video',
  imports: [ButtonDirective, NgIcon, SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './article-video.component.html',
  host: {
    role: 'group',
    // Takes the focus of a press on the picture, and with it the keys.
    tabindex: '-1',
    'data-theme': 'dark',
    class:
      'group/player @container relative isolate block overflow-clip rounded-2xl bg-surface-raised text-fg outline-none [--straighten-corner:var(--radius-2xl)] [&:fullscreen]:rounded-none [&:fullscreen]:bg-surface-sunk',
    '[attr.aria-label]': 'labels.player',
    '(document:fullscreenchange)': 'onFullChange()',
    '(focusin)': 'onFocus($event.target)',
    '(focusout)': 'onBlur()',
    '(keydown)': 'onKey($event)',
  },
})
export class ArticleVideoComponent {
  // #region Properties
  public readonly video: InputSignal<ProjectVideo> = input.required<ProjectVideo>();

  protected readonly previewFragment: string = `#t=${PREVIEW_TIME}`;

  protected readonly icons: Readonly<
    Record<'play' | 'pause' | 'sound' | 'low' | 'muted' | 'expand' | 'reduce', string>
  > = {
    play: lucidePlay,
    pause: lucidePause,
    sound: lucideVolume2,
    low: lucideVolume1,
    muted: lucideVolumeX,
    expand: lucideMaximize,
    reduce: lucideMinimize,
  };

  protected readonly labels: Readonly<
    Record<
      'player' | 'play' | 'pause' | 'position' | 'mute' | 'unmute' | 'volume' | 'expand' | 'reduce',
      string
    >
  > = {
    player: $localize`:@@article.video.player:Lecteur vidéo`,
    play: $localize`:@@article.video.play:Lecture`,
    pause: $localize`:@@article.video.pause:Pause`,
    position: $localize`:@@article.video.position:Position dans la vidéo`,
    mute: $localize`:@@article.video.mute:Couper le son`,
    unmute: $localize`:@@article.video.unmute:Activer le son`,
    volume: $localize`:@@article.video.volume:Volume`,
    expand: $localize`:@@article.video.expand:Plein écran`,
    reduce: $localize`:@@article.video.reduce:Quitter le plein écran`,
  };

  /** The line of time and the one of the volume: a line and a thumb drawn under a range input that nobody sees. */
  protected readonly slider: Readonly<Record<'input' | 'track' | 'thumb', string>> = {
    input:
      'peer absolute inset-y-0 -left-2 z-1 m-0 h-full w-[calc(100%+1rem)] cursor-pointer touch-none appearance-none opacity-0 [&::-moz-range-thumb]:size-4 [&::-moz-range-thumb]:border-0 [&::-webkit-slider-thumb]:size-4 [&::-webkit-slider-thumb]:appearance-none',
    track:
      'absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-clip rounded-full bg-fg/25 transition-[height] duration-(--dur-pop) ease-orbit group-hover/line:h-1.5 motion-reduce:transition-none forced-colors:border',
    thumb:
      'absolute top-1/2 size-3 -translate-1/2 rounded-full bg-fg outline-offset-3 peer-focus-visible:outline-2 peer-focus-visible:outline-accent in-data-[contrast=more]:peer-focus-visible:outline-3 in-data-[focus=strong]:peer-focus-visible:outline-3 forced-colors:border',
  };

  /** Whether the scripts run: the controls of the browser then leave their place. */
  protected readonly ready: WritableSignal<boolean> = signal<boolean>(false);

  /** Whether the reader has played it once. */
  protected readonly started: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly playing: WritableSignal<boolean> = signal<boolean>(false);

  /** Whether it waits for its data. */
  protected readonly stalled: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly failed: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly muted: WritableSignal<boolean> = signal<boolean>(true);

  /** Volume from 0 to 1, which a video keeps while its sound is off. */
  protected readonly volume: WritableSignal<number> = signal<number>(1);

  /** What the slider of the volume shows, from 0 to 100. */
  protected readonly level: Signal<number> = computed<number>((): number =>
    this.muted() ? 0 : Math.round(this.volume() * 100),
  );

  /** Whether the page may change the volume: an iPhone leaves it to its buttons. */
  protected readonly adjustable: WritableSignal<boolean> = signal<boolean>(false);

  /** Whether it has a sound track, known once it plays in some browsers. */
  protected readonly audible: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly expandable: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly full: WritableSignal<boolean> = signal<boolean>(false);

  /** Whether the reader has left the controls alone for a while. */
  protected readonly idle: WritableSignal<boolean> = signal<boolean>(false);

  protected readonly time: WritableSignal<number> = signal<number>(0);

  protected readonly duration: WritableSignal<number> = signal<number>(0);

  /** Share of the video that is loaded, from the time that shows. */
  protected readonly buffered: WritableSignal<number> = signal<number>(0);

  /** Time under the pointer on the line, and its place from 0 to 1. */
  protected readonly pointed: WritableSignal<{
    readonly place: number;
    readonly text: string;
  } | null> = signal<{ readonly place: number; readonly text: string } | null>(null);

  protected readonly played: Signal<number> = computed<number>((): number =>
    this.duration() ? Math.min(1, this.time() / this.duration()) : 0,
  );

  protected readonly clock: Signal<string> = computed<string>((): string => mediaTime(this.time()));

  protected readonly length: Signal<string> = computed<string>((): string =>
    mediaTime(this.duration()),
  );

  protected readonly position: Signal<string> = computed<string>(
    (): string =>
      $localize`:@@article.video.time:${this.clock()}:time: sur ${this.length()}:length:`,
  );

  /** Last volume that the reader stayed at: the sound comes back to it once the slider was down to nothing. */
  private loud: number = 1;

  /** Whether a finger went down on hidden controls: it has no hover to bring them back. */
  private asleep: boolean = false;

  /**
   * Whether the keyboard brought the focus into the player. Read when the focus comes: some browsers show the ring of a
   * button that the mouse had pressed at the next key.
   */
  private keyboard: boolean = false;

  /** Whether it was started before it knew its frame at rest, which it would then jump to. */
  private early: boolean = false;

  private readonly media: Signal<ElementRef<HTMLVideoElement>> =
    viewChild.required<ElementRef<HTMLVideoElement>>('media');

  private readonly line: Signal<ElementRef<HTMLElement> | undefined> =
    viewChild<ElementRef<HTMLElement>>('line');

  private readonly bar: Signal<ElementRef<HTMLElement> | undefined> =
    viewChild<ElementRef<HTMLElement>>('bar');

  private readonly volumeSlider: Signal<ElementRef<HTMLInputElement> | undefined> =
    viewChild<ElementRef<HTMLInputElement>>('volumeSlider');

  private readonly host: HTMLElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  private readonly document: Document = inject<Document>(DOCUMENT);

  private readonly injector: Injector = inject<Injector>(Injector);

  private timer: ReturnType<typeof setTimeout> | undefined;

  private settling: ReturnType<typeof setTimeout> | undefined;
  // #endregion

  // #region Constructor
  public constructor() {
    followEdgeLight(this.host, (): HTMLElement => this.host);
    // The reader may have used it with the controls of the browser before the scripts ran.
    const served: HTMLVideoElement | null = this.host.querySelector('video');
    if (served) {
      this.volume.set(served.volume);
      this.loud = served.volume || this.loud;
      if (!served.paused) this.muted.set(served.muted || !served.volume);
    }
    afterNextRender((): void => {
      const media: BrowserVideo = this.media().nativeElement;
      this.expandable.set(
        this.document.fullscreenEnabled || typeof media.webkitEnterFullscreen === 'function',
      );
      // An iPhone takes the value, then drops it a moment later.
      const probe: HTMLVideoElement = this.document.createElement('video');
      probe.volume = 0.5;
      setTimeout((): void => this.adjustable.set(probe.volume === 0.5));
      // Its events may have come before the scripts; a video that was just created has no file yet either.
      if (served) this.failed.set(!!media.error || media.networkState === media.NETWORK_NO_SOURCE);
      this.ready.set(true);
      // Not in the template: each move of the pointer would check the page again, and a press on the controls of the browser
      // would be played again here.
      for (const type of ['pointerdown', 'pointermove', 'pointerleave'] as const)
        this.host.addEventListener(type, (event: PointerEvent): void => this.onPointer(event));
      media.addEventListener('click', (): void => this.press());
      media.addEventListener('dblclick', (): void => this.toggleFull());
      if (!media.paused) {
        this.started.set(true);
        this.onPlay();
      }
      this.measure();
    });
    inject<DestroyRef>(DestroyRef).onDestroy((): void => {
      clearTimeout(this.timer);
      clearTimeout(this.settling);
    });
  }
  // #endregion

  // #region Methods
  protected toggle(): void {
    const media: HTMLVideoElement = this.media().nativeElement;
    if (!media.paused) {
      media.pause();
      return;
    }
    // A pause before the first frame refuses the promise; a file that cannot be read also raises `error`.
    void media.play()?.catch((): void => undefined);
  }

  /** A press on the picture plays or pauses; a finger first brings the controls back. */
  protected press(): void {
    if (this.asleep) this.wake();
    else this.toggle();
    this.asleep = false;
  }

  /** Plays the first time from the beginning instead of the frame at rest, unless the reader moved before. */
  protected onPlay(): void {
    const media: HTMLVideoElement = this.media().nativeElement;
    if (!this.started()) {
      this.early = media.readyState === media.HAVE_NOTHING;
      // Playback may have advanced by a few frames before the event.
      if (Math.abs(media.currentTime - PREVIEW_TIME) < 0.5) media.currentTime = 0;
      // The key goes away with the focus that it had.
      if (this.host.querySelector(':scope > button:focus')) {
        afterNextRender(
          (): void =>
            this.bar()?.nativeElement.querySelector('button')?.focus({ preventScroll: true }),
          { injector: this.injector },
        );
      }
    }
    this.started.set(true);
    this.playing.set(true);
    this.measure();
    this.wake();
  }

  protected onPause(): void {
    this.playing.set(false);
    this.stalled.set(false);
    this.wake();
  }

  protected onMetadata(): void {
    if (this.early) this.media().nativeElement.currentTime = 0;
    this.early = false;
    this.measure();
  }

  /** Reads what the video says of itself. */
  protected measure(): void {
    const media: BrowserVideo = this.media().nativeElement;
    this.duration.set(Number.isFinite(media.duration) ? media.duration : 0);
    if (!this.audible()) {
      this.audible.set(
        !!media.mozHasAudio || !!media.audioTracks?.length || !!media.webkitAudioDecodedByteCount,
      );
    }
    if (!this.started()) return;
    const now: number = media.currentTime;
    this.time.set(now);
    for (let index: number = 0; index < media.buffered.length; index++) {
      if (media.buffered.start(index) <= now && now <= media.buffered.end(index)) {
        this.buffered.set(this.duration() ? media.buffered.end(index) / this.duration() : 0);
      }
    }
  }

  protected seek(event: Event): void {
    this.moveTo((event.target as HTMLInputElement).valueAsNumber);
  }

  protected point({ clientX, pointerType }: PointerEvent): void {
    const line: DOMRect | undefined = this.line()?.nativeElement.getBoundingClientRect();
    if (!line?.width || pointerType === 'touch') return;
    const place: number = Math.min(1, Math.max(0, (clientX - line.left) / line.width));
    this.pointed.set({ place, text: mediaTime(place * this.duration()) });
  }

  protected toggleSound(): void {
    const sound: boolean = this.muted();
    this.changeSound(sound ? this.volume() || this.loud : this.volume(), !sound);
  }

  protected setVolume(event: Event): void {
    const volume: number = (event.target as HTMLInputElement).valueAsNumber / 100;
    this.changeSound(volume, !volume);
  }

  /** Follows what changes, also outside of these controls. */
  protected onVolume(): void {
    const { volume, muted }: HTMLVideoElement = this.media().nativeElement;
    this.volume.set(volume);
    this.muted.set(muted || !volume);
    // The keys and the pointer pass by every volume on their way down to nothing.
    clearTimeout(this.settling);
    if (volume) this.settling = setTimeout((): void => void (this.loud = volume), SETTLED);
  }

  protected toggleFull(): void {
    if (!this.started()) return;
    if (this.document.fullscreenElement) {
      void this.document.exitFullscreen().catch((): void => undefined);
    } else if (this.document.fullscreenEnabled) {
      void this.host.requestFullscreen().catch((): void => undefined);
    } else {
      (this.media().nativeElement as BrowserVideo).webkitEnterFullscreen?.();
    }
  }

  protected onFullChange(): void {
    this.full.set(this.document.fullscreenElement === this.host);
    this.wake();
  }

  protected onFocus(target: EventTarget | null): void {
    this.keyboard = target instanceof Element && target.matches(':focus-visible');
    this.wake();
  }

  protected onBlur(): void {
    this.keyboard = false;
  }

  protected onKey(event: KeyboardEvent): void {
    if (!this.ready() || event.ctrlKey || event.metaKey || event.altKey) return;
    const sliding: boolean = event.target === this.volumeSlider()?.nativeElement;
    const act: (() => void) | undefined = {
      k: (): void => this.toggle(),
      m: (): void => this.toggleSound(),
      f: (): void => this.toggleFull(),
      ...(!sliding && {
        arrowleft: (): void => this.moveTo(this.time() - STEP),
        arrowright: (): void => this.moveTo(this.time() + STEP),
      }),
      // A button already answers to it.
      ...(!(event.target instanceof HTMLButtonElement) && { ' ': (): void => this.toggle() }),
    }[event.key.toLowerCase()];
    if (!act) return;
    event.preventDefault();
    act();
    this.wake();
  }

  /** Shows the controls, and lets a playing video hide them later. */
  protected wake(): void {
    clearTimeout(this.timer);
    this.idle.set(false);
    if (this.playing()) this.timer = setTimeout((): void => this.rest(), REST);
  }

  /** Hides the controls, but under the pointer or while the keyboard is on them. */
  protected rest(): void {
    if (this.keyboard || this.bar()?.nativeElement.matches(':hover')) {
      this.wake();
    } else {
      clearTimeout(this.timer);
      this.idle.set(true);
    }
  }

  /** A pointer that moves shows the controls, and hides them when it leaves; a finger does neither. */
  private onPointer({ type, pointerType }: PointerEvent): void {
    const touch: boolean = pointerType === 'touch';
    // Before the press moves the focus, which shows them.
    if (type === 'pointerdown') this.asleep = touch && this.playing() && this.idle();
    if (touch) return;
    if (type === 'pointerleave') this.rest();
    else this.wake();
  }

  /** On the video at once: it says its volume later, when the slider may have gone further. */
  private changeSound(volume: number, muted: boolean): void {
    const media: HTMLVideoElement = this.media().nativeElement;
    media.volume = volume;
    media.muted = muted;
    this.volume.set(volume);
    this.muted.set(muted);
    this.wake();
  }

  private moveTo(time: number): void {
    if (!this.started()) return;
    const to: number = Math.min(Math.max(0, time), this.duration());
    this.media().nativeElement.currentTime = to;
    // At once: the video says it only when the frame is there.
    this.time.set(to);
    this.wake();
  }
  // #endregion
}
