import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import type { PadPlace } from '@internal/content-web-ui/lib/tech-keys/models/pad-place/pad-place.interface';
import type { PadView } from '@internal/content-web-ui/lib/tech-keys/models/pad-view/pad-view.interface';
import { KeyPad } from '@internal/content-web-ui/lib/tech-keys/pad/key-pad';
import { CAMERA, PadCamera } from '@internal/content-web-ui/lib/tech-keys/pad/pad-camera';
import {
  padPlacement,
  type PadPlacement,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-placement';
import { KEY, padGrid } from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';
import { FakeCard, fakePen } from '@internal/content-web-ui/lib/tech-keys/pad/testing/fake-card';
import { padRows } from '@internal/content-web-ui/lib/tech-keys/pad/testing/pad-rows';

const LOGO: string =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>';

const LOGOS: Readonly<Record<string, string>> = { a: LOGO, b: LOGO, c: LOGO, d: LOGO, e: LOGO };

/** The first technology of the sequence stands at the back, on the left, and is not the first key. */
const KEYS: readonly PadKey[] = padRows(
  [
    ['d', 'e', null],
    ['c', 'unknown', null],
    ['a', 'b', null],
  ],
  ['a', 'b', 'c'],
);

const VIEW: PadView = { width: 1200, height: 700, narrow: false, words: [] };

/** One turn of the sequence, and the time a key needs to rest, in milliseconds. */
const TURN: number = 2700;
const REST: number = 2500;

interface Bench {
  readonly pad: KeyPad;
  readonly canvas: HTMLCanvasElement;
  readonly lit: string[];
}

describe('KeyPad', (): void => {
  let card: FakeCard;
  let context: (kind: string) => unknown;

  beforeEach((): void => {
    vi.useFakeTimers();
    vi.stubGlobal('Path2D', class {});
    card = new FakeCard();
    context = (kind: string): unknown => (kind === 'webgl2' ? card.gl : fakePen());
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(((
      kind: string,
    ): unknown => context(kind)) as HTMLCanvasElement['getContext']);
  });

  afterEach((): void => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  function bench(still: boolean = false, keys: readonly PadKey[] = KEYS): Bench {
    const canvas: HTMLCanvasElement = document.createElement('canvas');
    const lit: string[] = [];
    const pad: KeyPad | null = KeyPad.create(canvas, keys, {
      logos: LOGOS,
      still,
      lit: (tech: string): void => void lit.push(tech),
    });
    if (!pad) throw new Error('The pad was refused.');
    vi.spyOn(canvas, 'getBoundingClientRect').mockImplementation((): DOMRect => {
      const [left, top, width, height]: number[] = [
        canvas.style.left,
        canvas.style.top,
        canvas.style.width,
        canvas.style.height,
      ].map(Number.parseFloat);
      return new DOMRect(left, top, width, height);
    });
    return { pad, canvas, lit };
  }

  /** A pad that is on screen. */
  async function shown(still: boolean = false, keys: readonly PadKey[] = KEYS): Promise<Bench> {
    const made: Bench = bench(still, keys);
    made.pad.place(VIEW);
    vi.advanceTimersByTime(100);
    await expect(made.pad.ready).resolves.toBe(true);
    return made;
  }

  /** Pictures drawn during a time, in milliseconds. */
  function during(time: number): number {
    const before: number = card.pictures;
    vi.advanceTimersByTime(time);
    return card.pictures - before;
  }

  it('is refused without WebGL2, and never throws', (): void => {
    const canvas: HTMLCanvasElement = document.createElement('canvas');
    const create = (): KeyPad | null =>
      KeyPad.create(canvas, KEYS, { logos: LOGOS, still: false, lit: (): void => undefined });
    context = (): null => null;
    expect(create()).toBeNull();
    context = (): never => {
      throw new Error('No context left.');
    };
    expect(create()).toBeNull();
    context = (kind: string): unknown => (kind === 'webgl2' ? card.gl : null);
    card.lost = true;
    expect(create()).toBeNull();
  });

  it('is ready once its first picture is drawn, that needs a place', async (): Promise<void> => {
    const { pad, lit }: Bench = bench();
    let ready: boolean | null = null;
    void pad.ready.then((drawn: boolean): void => void (ready = drawn));
    await vi.advanceTimersByTimeAsync(200);
    expect(ready).toBeNull();
    expect(card.pictures).toBe(0);
    pad.place(VIEW);
    await vi.advanceTimersByTimeAsync(0);
    expect(ready).toBe(true);
    expect(card.pictures).toBeGreaterThan(0);
    expect(lit).toEqual(['a']);
  });

  it('waits for the programs without asking for their result', async (): Promise<void> => {
    card.compiled = false;
    const { pad }: Bench = bench();
    pad.place(VIEW);
    expect(during(500)).toBe(0);
    expect(card.count('getActiveUniform')).toBe(0);
    card.compiled = true;
    vi.advanceTimersByTime(50);
    await expect(pad.ready).resolves.toBe(true);
  });

  it('says so when its programs do not work', async (): Promise<void> => {
    card.links = false;
    const { pad, lit }: Bench = bench();
    pad.place(VIEW);
    expect(during(200)).toBe(0);
    await expect(pad.ready).resolves.toBe(false);
    expect(lit).toEqual([]);
  });

  it('draws without the bright colours, or without a pen for the logos', async (): Promise<void> => {
    card.bright = false;
    context = (kind: string): unknown => (kind === 'webgl2' ? card.gl : null);
    await shown();
    expect(card.pictures).toBeGreaterThan(0);
    expect(card.count('texSubImage3D')).toBe(0);
  });

  it('lights the leading keys in turn, from the back row and from the left', async (): Promise<void> => {
    const { lit }: Bench = await shown();
    expect(lit).toEqual(['a']);
    vi.advanceTimersByTime(TURN * 3 + 100);
    expect(lit).toEqual(['a', 'b', 'c', 'a']);
  });

  it('sizes and places its canvas, and tells where it stands', (): void => {
    const { pad, canvas }: Bench = bench();
    const { foot, unit }: PadPlace = pad.place(VIEW);
    const { left, width, height, x }: PadPlacement = padPlacement(VIEW, padGrid(KEYS));
    expect(canvas.style.left).toBe(`${left}px`);
    expect(canvas.style.width).toBe(`${width}px`);
    expect(canvas.width / canvas.height).toBeCloseTo(width / height, 1);
    expect(canvas.width).toBeGreaterThan(width);
    expect(unit).toBeGreaterThan(0);
    expect(foot).toBeLessThan(left + x);
    // A room that is not laid out yet changes nothing.
    pad.place({ ...VIEW, width: 0 });
    expect(canvas.style.width).toBe(`${width}px`);
  });

  it('draws at once when its room changes', async (): Promise<void> => {
    const { pad }: Bench = await shown();
    const before: number = card.pictures;
    pad.place({ ...VIEW, width: 900 });
    expect(card.pictures).toBe(before + 1);
  });

  it('becomes a still picture when it is told not to play, and plays again', async (): Promise<void> => {
    const { pad, lit }: Bench = await shown();
    expect(during(500)).toBeGreaterThan(20);
    const before: number = card.pictures;
    pad.play(false);
    expect(card.pictures).toBe(before + 1);
    expect(during(TURN * 3)).toBe(0);
    expect(lit).toEqual(['a']);
    pad.press('b');
    expect(card.pictures).toBe(before + 2);
    pad.lean(0.5, -0.5);
    expect(during(REST)).toBe(0);
    pad.play(true);
    expect(during(500)).toBeGreaterThan(20);
  });

  it('draws nothing while it is hidden', async (): Promise<void> => {
    const { pad, lit }: Bench = await shown();
    pad.show(false);
    expect(during(TURN * 2)).toBe(0);
    pad.place({ ...VIEW, width: 900 });
    expect(during(100)).toBe(0);
    expect(lit).toEqual(['a']);
    pad.show(true);
    expect(during(500)).toBeGreaterThan(20);
  });

  it('draws one still picture, its first key lit, then one for each press', async (): Promise<void> => {
    const { pad, lit }: Bench = await shown(true);
    expect(card.pictures).toBe(1);
    expect(lit).toEqual(['a']);
    pad.lean(0.5, 0.5);
    expect(during(TURN * 3)).toBe(0);
    pad.press('c', true);
    expect(card.pictures).toBe(2);
    expect(during(REST)).toBe(0);
    expect(lit).toEqual(['a', 'c']);
  });

  it('draws smaller, and only the presses, on a machine that is too slow', async (): Promise<void> => {
    card.late = 150;
    const { canvas, lit, pad }: Bench = await shown(false, padRows([['a', 'b']]));
    const { width }: HTMLCanvasElement = canvas;
    vi.advanceTimersByTime(REST);
    expect(canvas.width).toBeLessThan(width * 0.6);
    // A picture now and then, for a while: the machine may only have been busy.
    expect(during(5000)).toBeLessThan(10);
    vi.advanceTimersByTime(30_000);
    expect(during(TURN)).toBe(0);
    pad.lean(0.5, 0.5);
    expect(during(TURN)).toBe(0);
    pad.press('b', true);
    expect(during(REST)).toBeGreaterThan(5);
    expect(during(TURN)).toBe(0);
    expect(lit).toEqual(['b']);
  });

  it('sways again on a machine that was only busy at the start, whose reader presses nothing', async (): Promise<void> => {
    // The second browser always tells the end of a picture late.
    for (const late of [0, 46]) {
      card.late = 150;
      const { pad }: Bench = await shown();
      pad.keep('a');
      vi.advanceTimersByTime(REST);
      expect(during(500)).toBeLessThan(5);
      card.late = late;
      vi.advanceTimersByTime(12_000);
      expect(during(500)).toBeGreaterThan(20);
      pad.destroy();
      card.lost = false;
    }
  });

  it('does not take a browser that answers late for a slow card', async (): Promise<void> => {
    card.late = 46;
    const { canvas, lit }: Bench = await shown(false, padRows([['a', 'b']]));
    const { width }: HTMLCanvasElement = canvas;
    vi.advanceTimersByTime(REST);
    expect(canvas.width).toBe(width);
    expect(card.count('readPixels')).toBeLessThan(5);
    expect(during(1000)).toBeGreaterThan(50);
    expect(lit).toEqual([]);
  });

  it('keeps the time of the sequence on a machine that is too slow', async (): Promise<void> => {
    card.late = 150;
    const { lit }: Bench = await shown();
    vi.advanceTimersByTime(TURN * 3 + 300);
    expect(lit).toEqual(['a', 'b', 'c', 'a']);
  });

  it('stays quiet when it is hidden while a picture is timed', async (): Promise<void> => {
    card.late = 150;
    const { pad }: Bench = await shown();
    vi.advanceTimersByTime(20);
    pad.show(false);
    expect(during(TURN)).toBe(0);
    pad.show(true);
    expect(during(TURN)).toBeGreaterThan(0);
  });

  it('leaves the reader in charge of the key he holds, then goes on', async (): Promise<void> => {
    const { pad, lit }: Bench = await shown();
    pad.press('d', true);
    pad.press('d');
    vi.advanceTimersByTime(TURN * 2);
    expect(lit).toEqual(['a', 'd']);
    pad.press(null);
    pad.press(null);
    vi.advanceTimersByTime(1500);
    expect(lit).toEqual(['a', 'd']);
    vi.advanceTimersByTime(300);
    expect(lit).toEqual(['a', 'd', 'b']);
  });

  it('opens with the kept key already down, and presses no other', async (): Promise<void> => {
    const { pad, lit }: Bench = bench();
    pad.keep('b');
    pad.place(VIEW);
    while (card.pictures === 0) vi.advanceTimersToNextTimer();
    const second: number = KEYS.findIndex(({ tech }: PadKey): boolean => tech === 'b');
    // How deep it is, and its light.
    expect(card.keys.slice(second * 2, second * 2 + 2)).toEqual([1, 1]);
    await expect(pad.ready).resolves.toBe(true);
    vi.advanceTimersByTime(TURN * 3);
    expect(lit).toEqual(['b']);
  });

  it('stops on the key that the reader leaves down, then goes on from it at once', async (): Promise<void> => {
    const { pad, lit }: Bench = await shown();
    pad.press('d', true);
    pad.keep('d');
    pad.press(null);
    vi.advanceTimersByTime(TURN * 2);
    expect(lit).toEqual(['a', 'd']);
    // Another key goes down under the pointer, and gives way to the kept one.
    pad.press('c');
    pad.press(null);
    vi.advanceTimersByTime(TURN * 2);
    expect(lit).toEqual(['a', 'd', 'c', 'd']);
    pad.press('b', true);
    pad.keep('b');
    // The same press again lets it go, even under the pointer that made it.
    pad.press('b', true);
    pad.keep(null);
    expect(lit).toEqual(['a', 'd', 'c', 'd', 'b', 'c']);
    vi.advanceTimersByTime(TURN + 300);
    expect(lit).toEqual(['a', 'd', 'c', 'd', 'b', 'c', 'a']);
  });

  it('draws nothing more once a kept key rests', async (): Promise<void> => {
    const { pad }: Bench = await shown(true);
    const before: number = card.pictures;
    pad.keep('c');
    expect(card.pictures).toBe(before + 1);
    pad.keep('c');
    pad.keep('nowhere');
    expect(card.pictures).toBe(before + 2);
    pad.keep(null);
    expect(during(TURN * 2)).toBe(0);
    expect(card.pictures).toBe(before + 2);
  });

  it('takes a technology without a key as a hand that lets go', async (): Promise<void> => {
    const { pad, lit }: Bench = await shown();
    pad.press('nowhere');
    pad.press('d');
    pad.press('nowhere');
    vi.advanceTimersByTime(TURN);
    expect(lit).toEqual(['a', 'd', 'b']);
  });

  it('does not light the same key twice in a row', async (): Promise<void> => {
    const { pad, lit }: Bench = await shown();
    pad.press('b');
    pad.press(null);
    vi.advanceTimersByTime(TURN);
    expect(lit).toEqual(['a', 'b', 'c']);
  });

  it('starts with the key that was pressed before it was ready', async (): Promise<void> => {
    const { pad, lit }: Bench = bench();
    pad.place(VIEW);
    pad.press('c');
    expect(lit).toEqual([]);
    vi.advanceTimersByTime(100);
    await pad.ready;
    expect(lit).toEqual(['c']);
  });

  it('knows the key under a point of the window', async (): Promise<void> => {
    const { pad }: Bench = await shown(true);
    const placement: PadPlacement = padPlacement(VIEW, padGrid(KEYS));
    const camera: PadCamera = new PadCamera();
    camera.aim(placement, CAMERA.yaw, CAMERA.tilt);
    for (const { tech, column, row } of KEYS) {
      camera.project(column, row, KEY.top);
      const [x = 0, y = 0]: Float64Array = camera.point;
      const inside: boolean = x < placement.width && y < placement.height;
      expect(pad.at(placement.left + x, placement.top + y)).toBe(inside ? tech : null);
    }
    expect(pad.at(placement.left + 1, placement.top + placement.height - 1)).toBeNull();
    expect(pad.at(-10, -10)).toBeNull();
  });

  it('knows no key before it has a place', (): void => {
    expect(bench().pad.at(100, 100)).toBeNull();
  });

  it('stands with keys that nobody plays', async (): Promise<void> => {
    const { lit }: Bench = await shown(false, padRows([['a', null]]));
    expect(during(500)).toBeGreaterThan(20);
    expect(lit).toEqual([]);
  });

  it('comes back after the loss of its context', async (): Promise<void> => {
    const { canvas, lit }: Bench = await shown();
    const loss: Event = new Event('webglcontextlost', { cancelable: true });
    card.lost = true;
    canvas.dispatchEvent(loss);
    expect(loss.defaultPrevented).toBe(true);
    expect(during(TURN * 2)).toBe(0);
    card.lost = false;
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(during(500)).toBeGreaterThan(20);
    expect(lit).toEqual(['a']);
  });

  it('frees its context, and is quiet afterwards', async (): Promise<void> => {
    const { pad, canvas, lit }: Bench = await shown();
    pad.destroy();
    pad.destroy();
    expect(card.lost).toBe(true);
    pad.press('b', true);
    pad.lean(0.2, 0.2);
    pad.play(true);
    pad.show(false);
    pad.show(true);
    pad.place(VIEW);
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    expect(during(TURN * 2)).toBe(0);
    expect(pad.at(600, 400)).toBeNull();
    expect(lit).toEqual(['a']);
  });

  it('is never ready when it is destroyed before', async (): Promise<void> => {
    const { pad }: Bench = bench();
    pad.place(VIEW);
    pad.destroy();
    expect(during(500)).toBe(0);
    await expect(pad.ready).resolves.toBe(false);
  });
});
