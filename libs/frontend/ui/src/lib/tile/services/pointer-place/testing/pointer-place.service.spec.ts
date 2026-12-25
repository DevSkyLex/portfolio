import { TestBed } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { PointerPlaceService } from '@internal/ui/lib/tile/services/pointer-place/pointer-place.service';

/** Follower that counts its calls, and has nothing to write. */
type Follower = Mock<() => null>;

const follower = (): Follower => vi.fn<() => null>((): null => null);

const move = (clientX: number, clientY: number, pointerType: string = 'mouse'): boolean =>
  document.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY, pointerType }));

describe('PointerPlaceService', (): void => {
  it('keeps the place of the pointer, for a follower that comes later too', (): void => {
    const pointer: PointerPlaceService = TestBed.inject(PointerPlaceService);
    const first: Follower = follower();
    pointer.follow(first);
    expect(pointer.current()).toBeNull();
    move(40, 60);
    expect(first).toHaveBeenCalledTimes(1);
    pointer.follow(follower());
    expect(pointer.current()).toMatchObject({ clientX: 40, clientY: 60 });
  });

  it('tells its followers that the page moves, and that the pointer leaves', (): void => {
    const pointer: PointerPlaceService = TestBed.inject(PointerPlaceService);
    const told: Follower = follower();
    pointer.follow(told);
    move(40, 60);
    document.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('resize'));
    expect(told).toHaveBeenCalledTimes(3);
    document.documentElement.dispatchEvent(new PointerEvent('pointerleave'));
    expect(told).toHaveBeenCalledTimes(4);
    expect(pointer.current()).toBeNull();
  });

  it('lets every follower measure before one writes', (): void => {
    const pointer: PointerPlaceService = TestBed.inject(PointerPlaceService);
    const order: string[] = [];
    for (const name of ['first', 'second']) {
      pointer.follow((): (() => void) => {
        order.push(`${name} measures`);
        return (): void => void order.push(`${name} writes`);
      });
    }
    move(40, 60);
    expect(order).toEqual(['first measures', 'second measures', 'first writes', 'second writes']);
  });

  it('ignores a finger, and forgets the follower that stops', (): void => {
    const pointer: PointerPlaceService = TestBed.inject(PointerPlaceService);
    const told: Follower = follower();
    const stop: () => void = pointer.follow(told);
    move(40, 60, 'touch');
    expect(pointer.current()).toBeNull();
    stop();
    move(40, 60);
    expect(told).not.toHaveBeenCalled();
  });

  it('stops listening with the application', (): void => {
    const told: Follower = follower();
    TestBed.inject(PointerPlaceService).follow(told);
    TestBed.resetTestingModule();
    move(40, 60);
    expect(told).not.toHaveBeenCalled();
  });
});
