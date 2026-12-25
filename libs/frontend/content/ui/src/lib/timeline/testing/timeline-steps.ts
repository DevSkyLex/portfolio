import type { ProjectImage, TimelineStep } from '@vfortin/content-web-model';

/** Logo of a step, 256 px square unless its size is given. */
export function logo(name: string, width: number = 256, height: number = 256): ProjectImage {
  return { src: `/media/${name}.webp`, small: null, width, height, alt: '' };
}

/** Builds a step without a logo, one year long by default. */
export function step(
  id: string,
  kind: TimelineStep['kind'],
  start: number,
  end: number = start + 1,
  image: ProjectImage | null = null,
): TimelineStep {
  return {
    id,
    kind,
    title: id,
    place: 'Ville-Exemple',
    description: 'Description.',
    start,
    end,
    dateLabel: String(Math.floor(start)),
    techs: [],
    logo: image,
  };
}
