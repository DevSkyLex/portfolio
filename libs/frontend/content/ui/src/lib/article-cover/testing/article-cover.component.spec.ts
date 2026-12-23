import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { ProjectImage } from '@vfortin/content-web-model';
import { ArticleCoverComponent } from '@internal/content-web-ui/lib/article-cover/article-cover.component';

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

/** Pictures of an article with these captures. */
async function pictures(
  image: ProjectImage | null,
  capture: ProjectImage | null = null,
): Promise<HTMLImageElement[]> {
  const fixture: ComponentFixture<ArticleCoverComponent> =
    TestBed.createComponent(ArticleCoverComponent);
  fixture.componentRef.setInput('article', { cover: image, phone: capture });
  await fixture.whenStable();
  return [...(fixture.nativeElement as HTMLElement).querySelectorAll('img')];
}

describe('ArticleCoverComponent', (): void => {
  it('describes the cover and loads it first, with its renditions', async (): Promise<void> => {
    const [image] = await pictures(cover);
    expect(image?.getAttribute('src')).toBe(cover.src);
    expect(image?.getAttribute('srcset')).toBe(`${cover.small} 960w, ${cover.src} 2400w`);
    expect(image?.getAttribute('sizes')).toContain('900px');
    expect(image?.getAttribute('alt')).toBe('Accueil de Library Trails');
    expect(image?.getAttribute('fetchpriority')).toBe('high');
    expect(image?.hasAttribute('loading')).toBe(false);
  });

  it('omits srcset and sizes when there is no smaller rendition', async (): Promise<void> => {
    const [image] = await pictures({ ...cover, small: null });
    expect(image?.hasAttribute('srcset')).toBe(false);
    expect(image?.hasAttribute('sizes')).toBe(false);
  });

  it('puts the phone capture in front of a landscape cover only', async (): Promise<void> => {
    const paired: HTMLImageElement[] = await pictures(cover, phone);
    expect(paired.map((image): string => image.alt)).toEqual([cover.alt, phone.alt]);
    // The browser does not load a lazy picture that a phone hides.
    expect(paired[1]?.getAttribute('loading')).toBe('lazy');
    expect(await pictures({ ...cover, width: 700, height: 1500 }, phone)).toHaveLength(1);
  });

  it('shows nothing without a cover', async (): Promise<void> => {
    expect(await pictures(null)).toHaveLength(0);
  });
});
