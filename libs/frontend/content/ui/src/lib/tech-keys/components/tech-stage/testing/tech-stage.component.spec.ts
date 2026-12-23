import { Component, signal, viewChild, type Signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { TechStageComponent } from '@internal/content-web-ui/lib/tech-keys/components/tech-stage/tech-stage.component';
import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import { KeyPad, type KeyPadOptions } from '@internal/content-web-ui/lib/tech-keys/pad/key-pad';

/** Calls the component makes to the engine, that jsdom cannot run. */
type Engine = Record<
  'place' | 'play' | 'show' | 'at' | 'press' | 'lean' | 'destroy',
  ReturnType<typeof vi.fn>
>;

@Component({
  imports: [TechStageComponent],
  template: `<content-tech-stage [leading]="leading()" [others]="['docker', 'angular']"
    ><h1><span>Titre</span></h1>
    <ul>
      <li data-tech="postgres">PostgreSQL</li>
    </ul></content-tech-stage
  >`,
})
class HostComponent {
  public readonly leading: WritableSignal<readonly string[]> = signal<readonly string[]>([
    'angular',
    'postgres',
  ]);
  public readonly stage: Signal<TechStageComponent> = viewChild.required(TechStageComponent);
}

describe('TechStageComponent', (): void => {
  let engine: Engine;
  let keys: readonly PadKey[];
  let options: KeyPadOptions | undefined;
  let see: (visible: boolean) => void;

  beforeEach((): void => {
    options = undefined;
    engine = {
      place: vi.fn((): object => ({ foot: 700, unit: 210 })),
      play: vi.fn(),
      show: vi.fn(),
      at: vi.fn((): null => null),
      press: vi.fn(),
      lean: vi.fn(),
      destroy: vi.fn(),
    };
    vi.stubGlobal('WebGL2RenderingContext', class {});
    vi.stubGlobal(
      'ResizeObserver',
      class {
        public constructor(private readonly callback: () => void) {}
        public observe(): void {
          this.callback();
        }
        public disconnect(): void {
          return;
        }
      },
    );
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        public constructor(callback: (entries: object[]) => void) {
          see = (isIntersecting: boolean): void => callback([{ isIntersecting }]);
        }
        public observe(): void {
          return;
        }
        public disconnect(): void {
          return;
        }
      },
    );
    vi.spyOn(KeyPad, 'create').mockImplementation(
      (_canvas: HTMLCanvasElement, given: readonly PadKey[], asked: KeyPadOptions): KeyPad => {
        keys = given;
        options = asked;
        return { ...engine, ready: Promise.resolve(true) } as unknown as KeyPad;
      },
    );
  });

  afterEach((): void => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  async function render(): Promise<{
    fixture: ComponentFixture<HostComponent>;
    stage: HTMLElement;
  }> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    return { fixture, stage: fixture.nativeElement.querySelector('content-tech-stage') };
  }

  /** The same, once the pad is drawn. */
  async function drawn(): Promise<Awaited<ReturnType<typeof render>>> {
    const page: Awaited<ReturnType<typeof render>> = await render();
    await vi.waitFor((): void => expect(engine.play).toHaveBeenCalled());
    await page.fixture.whenStable();
    return page;
  }

  function control(stage: HTMLElement): HTMLButtonElement | null {
    return stage.querySelector('button[uiBtn]');
  }

  /** Sends a pointer event with its place and its kind, which jsdom does not build. */
  function point(target: Element | null, type: string, pointerType: string): void {
    target?.dispatchEvent(
      Object.assign(new Event(type, { bubbles: true }), {
        clientX: 900,
        clientY: 500,
        pointerType,
      }),
    );
  }

  it('keeps its words in a dark room that takes the hue of the first technology', async (): Promise<void> => {
    vi.stubGlobal('WebGL2RenderingContext', undefined);
    const { stage } = await render();
    expect(stage.querySelector('h1')?.textContent).toBe('Titre');
    expect(stage.dataset['theme']).toBe('dark');
    expect(stage.style.getPropertyValue('--light')).toBe('rgb(203 38 162)');
    expect(stage.querySelector('canvas')?.closest('[aria-hidden=true]')).not.toBeNull();
    // Without the drawing nothing moves, so there is nothing to stop.
    expect(options).toBeUndefined();
    expect(control(stage)).toBeNull();
  });

  it('gives the pad its keys and the logos of the page', async (): Promise<void> => {
    await drawn();
    expect(
      keys.map((key: PadKey): string | null => key.tech).filter((tech): boolean => tech !== null),
    ).toEqual(expect.arrayContaining(['angular', 'postgresql', 'docker']));
    expect(Object.keys(options?.logos ?? {}).sort()).toEqual(['angular', 'docker', 'postgresql']);
    expect(options?.logos['docker']).toMatch(/^<svg.*<path/s);
    expect(options?.still).toBe(false);
    expect(engine.place).toHaveBeenCalledWith(
      expect.objectContaining({ words: Array(2).fill({ right: 0, bottom: 0 }) }),
    );
  });

  it('slides the light of the room to the technology that lights up', async (): Promise<void> => {
    const { fixture, stage } = await drawn();
    options?.lit('postgresql');
    await fixture.whenStable();
    expect(stage.style.getPropertyValue('--light')).toBe('rgb(65 105 225)');
    expect(fixture.componentInstance.stage().lit()).toBe('postgresql');
  });

  it('stops and plays again with its button, and rests off screen', async (): Promise<void> => {
    const { fixture, stage } = await drawn();
    await vi.waitFor((): void => expect(control(stage)).not.toBeNull());
    expect(control(stage)?.getAttribute('aria-label')).toBe('Mettre l’animation en pause');
    control(stage)?.click();
    await fixture.whenStable();
    expect(control(stage)?.getAttribute('aria-label')).toBe('Lire l’animation');
    expect(engine.play).toHaveBeenLastCalledWith(false);
    see(false);
    expect(engine.show).toHaveBeenLastCalledWith(false);
  });

  it('draws a still picture, without a button, for a reader who asked for less motion', async (): Promise<void> => {
    vi.stubGlobal('matchMedia', (): object => ({ matches: true, addEventListener: vi.fn() }));
    const { stage } = await drawn();
    expect(options?.still).toBe(true);
    expect(control(stage)).toBeNull();
  });

  it('stops when the reader asks for less motion, and draws again at a new pixel density', async (): Promise<void> => {
    const media: Record<string, EventTarget> = {};
    vi.stubGlobal('matchMedia', (query: string): EventTarget => (media[query] = new EventTarget()));
    const { fixture, stage } = await drawn();
    await vi.waitFor((): void => expect(control(stage)).not.toBeNull());
    const [motion, density]: string[] = Object.keys(media);
    media[motion ?? '']?.dispatchEvent(Object.assign(new Event('change'), { matches: true }));
    await fixture.whenStable();
    expect(engine.play).toHaveBeenLastCalledWith(false);
    engine.place.mockClear();
    media[density ?? '']?.dispatchEvent(new Event('change'));
    media[density ?? '']?.dispatchEvent(new Event('change'));
    expect(engine.place).toHaveBeenCalledTimes(2);
  });

  it('presses the key under the pointer, not the ones behind the words', async (): Promise<void> => {
    const { stage } = await drawn();
    await vi.waitFor((): void => expect(control(stage)).not.toBeNull());
    const room: Element | null = stage.querySelector('.room');
    engine.at.mockReturnValue('docker');
    point(stage.querySelector('h1'), 'pointermove', 'mouse');
    expect(engine.press).not.toHaveBeenCalled();
    point(room, 'pointermove', 'mouse');
    point(room, 'pointermove', 'mouse');
    expect(engine.press.mock.calls).toEqual([['docker']]);
    point(room, 'pointerdown', 'mouse');
    expect(engine.press).toHaveBeenLastCalledWith('docker', true);
    engine.at.mockReturnValue(null);
    point(room, 'pointermove', 'mouse');
    expect(engine.press).toHaveBeenLastCalledWith(null);
    // The name of a technology holds its key, whatever its spelling.
    point(stage.querySelector('li'), 'pointermove', 'mouse');
    expect(engine.press).toHaveBeenLastCalledWith('postgresql');
  });

  it('holds the key of a tap for a moment, and none for a finger that scrolls', async (): Promise<void> => {
    const { stage } = await drawn();
    await vi.waitFor((): void => expect(control(stage)).not.toBeNull());
    vi.useFakeTimers();
    engine.at.mockReturnValue('angular');
    point(stage.querySelector('.room'), 'pointerdown', 'touch');
    expect(engine.press).not.toHaveBeenCalled();
    point(stage.querySelector('.room'), 'pointerup', 'touch');
    expect(engine.press.mock.calls).toEqual([['angular', true]]);
    vi.advanceTimersByTime(1500);
    vi.useRealTimers();
    expect(engine.press).toHaveBeenLastCalledWith(null);
  });

  it('frees the pad with the page', async (): Promise<void> => {
    const { fixture } = await drawn();
    fixture.destroy();
    expect(engine.destroy).toHaveBeenCalledOnce();
  });
});
