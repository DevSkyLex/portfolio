import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ProjectImage } from '@vfortin/content-web-model';
import { ProjectCardComponent } from '@internal/content-web-ui/lib/project-card/project-card.component';

const cover: ProjectImage = {
  src: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f.webp',
  small: '/media/8c9d0e1f-2a3b-4c5d-8e6f-7a8b9c0d1e2f-960.webp',
  width: 2400,
  height: 1350,
  alt: 'Accueil de Library Trails',
};

/** A card, with the fields of the project and the inputs that differ. */
async function create(
  project: Readonly<Record<string, unknown>> = {},
  inputs: Readonly<Record<string, unknown>> = {},
): Promise<ComponentFixture<ProjectCardComponent>> {
  TestBed.resetTestingModule().configureTestingModule({ providers: [provideRouter([])] });
  const fixture: ComponentFixture<ProjectCardComponent> =
    TestBed.createComponent(ProjectCardComponent);
  fixture.componentRef.setInput('project', {
    slug: 'library-trails',
    title: 'Library Trails',
    summary: 'Suivre ses séries.',
    lead: '',
    role: 'Développeur',
    place: 'Web et Android',
    periodLabel: 'Depuis 2026',
    techs: ['flutter', 'nestjs', 'docker'],
    taxonomy: { category: { key: 'notes', label: 'Notes' }, tags: [] },
    featured: false,
    cover: null,
    sections: [],
    ...project,
  });
  fixture.componentRef.setInput('link', '/articles/library-trails');
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  return fixture;
}

/** Element of the card that `create` renders. */
async function render(...card: Parameters<typeof create>): Promise<HTMLElement> {
  return (await create(...card)).nativeElement;
}

/** Texts under the tile, in reading order. */
function texts(host: HTMLElement): string[] {
  return [...host.querySelectorAll('content-project-cover + div :is(h3, p, li)')].map(
    (element: Element): string => element.textContent.trim(),
  );
}

describe('ProjectCardComponent', (): void => {
  it('has one link, named by the title of the publication', async (): Promise<void> => {
    const links: NodeListOf<HTMLAnchorElement> = (await render({ cover })).querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0]?.getAttribute('href')).toBe('/articles/library-trails');
    expect(links[0]?.closest('h3')?.textContent.trim()).toBe('Library Trails');
  });

  it('says the title, the platform, the summary and the main technologies of a project', async (): Promise<void> => {
    expect(texts(await render())).toEqual([
      'Library Trails',
      'Web et Android',
      'Suivre ses séries.',
      'Flutter',
      'NestJS',
      'Docker',
    ]);
  });

  it('says the category of an article in place of a platform', async (): Promise<void> => {
    expect(texts(await render({ techs: [] }, { kind: 'article' }))).toEqual([
      'Library Trails',
      'Notes',
      'Suivre ses séries.',
    ]);
  });

  it('leaves out what the publication does not say', async (): Promise<void> => {
    const host: HTMLElement = await render({ place: '', techs: [] });
    expect(texts(host)).toEqual(['Library Trails', 'Suivre ses séries.']);
    expect(host.querySelector('content-tech-list')).toBeNull();
  });

  it.each([
    [
      false,
      '(min-width: 1328px) 990px, (min-width: 1146px) 76vw, (min-width: 786px) 92vw, (min-width: 660px) 132vw, (min-width: 550px) 160vw, 190vw',
    ],
    [
      true,
      '(min-width: 1328px) 990px, (min-width: 1146px) 76vw, (min-width: 960px) 92vw, (min-width: 778px) 112vw, (min-width: 660px) 132vw, (min-width: 550px) 160vw, 190vw',
    ],
  ])(
    'keeps the picture decorative and sizes it for its tile (wide: %s)',
    async (wide: boolean, sizes: string): Promise<void> => {
      const image: HTMLImageElement | null = (await render({ cover }, { wide })).querySelector(
        'img',
      );
      expect(image?.getAttribute('alt')).toBe('');
      expect(image?.getAttribute('sizes')).toBe(sizes);
    },
  );

  describe('light of the edge', (): void => {
    /** A card of 600 by 500 px whose tile takes the first 338, and what it says of the pointer. */
    async function lightable(): Promise<{
      host: HTMLElement;
      light: () => string[];
      destroy: () => void;
    }> {
      const fixture: ComponentFixture<ProjectCardComponent> = await create({ cover });
      const host: HTMLElement = fixture.nativeElement;
      const tile: HTMLElement | null = host.querySelector('content-project-cover');
      if (!tile) throw new Error('The card has no tile.');
      vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 600, 500));
      vi.spyOn(tile, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 50, 600, 338));
      return {
        host,
        destroy: (): void => fixture.destroy(),
        light: (): string[] =>
          ['--rim', '--rim-x', '--rim-y'].map((name: string): string =>
            tile.style.getPropertyValue(name),
          ),
      };
    }

    const move = (clientX: number, clientY: number): boolean =>
      document.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY }));

    it('is under the pointer, wherever it is on the card', async (): Promise<void> => {
      const { light } = await lightable();
      move(140, 60);
      expect(light()).toEqual(['1.00', '40px', '10px']);
      move(400.4, 500);
      expect(light()).toEqual(['1.00', '300px', '450px']);
    });

    it('grows as the pointer comes near the card, and dies where it was', async (): Promise<void> => {
      const { light } = await lightable();
      move(796, 60);
      expect(light()).toEqual(['', '', '']);
      move(748, 60);
      expect(light()).toEqual(['0.50', '648px', '10px']);
      move(1200, 900);
      expect(light()).toEqual(['0.00', '648px', '10px']);
    });

    it('follows the page that scrolls under a pointer at rest', async (): Promise<void> => {
      const { host, light } = await lightable();
      move(140, 60);
      vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 84, 600, 500));
      document.dispatchEvent(new Event('scroll'));
      expect(light()[0]).toBe('0.75');
    });

    /** Another card that comes in the list, and with it a render of the page. */
    async function add(): Promise<HTMLElement> {
      const fixture: ComponentFixture<ProjectCardComponent> =
        TestBed.createComponent(ProjectCardComponent);
      fixture.componentRef.setInput('project', {
        title: 'Atlas',
        summary: '',
        lead: '',
        place: '',
        techs: [],
        cover: null,
      });
      fixture.componentRef.setInput('link', '/projects/atlas');
      await fixture.whenStable();
      return fixture.nativeElement;
    }

    it('goes out when the list takes the card away from a pointer at rest', async (): Promise<void> => {
      const { host, light } = await lightable();
      move(140, 60);
      vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(new DOMRect(800, 50, 600, 500));
      await add();
      expect(light()[0]).toBe('0.00');
    });

    it('is there at once on a card that appears near a pointer at rest', async (): Promise<void> => {
      await lightable();
      // Without a layout the new card is a point at the corner of the window.
      move(0, 48);
      const tile: HTMLElement | null = (await add()).querySelector('content-project-cover');
      expect(tile?.style.getPropertyValue('--rim')).toBe('0.50');
    });

    it('stops with the card', async (): Promise<void> => {
      const { light, destroy } = await lightable();
      // The card alone: the service that follows the pointer outlives it.
      destroy();
      move(140, 60);
      expect(light()).toEqual(['', '', '']);
    });
  });

  it('puts the texts of a wide card beside its tile, in the same reading order', async (): Promise<void> => {
    const columns = (host: HTMLElement): boolean | undefined =>
      host
        .querySelector('content-project-cover')
        ?.parentElement?.className.includes('/page:grid-cols-');
    const wide: HTMLElement = await render({ cover }, { wide: true });
    expect(columns(wide)).toBe(true);
    expect(texts(wide)).toEqual(texts(await render({ cover })));
    expect(columns(await render({ cover }))).toBe(false);
  });
});
