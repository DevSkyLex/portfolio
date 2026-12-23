import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import {
  CAMERA,
  PadCamera,
  type PadFraming,
} from '@internal/content-web-ui/lib/tech-keys/pad/pad-camera';
import { keyUnder } from '@internal/content-web-ui/lib/tech-keys/pad/pad-pick';
import { KEY } from '@internal/content-web-ui/lib/tech-keys/pad/pad-shape';
import { padRows } from '@internal/content-web-ui/lib/tech-keys/pad/testing/pad-rows';

const FRAMING: PadFraming = { width: 1000, height: 700, unit: 200, x: 640, y: 420 };

const KEYS: readonly PadKey[] = padRows([
  ['a', 'b', 'c'],
  ['d', null, 'e'],
  ['f', 'g', 'h'],
]);

/** Key seen where a point of the pad is drawn. */
function seenAt(x: number, y: number, z: number): PadKey | undefined {
  const camera: PadCamera = new PadCamera();
  camera.aim(FRAMING, CAMERA.yaw, CAMERA.tilt);
  camera.project(x, y, z);
  camera.cast(camera.point[0] ?? 0, camera.point[1] ?? 0);
  return keyUnder(KEYS, camera.position, camera.direction);
}

describe('keyUnder', (): void => {
  it('finds each key at the middle of its top, blank ones included', (): void => {
    for (const key of KEYS) expect(seenAt(key.column, key.row, KEY.top)).toBe(key);
  });

  it('finds the key in front when it hides the one behind', (): void => {
    expect(seenAt(1, 0.6, 0)?.tech).toBe('b');
  });

  it('finds nothing beside the pad', (): void => {
    expect(seenAt(-2, 0, 0)).toBeUndefined();
    expect(seenAt(1, 6, 0)).toBeUndefined();
  });

  it('answers for a ray that is straight down', (): void => {
    expect(keyUnder(KEYS, [2, 1, 5], [0, 0, -1])?.tech).toBe('e');
    expect(keyUnder(KEYS, [0.5, 1, 5], [0, 0, -1])).toBeUndefined();
  });
});
