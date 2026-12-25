import { afterNextRender, DestroyRef, inject } from '@angular/core';
import {
  TileMotionService,
  type MovingTile,
} from '@internal/ui/lib/tile/services/tile-motion/tile-motion.service';

/**
 * Function followTileMotion
 *
 * @description
 * Moves a tile the first time that it crosses the window (D59, `tile-motion`), unless the caller is destroyed before. Runs in an injection context, and does nothing on the server.
 *
 * @param {() => MovingTile} parts - Parts of the tile, read once the page is rendered.
 *
 * @returns {void}
 */
export function followTileMotion(parts: () => MovingTile): void {
  const motion: TileMotionService = inject<TileMotionService>(TileMotionService);
  const destroyed: DestroyRef = inject<DestroyRef>(DestroyRef);
  afterNextRender({
    earlyRead: (): DOMRect => parts().place.getBoundingClientRect(),
    write: (box: DOMRect): void => void destroyed.onDestroy(motion.follow(parts(), box)),
  });
}
