import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import { KEY } from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';

/**
 * Function keyUnder
 *
 * @description
 * First key a ray meets. Every key is taken as raised: a key that went down under the pointer would
 * otherwise slip away from it, and come back up.
 *
 * @param {readonly K[]} keys - Keys of the pad.
 * @param {ArrayLike<number>} from - Start of the ray, above the pad.
 * @param {ArrayLike<number>} way - Its direction.
 *
 * @returns {K | undefined} The key that is seen there.
 */
export function keyUnder<K extends Pick<PadKey, 'column' | 'row'>>(
  keys: readonly K[],
  from: ArrayLike<number>,
  way: ArrayLike<number>,
): K | undefined {
  let nearest: number = Infinity;
  let found: K | undefined;
  for (const key of keys) {
    const distance: number = reach(key, from, way);
    if (distance < nearest) {
      nearest = distance;
      found = key;
    }
  }
  return found;
}

/** Distance to the box of a key along a ray, Infinity beside it. */
function reach(
  key: Pick<PadKey, 'column' | 'row'>,
  from: ArrayLike<number>,
  way: ArrayLike<number>,
): number {
  let enter: number = 0;
  let leave: number = Infinity;
  for (let axis: number = 0; axis < 3; axis++) {
    const middle: number = axis === 0 ? key.column : axis === 1 ? key.row : KEY.top / 2;
    const half: number = axis === 2 ? KEY.top / 2 : KEY.foot;
    const start: number = middle - (from[axis] ?? 0);
    const slope: number = way[axis] ?? 0;
    if (slope === 0) {
      if (Math.abs(start) > half) return Infinity;
      continue;
    }
    const one: number = (start - half) / slope;
    const other: number = (start + half) / slope;
    enter = Math.max(enter, Math.min(one, other));
    leave = Math.min(leave, Math.max(one, other));
  }
  return enter <= leave ? enter : Infinity;
}
