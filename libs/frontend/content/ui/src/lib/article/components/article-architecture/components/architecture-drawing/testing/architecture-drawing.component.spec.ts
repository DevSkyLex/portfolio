import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { ArticleArchitecture } from '@vfortin/content-web-model';
import { ArchitectureDrawingComponent } from '@internal/content-web-ui/lib/article/components/article-architecture/components/architecture-drawing/architecture-drawing.component';

/** Browser outside a group of two cards, with a link of each kind of end. */
const DIAGRAM: ArticleArchitecture = {
  kind: 'architecture',
  source: '',
  description: 'Le site et son serveur.',
  width: 640,
  height: 240,
  groups: [
    { label: 'Compose', icon: null, x: 224, y: 48, width: 384, height: 160 },
    { label: 'VPS', icon: 'server', x: 208, y: 0, width: 432, height: 240 },
  ],
  nodes: [
    {
      label: 'Navigateur',
      note: null,
      icon: 'browser',
      shape: 'person',
      x: 0,
      y: 96,
      width: 128,
      height: 56,
    },
    {
      label: 'Nginx',
      note: 'proxy inverse',
      icon: null,
      shape: 'card',
      x: 240,
      y: 96,
      width: 128,
      height: 56,
    },
    {
      label: 'PostgreSQL',
      note: null,
      icon: null,
      shape: 'store',
      x: 464,
      y: 96,
      width: 128,
      height: 56,
    },
  ],
  links: [
    {
      from: 'Navigateur',
      to: 'Nginx',
      ends: 'to',
      style: 'solid',
      label: { text: 'HTTPS', x: 160, y: 128, width: 48 },
      points: [
        [128, 124],
        [240, 124],
      ],
    },
    {
      from: 'Nginx',
      to: 'PostgreSQL',
      ends: 'both',
      style: 'dashed',
      label: null,
      points: [
        [368, 110],
        [464, 110],
      ],
    },
    {
      from: 'Nginx',
      to: 'PostgreSQL',
      ends: 'none',
      style: 'solid',
      label: null,
      points: [
        [368, 140],
        [464, 140],
      ],
    },
  ],
};

async function mount(
  diagram: ArticleArchitecture = DIAGRAM,
): Promise<ComponentFixture<ArchitectureDrawingComponent>> {
  const fixture: ComponentFixture<ArchitectureDrawingComponent> = TestBed.createComponent(
    ArchitectureDrawingComponent,
  );
  fixture.componentRef.setInput('diagram', diagram);
  await fixture.whenStable();
  return fixture;
}

/** Cards of the drawing, without the hidden list of links. */
function cards(root: HTMLElement): HTMLLIElement[] {
  return [...root.querySelectorAll<HTMLLIElement>('ul:not([aria-label]) > li')];
}

/** Colour class of each link. */
function links(root: HTMLElement): boolean[] {
  return [...root.querySelectorAll('[data-slot="architecture-link"]')].map(
    (link: Element): boolean => link.classList.contains('text-brand'),
  );
}

describe('ArchitectureDrawingComponent', (): void => {
  it('places the cards in the unit of the viewer, over a decorative drawing', async (): Promise<void> => {
    const root: HTMLElement = (await mount()).nativeElement;
    const svg: SVGElement | null = root.querySelector('svg');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 640 240');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    const [, nginx]: HTMLLIElement[] = cards(root);
    expect(nginx?.style.left).toBe('15em');
    expect(nginx?.style.top).toBe('6em');
    expect(nginx?.style.width).toBe('8em');
    expect(nginx?.style.height).toBe('3.5em');
    expect(nginx?.textContent).toContain('proxy inverse');
  });

  it('draws the outer group first, whatever the order of the service', async (): Promise<void> => {
    const root: HTMLElement = (await mount()).nativeElement;
    expect(
      [...root.querySelectorAll('svg[viewBox="0 0 640 240"] > rect')].map(
        (rect: Element): string | null => rect.getAttribute('width'),
      ),
    ).toEqual(['432', '384']);
  });

  it('says in text which group holds a card and what the links mean', async (): Promise<void> => {
    const root: HTMLElement = (await mount()).nativeElement;
    expect(
      cards(root).map(
        (card: HTMLLIElement): string | null => card.querySelector('.sr-only')?.textContent ?? null,
      ),
    ).toEqual([null, 'dans Compose', 'dans Compose']);
    expect(
      [...root.querySelectorAll('ul[aria-label="Liens du schéma"] > li')].map(
        (item: Element): string | null => item.textContent,
      ),
    ).toEqual([
      'Navigateur vers Nginx\u00a0: HTTPS',
      'Nginx et PostgreSQL, dans les deux sens',
      'Nginx relié à PostgreSQL',
    ]);
  });

  it('dashes the dashed links and has no list without a link', async (): Promise<void> => {
    const root: HTMLElement = (await mount()).nativeElement;
    expect(
      [...root.querySelectorAll('path[stroke-width]')].map((path: Element): boolean =>
        path.hasAttribute('stroke-dasharray'),
      ),
    ).toEqual([false, true, false]);
    const alone: HTMLElement = (await mount({ ...DIAGRAM, links: [] })).nativeElement;
    expect(alone.querySelector('ul[aria-label]')).toBeNull();
  });

  it('lights a card under the pointer and its links only', async (): Promise<void> => {
    const fixture: ComponentFixture<ArchitectureDrawingComponent> = await mount();
    const root: HTMLElement = fixture.nativeElement;
    const [browser]: HTMLLIElement[] = cards(root);
    expect(links(root)).toEqual([false, false, false]);
    browser?.dispatchEvent(new Event('pointerenter'));
    await fixture.whenStable();
    expect(browser?.classList).toContain('border-brand');
    expect(links(root)).toEqual([true, false, false]);
    browser?.dispatchEvent(new Event('pointerleave'));
    await fixture.whenStable();
    expect(browser?.classList).not.toContain('border-brand');
    expect(links(root)).toEqual([false, false, false]);
  });
});
