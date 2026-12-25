import { afterEveryRender, afterNextRender, DestroyRef, inject } from '@angular/core';
import { PointerPlaceService } from '@internal/ui/lib/tile/services/pointer-place/pointer-place.service';

/** Place of the pointer in the window. */
type Place = Pick<PointerEvent, 'clientX' | 'clientY'>;

/** Distance from the area (px) at which the edge of its tile starts to light up. */
const REACH: number = 96;

/** From 1 over the area to 0 at `REACH` from it. */
function nearness(area: HTMLElement, { clientX, clientY }: Place): number {
  const { left, top, right, bottom }: DOMRect = area.getBoundingClientRect();
  const away: number = Math.hypot(
    Math.max(left - clientX, 0, clientX - right),
    Math.max(top - clientY, 0, clientY - bottom),
  );
  return Math.max(0, 1 - away / REACH);
}

/**
 * Function followEdgeLight
 *
 * @description
 * Keeps the light of the edge of a tile (`edge-light`, D59) beside the pointer, until the caller is destroyed: its place in
 * the tile (`--rim-x`, `--rim-y`) and its strength (`--rim`), full over the area and fainter as the pointer goes away from
 * it. Runs in an injection context, and does nothing on the server.
 *
 * @param {HTMLElement} area - What the pointer comes near: the tile itself, or the card that holds it.
 * @param {() => HTMLElement} tile - Tile whose edge lights up, read once the page is rendered.
 *
 * @returns {void}
 */
export function followEdgeLight(area: HTMLElement, tile: () => HTMLElement): void {
  const place: PointerPlaceService = inject<PointerPlaceService>(PointerPlaceService);
  const destroyed: DestroyRef = inject<DestroyRef>(DestroyRef);
  /** Whether the edge is lit: a far pointer then costs one measure and no style. */
  let lit: boolean = false;
  const light = (): (() => void) | null => {
    const pointer: Place | null = place.current();
    const strength: number = pointer ? nearness(area, pointer) : 0;
    if (!strength && !lit) return null;
    lit = strength > 0;
    const host: HTMLElement = tile();
    // Once the pointer is away, the light dies where it was.
    const rect: DOMRect | null = lit ? host.getBoundingClientRect() : null;
    return (): void => {
      host.style.setProperty('--rim', strength.toFixed(2));
      if (!pointer || !rect) return;
      host.style.setProperty('--rim-x', `${Math.round(pointer.clientX - rect.left)}px`);
      host.style.setProperty('--rim-y', `${Math.round(pointer.clientY - rect.top)}px`);
    };
  };
  afterNextRender((): void => void destroyed.onDestroy(place.follow(light)));
  // A list that is filtered moves its tiles under a pointer at rest.
  afterEveryRender({ earlyRead: light, write: (write: (() => void) | null): void => write?.() });
}
