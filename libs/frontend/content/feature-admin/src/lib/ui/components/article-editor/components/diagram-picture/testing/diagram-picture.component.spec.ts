import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { DiagramPictureComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-picture/diagram-picture.component';
import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';
import { ARCHITECTURE } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

async function mount(picture: DiagramPicture): Promise<HTMLElement> {
  const fixture: ComponentFixture<DiagramPictureComponent> =
    TestBed.createComponent(DiagramPictureComponent);
  fixture.componentRef.setInput('picture', picture);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

/** Size of the drawing in steps of 16 px, from which its scale comes. */
const measure = (root: HTMLElement): readonly (string | undefined)[] => {
  const box: HTMLElement | null = root.querySelector<HTMLElement>(':scope > div');
  return ['--columns', '--rows'].map((name: string) => box?.style.getPropertyValue(name));
};

describe('DiagramPictureComponent', (): void => {
  it('draws an architecture without the viewer of the site', async (): Promise<void> => {
    const root: HTMLElement = await mount({ kind: 'architecture', diagram: ARCHITECTURE });
    expect(measure(root)).toEqual(['20', '4']);
    expect(root.querySelector('content-architecture-drawing')?.textContent).toContain('API');
    expect(root.querySelector('button')).toBeNull();
  });

  it('shows the image of Mermaid, named by its author or as on the site', async (): Promise<void> => {
    const image: { url: string; width: number; height: number; description: string } = {
      url: 'data:image/svg+xml,a',
      width: 240,
      height: 80,
      description: 'Deux étapes.',
    };
    const root: HTMLElement = await mount({ kind: 'mermaid', image, source: 'a' });
    expect(measure(root)).toEqual(['15', '5']);
    expect(root.querySelector('img')?.alt).toBe('Deux étapes.');
    const unnamed: HTMLElement = await mount({
      kind: 'mermaid',
      image: { ...image, description: '' },
      source: 'a',
    });
    expect(unnamed.querySelector('img')?.alt).toBe('Diagramme Mermaid');
  });
});
