import { Component, signal, viewChild, type Signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MotionService } from '@vfortin/ui';
import { TechStageComponent } from '@internal/content-web-ui/lib/tech-keys/components/tech-stage/tech-stage.component';
import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import { KeyPad, type KeyPadOptions } from '@internal/content-web-ui/lib/tech-keys/pad/key-pad';

/** Calls the component makes to the engine, that jsdom cannot run. */
type Engine = Record<
  'place' | 'play' | 'show' | 'at' | 'press' | 'keep' | 'lean' | 'destroy',
  ReturnType<typeof vi.fn>
>;

@Component({
  imports: [TechStageComponent],
  template: `<content-tech-stage
    [(kept)]="kept"
    [leading]="['angular', 'postgres']"
    [others]="['docker', 'angular', 'sql']"
    #stage
    ><h1><span>Titre</span></h1>
    <ul>
      <li data-tech="postgres">PostgreSQL</li>
      <li data-tech="sql">SQL</li>
    </ul>
    <a contentTechStageFoot href="#next">Suite</a></content-tech-stage
  >`,
})
class HostComponent {
  public readonly kept: WritableSignal<string | null> = signal<string | null>('angular');

  public readonly stage: Signal<TechStageComponent> =
    viewChild.required<TechStageComponent>('stage');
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
      keep: vi.fn(),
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

  it('keeps its words in a dark room that takes the hue of the key that is down', async (): Promise<void> => {
    vi.stubGlobal('WebGL2RenderingContext', undefined);
    const { stage } = await render();
    expect(stage.querySelector('h1')?.textContent).toBe('Titre');
    expect(stage.dataset['theme']).toBe('dark');
    expect(stage.style.getPropertyValue('--light')).toBe('rgb(203 38 162)');
    expect(stage.querySelector('canvas')?.closest('[aria-hidden=true]')).not.toBeNull();
    expect(options).toBeUndefined();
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
      expect.objectContaining({ words: Array(3).fill({ right: 0, bottom: 0 }) }),
    );
  });

  it('gives the pad its key and the room its light', async (): Promise<void> => {
    const { fixture, stage } = await drawn();
    expect(engine.keep.mock.calls).toEqual([['angular']]);
    fixture.componentInstance.kept.set('postgresql');
    await fixture.whenStable();
    expect(engine.keep).toHaveBeenLastCalledWith('postgresql');
    expect(stage.style.getPropertyValue('--light')).toBe('rgb(65 105 225)');
    // The pad says what it lights by itself: the kept key comes first.
    options?.lit('docker');
    await fixture.whenStable();
    expect(stage.style.getPropertyValue('--light')).toBe('rgb(65 105 225)');
    fixture.componentInstance.kept.set(null);
    await fixture.whenStable();
    expect(engine.keep).toHaveBeenLastCalledWith(null);
    expect(fixture.componentInstance.stage().lit()).toBe('docker');
    expect(fixture.componentInstance.stage().down()).toBe('docker');
    expect(stage.style.getPropertyValue('--light')).not.toBe('rgb(65 105 225)');
  });

  it('starts with the first of its technologies when no key is left down', async (): Promise<void> => {
    vi.stubGlobal('WebGL2RenderingContext', undefined);
    const fixture: ComponentFixture<TechStageComponent> =
      TestBed.createComponent(TechStageComponent);
    fixture.componentRef.setInput('leading', ['sql', 'angular', 'nestjs', 'docker', 'postgres']);
    await fixture.whenStable();
    expect(fixture.componentInstance.lit()).toBe('angular');
    // No pad, no key down: the site keeps its colour.
    expect(fixture.componentInstance.down()).toBeNull();
  });

  it('rests off screen, and has no button of its own', async (): Promise<void> => {
    const { stage } = await drawn();
    await vi.waitFor((): void => see(false));
    expect(engine.show).toHaveBeenLastCalledWith(false);
    expect(stage.querySelector('button')).toBeNull();
  });

  it('draws a still picture for a reader who asked for less motion', async (): Promise<void> => {
    vi.stubGlobal('matchMedia', (): object => ({ matches: true, addEventListener: vi.fn() }));
    await drawn();
    expect(options?.still).toBe(true);
    expect(engine.play).toHaveBeenLastCalledWith(false);
  });

  it('stops and plays again with the choice of the reader', async (): Promise<void> => {
    const { fixture } = await drawn();
    const motion: MotionService = TestBed.inject(MotionService);
    expect(engine.play).toHaveBeenLastCalledWith(true);
    for (const less of [true, false]) {
      motion.ask(less);
      await fixture.whenStable();
      expect(engine.play).toHaveBeenLastCalledWith(!less);
    }
  });

  it('draws again at a new pixel density', async (): Promise<void> => {
    const media: Record<string, EventTarget> = {};
    vi.stubGlobal('matchMedia', (query: string): EventTarget => (media[query] = new EventTarget()));
    const { fixture } = await drawn();
    await vi.waitFor((): void => expect(Object.keys(media)).toHaveLength(2));
    await fixture.whenStable();
    const density: string =
      Object.keys(media).find((query: string): boolean => query.includes('dppx')) ?? '';
    engine.place.mockClear();
    media[density]?.dispatchEvent(new Event('change'));
    media[density]?.dispatchEvent(new Event('change'));
    expect(engine.place).toHaveBeenCalledTimes(2);
  });

  it('presses the key under the pointer, not the ones behind the words', async (): Promise<void> => {
    const { stage } = await drawn();
    const room: Element | null = stage.querySelector('.room');
    engine.at.mockReturnValue('docker');
    point(stage.querySelector('h1'), 'pointermove', 'mouse');
    expect(engine.press).not.toHaveBeenCalled();
    point(room, 'pointermove', 'mouse');
    point(room, 'pointermove', 'mouse');
    expect(engine.press.mock.calls).toEqual([['docker']]);
    engine.at.mockReturnValue(null);
    point(room, 'pointermove', 'mouse');
    expect(engine.press).toHaveBeenLastCalledWith(null);
    // The name of a technology holds its key, whatever its spelling.
    point(stage.querySelector('li'), 'pointermove', 'mouse');
    expect(engine.press).toHaveBeenLastCalledWith('postgresql');
  });

  it('leaves the key of a click down, until the same one or another', async (): Promise<void> => {
    const { fixture, stage } = await drawn();
    const room: Element | null = stage.querySelector('.room');
    const { kept }: HostComponent = fixture.componentInstance;
    const click = (target: Element | null): void => {
      point(target, 'pointerdown', 'mouse');
      point(target, 'click', 'mouse');
    };
    engine.at.mockReturnValue('docker');
    click(room);
    expect(engine.press.mock.calls).toEqual([['docker', true]]);
    expect(kept()).toBe('docker');
    click(stage.querySelector('li'));
    expect(kept()).toBe('postgresql');
    click(stage.querySelector('li'));
    expect(kept()).toBeNull();
    // The pointer that stays on the name does not hold its key again.
    engine.press.mockClear();
    point(stage.querySelector('li'), 'pointermove', 'mouse');
    expect(engine.press).not.toHaveBeenCalled();
    // The words and a technology without a logo are not keys.
    click(stage.querySelector('h1'));
    click(stage.querySelector('[data-tech="sql"]'));
    expect(kept()).toBeNull();
  });

  it('takes no key from a selection of the words that ends on it', async (): Promise<void> => {
    const { fixture, stage } = await drawn();
    const room: Element | null = stage.querySelector('.room');
    engine.at.mockReturnValue('docker');
    point(stage.querySelector('h1'), 'pointerdown', 'mouse');
    point(room, 'click', 'mouse');
    // It may also start in the blank beside them.
    engine.at.mockReturnValue(null);
    point(room, 'pointerdown', 'mouse');
    engine.at.mockReturnValue('docker');
    point(room, 'click', 'mouse');
    expect(fixture.componentInstance.kept()).toBe('angular');
    point(room, 'pointerdown', 'mouse');
    point(room, 'click', 'mouse');
    expect(fixture.componentInstance.kept()).toBe('docker');
  });

  it('presses the key of a name that the pointer was on before the drawing', async (): Promise<void> => {
    const { fixture, stage } = await render();
    const name: Element | null = stage.querySelector('li');
    point(name, 'pointermove', 'mouse');
    await vi.waitFor((): void => expect(engine.play).toHaveBeenCalled());
    await fixture.whenStable();
    point(name, 'pointermove', 'mouse');
    expect(engine.press.mock.calls).toEqual([['postgresql']]);
  });

  it('keeps the technology of a name without the drawing', async (): Promise<void> => {
    vi.stubGlobal('WebGL2RenderingContext', undefined);
    const { fixture, stage } = await render();
    stage.querySelector('li')?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.kept()).toBe('postgresql');
    expect(stage.style.getPropertyValue('--light')).toBe('rgb(65 105 225)');
    // Nothing plays the others: the room keeps the light of the key that was let go.
    stage.querySelector('li')?.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.kept()).toBeNull();
    expect(stage.style.getPropertyValue('--light')).toBe('rgb(65 105 225)');
  });

  it('frees the pad with the page', async (): Promise<void> => {
    const { fixture } = await drawn();
    fixture.destroy();
    expect(engine.destroy).toHaveBeenCalledOnce();
  });
});
