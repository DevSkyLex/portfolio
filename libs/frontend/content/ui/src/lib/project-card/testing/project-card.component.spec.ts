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

/** Renders a card, with the fields of the project and the inputs that differ. */
async function render(
  project: Readonly<Record<string, unknown>> = {},
  inputs: Readonly<Record<string, unknown>> = {},
): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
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
  return fixture.nativeElement;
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
      '(min-width: 1328px) 990px, (min-width: 1146px) 76vw, (min-width: 786px) 92vw, (min-width: 550px) 160vw, 190vw',
    ],
    [true, '(min-width: 1328px) 1000px, (min-width: 810px) 83vw, (min-width: 550px) 160vw, 190vw'],
  ])(
    'keeps the picture decorative and sizes it for its column (wide: %s)',
    async (wide: boolean, sizes: string): Promise<void> => {
      const image: HTMLImageElement | null = (await render({ cover }, { wide })).querySelector(
        'img',
      );
      expect(image?.getAttribute('alt')).toBe('');
      expect(image?.getAttribute('sizes')).toBe(sizes);
    },
  );
});
