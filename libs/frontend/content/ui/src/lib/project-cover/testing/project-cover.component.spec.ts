import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { ProjectImage } from '@vfortin/content-web-model';
import { ProjectCoverComponent } from '@internal/content-web-ui/lib/project-cover/project-cover.component';

const cover: ProjectImage = {
  src: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
  small: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f-960.webp',
  width: 2400,
  height: 1350,
  alt: 'Accueil de Library Trails',
};

const phone: ProjectImage = {
  src: '/media/1b2c3d4e-5f60-4718-8a9b-0c1d2e3f4a5b.webp',
  small: null,
  width: 760,
  height: 1600,
  alt: 'Accueil sur téléphone',
};

const portrait: ProjectImage = { ...cover, width: 700, height: 1500 };

/** Renders a cover with the given inputs. */
async function render(
  image: ProjectImage | null,
  inputs: Readonly<Record<string, unknown>> = {},
): Promise<HTMLElement> {
  const fixture: ComponentFixture<ProjectCoverComponent> =
    TestBed.createComponent(ProjectCoverComponent);
  fixture.componentRef.setInput('project', {
    slug: 'library-trails',
    title: 'Library Trails',
    summary: 'Suivre ses séries.',
    lead: 'Je lis des séries. Cette application les suit.',
    periodLabel: 'Depuis 2026',
    techs: [],
    featured: false,
    cover: image,
    phone,
  });
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  return fixture.nativeElement;
}

/** Addresses of the pictures of a cover. */
function sources(host: HTMLElement): (string | null)[] {
  return [...host.querySelectorAll('img')].map((image: Element): string | null =>
    image.getAttribute('src'),
  );
}

describe('ProjectCoverComponent', (): void => {
  it('shows the cover as a decorative, lazy picture with its renditions', async (): Promise<void> => {
    const image: HTMLImageElement | null = (await render(cover, { sizes: '50vw' })).querySelector(
      'img',
    );
    expect(image?.getAttribute('src')).toBe(cover.src);
    expect(image?.getAttribute('srcset')).toBe(`${cover.small} 960w, ${cover.src} 2400w`);
    expect(image?.getAttribute('sizes')).toBe('50vw');
    expect(image?.getAttribute('alt')).toBe('');
    expect(image?.getAttribute('width')).toBe('2400');
    expect(image?.getAttribute('height')).toBe('1350');
    expect(image?.getAttribute('loading')).toBe('lazy');
    expect(image?.hasAttribute('fetchpriority')).toBe(false);
  });

  it('omits srcset and sizes when there is no smaller rendition', async (): Promise<void> => {
    const image: HTMLImageElement | null = (
      await render({ ...cover, small: null, width: 800, height: 600 })
    ).querySelector('img');
    expect(image?.hasAttribute('srcset')).toBe(false);
    expect(image?.hasAttribute('sizes')).toBe(false);
  });

  it('owns its 16:9 shape, lower for words alone on the whole column', async (): Promise<void> => {
    for (const image of [cover, portrait, null]) {
      expect((await render(image)).classList).toContain('aspect-video');
    }
    expect((await render(cover, { wide: true })).className).not.toContain('aspect-[30/11]');
    expect((await render(null, { wide: true })).className).toContain('aspect-[30/11]');
  });

  it('lays the cover on the tile as a window, from its top left corner', async (): Promise<void> => {
    for (const [image, inputs] of [
      [cover, {}],
      [cover, { wide: true }],
      [portrait, {}],
    ] as const) {
      const picture: HTMLImageElement | null = (await render(image, inputs)).querySelector('img');
      expect(picture?.classList).toContain('object-left-top');
      expect(picture?.classList).toContain('shadow-shot');
      expect(picture?.classList).not.toContain('inset-0');
    }
  });

  it('asks for the width of its layout, and for its own when it is a portrait', async (): Promise<void> => {
    const sizes = async (image: ProjectImage): Promise<string | null | undefined> =>
      (await render(image, { sizes: '50vw' })).querySelector('img')?.getAttribute('sizes');
    expect(await sizes(cover)).toBe('50vw');
    expect(await sizes(portrait)).toBe('(min-width: 640px) 420px, 66vw');
    expect(await sizes({ ...cover, small: null })).toBeNull();
  });

  it('puts the phone capture in front on a wide tile only', async (): Promise<void> => {
    expect(sources(await render(cover))).toEqual([cover.src]);
    const paired: HTMLElement = await render(cover, { wide: true });
    expect(sources(paired)).toEqual([cover.src, phone.src]);
    // The browser does not load a lazy picture that a narrow tile hides.
    const capture: HTMLImageElement | undefined = [...paired.querySelectorAll('img')].at(-1);
    expect(capture?.getAttribute('loading')).toBe('lazy');
    expect(capture?.getAttribute('alt')).toBe('');
    // A portrait cover already takes the middle of the tile.
    expect(sources(await render(portrait, { wide: true }))).toEqual([portrait.src]);
  });

  it('straightens the picture on scroll on a wide tile only', async (): Promise<void> => {
    const tilted = (host: HTMLElement): boolean => host.querySelector('.scroll-tilt') !== null;
    expect(tilted(await render(cover, { wide: true }))).toBe(true);
    expect(tilted(await render(cover))).toBe(false);
  });

  it('shows the lead in place of a missing cover, its first sentence in full ink', async (): Promise<void> => {
    const host: HTMLElement = await render(null);
    expect(host.querySelector('img')).toBeNull();
    expect(host.querySelector('p')?.textContent.trim()).toBe(
      'Je lis des séries. Cette application les suit.',
    );
    expect(host.querySelector('p > span')?.textContent).toBe('Je lis des séries.');
  });
});
