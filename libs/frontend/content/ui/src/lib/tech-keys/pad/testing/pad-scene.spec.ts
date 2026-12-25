import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import {
  moveKey,
  PadScene,
  type KeyState,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-scene';
import { padRows } from '@internal/content-web-ui/lib/tech-keys/pad/testing/pad-rows';

const FRAME: number = 1 / 60;

function scene(): PadScene {
  return new PadScene(
    padRows([
      ['a', 'b'],
      ['c', null],
    ]),
  );
}

function keyOf(pad: PadScene, tech: string): KeyState {
  const key: KeyState | undefined = pad.keys.find((one: KeyState): boolean => one.tech === tech);
  if (!key) throw new Error(`No key for ${tech}.`);
  return key;
}

/** Moves a key until it rests, and tells how long it took and how far it went. */
function travel(key: KeyState, step: number = FRAME): { seconds: number; deepest: number } {
  let seconds: number = 0;
  let deepest: number = 0;
  while (moveKey(key, step)) {
    seconds += step;
    deepest = Math.max(deepest, key.depth);
    if (seconds > 10) throw new Error('The key never rests.');
  }
  return { seconds, deepest };
}

describe('moveKey', (): void => {
  it('goes down, lights up, and stops exactly there', (): void => {
    const key: KeyState = keyOf(scene(), 'a');
    key.down = true;
    const { seconds, deepest }: ReturnType<typeof travel> = travel(key);
    expect(seconds).toBeLessThan(2);
    expect(deepest).toBeLessThan(1.05);
    expect([key.depth, key.light, key.speed]).toEqual([1, 1, 0]);
  });

  it('comes back up and goes dark', (): void => {
    const key: KeyState = keyOf(scene(), 'a');
    key.down = true;
    travel(key);
    key.down = false;
    expect(travel(key).seconds).toBeLessThan(4);
    expect([key.depth, key.light]).toEqual([0, 0]);
  });

  it('answers a finger faster than the sequence', (): void => {
    const gentle: KeyState = keyOf(scene(), 'a');
    const firm: KeyState = keyOf(scene(), 'a');
    gentle.down = firm.down = firm.held = true;
    for (let index: number = 0; index < 8; index++) {
      moveKey(gentle, FRAME);
      moveKey(firm, FRAME);
    }
    expect(firm.depth).toBeGreaterThan(gentle.depth + 0.2);
  });

  it('goes the same way at any frame rate', (): void => {
    const smooth: KeyState = keyOf(scene(), 'a');
    const slow: KeyState = keyOf(scene(), 'a');
    smooth.down = slow.down = true;
    for (let index: number = 0; index < 50; index++) moveKey(smooth, 0.005);
    moveKey(slow, 0.25);
    expect(slow.depth).toBeCloseTo(smooth.depth, 6);
  });

  it('stays at rest', (): void => {
    expect(moveKey(keyOf(scene(), 'a'), FRAME)).toBe(false);
  });
});

describe('PadScene', (): void => {
  it('keeps the closest row first, whatever the order it was given', (): void => {
    const keys: ReturnType<typeof padRows> = padRows([
      ['a', 'b'],
      ['c', null],
    ]);
    const techs = (pad: PadScene): (string | null)[] =>
      pad.keys.map(({ tech }: KeyState): string | null => tech);
    expect(techs(new PadScene([...keys].reverse()))).toEqual(['a', 'b', 'c', null]);
  });

  it('holds one key down at a time', (): void => {
    const pad: PadScene = scene();
    expect(pad.current).toBeNull();
    expect(pad.lower(keyOf(pad, 'a'), false)).toBe(true);
    expect(pad.lower(keyOf(pad, 'a'), true)).toBe(false);
    expect(pad.lower(keyOf(pad, 'c'), true)).toBe(true);
    expect(pad.current).toBe(keyOf(pad, 'c'));
    expect(pad.keys.filter(({ down }: KeyState): boolean => down)).toHaveLength(1);
  });

  it('keeps the key down when the reader lets it go, until another one', (): void => {
    const pad: PadScene = scene();
    expect(pad.release()).toBe(false);
    pad.lower(keyOf(pad, 'a'), true);
    expect(pad.release()).toBe(false);
    expect(keyOf(pad, 'a')).toMatchObject({ down: true, held: false });
    pad.lower(keyOf(pad, 'b'), false);
    expect(keyOf(pad, 'a').down).toBe(false);
  });

  it('leaves a kept key down while the reader holds others', (): void => {
    const pad: PadScene = scene();
    const down = (): (string | null)[] =>
      pad.keys
        .filter((key: KeyState): boolean => key.down)
        .map(({ tech }: KeyState): string | null => tech);
    pad.keep(keyOf(pad, 'a'));
    // It is down at once: the pad opens with it.
    expect(keyOf(pad, 'a')).toMatchObject({ depth: 1, light: 1 });
    pad.lower(keyOf(pad, 'b'), true);
    pad.lower(keyOf(pad, 'c'), true);
    expect(down()).toEqual(['a', 'c']);
    expect(pad.release()).toBe(true);
    expect(pad.release()).toBe(false);
    expect(down()).toEqual(['a']);
    // The next one goes down like any key.
    pad.keep(keyOf(pad, 'b'));
    expect(down()).toEqual(['b']);
    expect(keyOf(pad, 'b').depth).toBe(0);
    pad.keep(null);
    expect(down()).toEqual(['b']);
    pad.lower(keyOf(pad, 'c'), false);
    expect(down()).toEqual(['c']);
  });

  it('lets go of the kept key while another one is held', (): void => {
    const pad: PadScene = scene();
    pad.keep(keyOf(pad, 'a'));
    pad.lower(keyOf(pad, 'b'), true);
    pad.keep(null);
    expect([keyOf(pad, 'a').down, keyOf(pad, 'b').down]).toEqual([false, true]);
  });

  it('opens with the light of its first key, then follows the others', (): void => {
    const [red, blue]: PadKey[] = padRows([['a', 'b']]);
    if (!red || !blue) throw new Error('The pad has no key.');
    const pad: PadScene = new PadScene([
      { ...red, hues: ['#ff0000', '#ff0000'] },
      { ...blue, hues: ['#0000ff', '#0000ff'] },
    ]);
    pad.keep(keyOf(pad, 'a'));
    const [first = 0]: Float32Array = pad.room;
    expect(first).toBeGreaterThan(0);
    pad.keep(keyOf(pad, 'b'));
    pad.advance(FRAME);
    expect(pad.room[0]).toBeLessThan(first);
    expect(pad.room[0]).toBeGreaterThan(first * 0.8);
    pad.settle();
    expect([...pad.room]).toEqual([0, 0, first]);
    // A kept key lights the pad, whatever the reader holds.
    pad.keep(keyOf(pad, 'a'));
    pad.lower(keyOf(pad, 'b'), true);
    pad.settle();
    expect([...pad.room]).toEqual([first, 0, 0]);
  });

  it('sends one short ring out of a struck key', (): void => {
    const pad: PadScene = scene();
    const key: KeyState = keyOf(pad, 'c');
    pad.lower(key, true);
    pad.strike(key);
    expect([...pad.ring].slice(0, 2)).toEqual([0, 1]);
    const radii: number[] = [];
    const powers: number[] = [];
    let seconds: number = 0;
    while ((pad.ring[3] ?? 0) > 0) {
      radii.push(pad.ring[2] ?? 0);
      powers.push(pad.ring[3] ?? 0);
      pad.advance(FRAME);
      seconds += FRAME;
    }
    expect(seconds).toBeLessThan(1);
    expect(radii).toEqual([...radii].sort((a: number, b: number): number => a - b));
    expect(powers).toEqual([...powers].sort((a: number, b: number): number => b - a));
  });

  it('strikes deeper than it presses, then comes back', (): void => {
    const pad: PadScene = scene();
    const key: KeyState = keyOf(pad, 'a');
    pad.lower(key, true);
    pad.strike(key);
    expect(travel(key).deepest).toBeGreaterThan(1.02);
    expect(key.depth).toBe(1);
  });

  it('says when nothing moves any more', (): void => {
    const pad: PadScene = scene();
    pad.lower(keyOf(pad, 'a'), true);
    pad.strike(keyOf(pad, 'a'));
    let frames: number = 0;
    while (pad.advance(FRAME)) frames++;
    expect(frames).toBeGreaterThan(10);
    expect(frames).toBeLessThan(240);
    expect(pad.advance(FRAME)).toBe(false);
  });

  it('settles at once', (): void => {
    const pad: PadScene = scene();
    pad.lower(keyOf(pad, 'a'), true);
    pad.strike(keyOf(pad, 'a'));
    pad.settle();
    expect(keyOf(pad, 'a')).toMatchObject({ depth: 1, light: 1, kick: 0 });
    expect(pad.ring[3]).toBe(0);
    expect(pad.advance(FRAME)).toBe(false);
  });
});
