import type { PadKey } from '@internal/content-web-ui/lib/tech-keys/models/pad-key/pad-key.interface';
import { padKeys } from '@internal/content-web-ui/lib/tech-keys/utils/pad-keys/pad-keys.utils';

/** Technologies of a row, from the left. */
function row(keys: readonly PadKey[], index: number): (string | null)[] {
  return keys
    .filter((key: PadKey): boolean => key.row === index)
    .map((key: PadKey): string | null => key.tech);
}

describe('padKeys', (): void => {
  const LEADING: readonly string[] = [
    'angular',
    'typescript',
    'nestjs',
    'symfony',
    'postgresql',
    'flutter',
  ];

  it('puts the leading technologies in the middle, in reading order, and the others around', (): void => {
    const keys: PadKey[] = padKeys(LEADING, ['tailwindcss', 'docker', 'php', 'nx', 'ngrx']);
    expect([3, 2, 1, 0].map((index: number): (string | null)[] => row(keys, index))).toEqual([
      [null, null, null, null],
      ['angular', 'typescript', 'nestjs', 'nx'],
      ['symfony', 'postgresql', 'flutter', 'ngrx'],
      ['tailwindcss', 'docker', 'php', null],
    ]);
    expect(
      keys
        .filter((key: PadKey): boolean => key.leading)
        .map((key: PadKey): string | null => key.tech)
        .sort(),
    ).toEqual([...LEADING].sort());
  });

  it('engraves a technology once, whatever its spelling, and leaves out the ones without a logo', (): void => {
    const keys: PadKey[] = padKeys(['postgres', 'playwright'], ['postgresql', 'angular', 'cobol']);
    expect(
      keys.map((key: PadKey): string | null => key.tech).filter((tech): boolean => tech !== null),
    ).toEqual(['postgresql', 'angular']);
  });

  it('keeps the same pad, blank, without any technology, and the back row blank with many', (): void => {
    const blank: PadKey[] = padKeys([], []);
    expect(blank).toHaveLength(20);
    expect(blank.every((key: PadKey): boolean => key.tech === null && !key.leading)).toBe(true);
    const full: PadKey[] = padKeys(LEADING, [
      'php',
      'dart',
      'docker',
      'tailwindcss',
      'supabase',
      'nx',
      'drizzle',
      'ngrx',
      'react',
      'vue',
      'svelte',
      'redis',
      'git',
    ]);
    expect(row(full, 4)).toEqual([null, null, null, null]);
    expect(full.filter((key: PadKey): boolean => key.tech !== null)).toHaveLength(16);
  });
});
