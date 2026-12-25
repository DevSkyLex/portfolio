import { PadQuality } from '@internal/content-web-ui/lib/tech-keys/pad/pad-quality';

/** A machine that takes this time for a picture of the full size, on a display of this rate. */
function run(
  quality: PadQuality,
  cost: number,
  seconds: number,
  display: number = 1 / 60,
): number[] {
  const scales: number[] = [quality.scale];
  for (let time: number = 0; time < seconds;) {
    const picture: number = cost * quality.scale ** 2;
    const frame: number = Math.max(display, Math.ceil(picture / 1000 / display) * display);
    quality.watch(frame);
    if (quality.doubt || quality.sparse) quality.judge(picture);
    if (scales.at(-1) !== quality.scale) scales.push(quality.scale);
    time += frame;
  }
  return scales;
}

describe('PadQuality', (): void => {
  it('times its first pictures, then trusts a fast machine', (): void => {
    const quality: PadQuality = new PadQuality();
    expect(quality.doubt).toBe(true);
    expect(run(quality, 2, 60)).toEqual([1]);
    expect(quality).toMatchObject({ doubt: false, sparse: false });
  });

  it('goes down on a slow machine, to a size that it draws in time', (): void => {
    const quality: PadQuality = new PadQuality();
    run(quality, 20, 5);
    expect(quality.scale).toBeLessThan(1);
    expect(20 * quality.scale ** 2).toBeLessThan(13);
    expect(quality.sparse).toBe(false);
  });

  it('goes straight to the smallest size without a graphics card, then stops the slow move', (): void => {
    const quality: PadQuality = new PadQuality();
    expect(run(quality, 400, 10)).toEqual([1, 0.55]);
    expect(quality.sparse).toBe(true);
  });

  it.each([5, 13.5, 16, 19, 24, 30, 42, 60])(
    'settles in ten minutes of a machine that takes %f ms',
    (cost: number): void => {
      const quality: PadQuality = new PadQuality();
      expect(run(quality, cost, 600).length).toBeLessThan(10);
      expect(run(quality, cost, 600)).toHaveLength(1);
    },
  );

  it('does not blame itself for a display held at thirty frames a second', (): void => {
    const quality: PadQuality = new PadQuality();
    expect(run(quality, 4, 120, 1 / 30)).toEqual([1]);
    expect(quality.sparse).toBe(false);
  });

  it('only believes a time that no late browser can explain', (): void => {
    const quality: PadQuality = new PadQuality();
    expect([5, 46, 90, 300].map((time: number): boolean => quality.unsure(time))).toEqual([
      false,
      true,
      true,
      false,
    ]);
    run(quality, 2, 1);
    expect(quality.unsure(46)).toBe(false);
  });

  it('comes back up when the machine is free again', (): void => {
    const quality: PadQuality = new PadQuality();
    run(quality, 22, 5);
    expect(quality.scale).toBeLessThan(1);
    run(quality, 3, 90);
    expect(quality.scale).toBe(1);
  });

  it('gives the slow move back, once, to a machine that was only busy at the start', (): void => {
    const quality: PadQuality = new PadQuality();
    run(quality, 400, 2);
    expect([quality.sparse, quality.hopeful]).toEqual([true, true]);
    run(quality, 5, 5);
    expect([quality.sparse, quality.hopeful]).toEqual([false, false]);
  });

  it('loses hope in a machine that stays slow', (): void => {
    const quality: PadQuality = new PadQuality();
    run(quality, 400, 60);
    expect([quality.sparse, quality.hopeful]).toEqual([true, true]);
    // A late answer may be the one of the browser: it is weighed while there is hope.
    expect(quality.unsure(46)).toBe(true);
    for (let index: number = 0; index < 20; index++) quality.hope();
    expect(quality.hopeful).toBe(false);
    expect(quality.unsure(46)).toBe(false);
  });
});
