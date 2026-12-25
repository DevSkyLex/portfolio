import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { Mock } from 'vitest';
import { DiagramPreviewComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/components/diagram-preview/diagram-preview.component';
import type { DiagramDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-drawing.type';
import type { DiagramPicture } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-picture.type';
import type { LiveDrawing } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/live-drawing.interface';
import {
  ARCHITECTURE,
  drawingOf,
  wordsOf,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

const ARCHITECTURE_PICTURE: DiagramPicture = { kind: 'architecture', diagram: ARCHITECTURE };

function mermaidPicture(): DiagramPicture {
  const drawing: DiagramDrawing = drawingOf({ language: 'mermaid', source: 'pie\n  "a": 1' });
  if (drawing.state !== 'drawn') throw new Error('drawing expected');
  return drawing.picture;
}

async function mount(
  picture: DiagramPicture | null,
  state: ReturnType<LiveDrawing['state']>,
): Promise<{
  readonly fixture: ComponentFixture<DiagramPreviewComponent>;
  readonly root: HTMLElement;
}> {
  const fixture: ComponentFixture<DiagramPreviewComponent> =
    TestBed.createComponent(DiagramPreviewComponent);
  fixture.componentRef.setInput('picture', picture);
  fixture.componentRef.setInput('state', state);
  await fixture.whenStable();
  return { fixture, root: fixture.nativeElement as HTMLElement };
}

describe('DiagramPreviewComponent', (): void => {
  it('shows a diagram in the viewer of the site', async (): Promise<void> => {
    const { fixture, root } = await mount(ARCHITECTURE_PICTURE, 'drawn');
    expect(root.querySelector('content-article-architecture')).not.toBeNull();
    expect(root.querySelector('[data-stale], [inert], [tabindex="0"]')).toBeNull();
    fixture.componentRef.setInput('picture', mermaidPicture());
    await fixture.whenStable();
    const image: HTMLImageElement | null = root.querySelector('content-article-diagram-frame img');
    expect(image?.alt).toBe('Diagramme Mermaid');
    expect([image?.width, image?.height]).toEqual([240, 80]);
    expect(root.querySelector('button[aria-label="Copier le code Mermaid"]')).not.toBeNull();
  });

  it('keeps the last drawing, dimmed, and says why it is not the one of the code', async (): Promise<void> => {
    const { fixture, root } = await mount(ARCHITECTURE_PICTURE, 'broken');
    const stale: HTMLElement | null = root.querySelector<HTMLElement>('[data-stale]');
    expect(stale?.querySelector('content-article-architecture')).not.toBeNull();
    // Nothing to use in it, but the keyboard still scrolls it.
    expect(stale?.hasAttribute('inert')).toBe(true);
    expect(stale?.parentElement?.tabIndex).toBe(0);
    expect(wordsOf(root)).toContain('Dernier dessin valable : le code a une erreur.');
    const retried: Mock<() => void> = vi.fn<() => void>();
    fixture.componentInstance.retried.subscribe(retried);
    fixture.componentRef.setInput('state', 'unreachable');
    await fixture.whenStable();
    expect(wordsOf(root)).toContain('Dernier dessin chargé : l’aperçu ne répond pas.');
    [...root.querySelectorAll('button')]
      .find((button: HTMLButtonElement): boolean => wordsOf(button) === 'Réessayer')
      ?.click();
    expect(retried).toHaveBeenCalledTimes(1);
  });

  it('says what to expect without any drawing, with the way on', async (): Promise<void> => {
    const { fixture, root } = await mount(null, 'waiting');
    expect(wordsOf(root)).toContain('Dessin en cours…');
    fixture.componentRef.setInput('state', 'broken');
    await fixture.whenStable();
    expect(wordsOf(root)).toContain('Il apparaît dès que le code n’a plus d’erreur.');
    expect(root.querySelector('button')).toBeNull();

    const asked: string[] = [];
    fixture.componentInstance.exampleRequested.subscribe((): unknown => asked.push('example'));
    fixture.componentInstance.retried.subscribe((): unknown => asked.push('retry'));
    fixture.componentRef.setInput('state', 'idle');
    await fixture.whenStable();
    expect(wordsOf(root)).toContain('Rien à dessiner');
    root.querySelector('button')?.click();
    fixture.componentRef.setInput('state', 'unreachable');
    await fixture.whenStable();
    expect(wordsOf(root)).toContain('Votre code est gardé. Vérifiez votre connexion.');
    root.querySelector('button')?.click();
    expect(asked).toEqual(['example', 'retry']);
  });
});
