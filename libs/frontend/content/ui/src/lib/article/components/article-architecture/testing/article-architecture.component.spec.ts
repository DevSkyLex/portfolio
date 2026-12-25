import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { ArticleArchitecture } from '@vfortin/content-web-model';
import { ArticleArchitectureComponent } from '@internal/content-web-ui/lib/article/components/article-architecture/article-architecture.component';

const DIAGRAM: ArticleArchitecture = {
  kind: 'architecture',
  source: 'api: API',
  description: 'Un service : il répond seul.',
  width: 160,
  height: 64,
  groups: [],
  nodes: [
    { label: 'API', note: null, icon: null, shape: 'card', x: 0, y: 0, width: 160, height: 64 },
  ],
  links: [],
};

describe('ArticleArchitectureComponent', (): void => {
  it('draws the diagram in the viewer, with its description as the caption', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleArchitectureComponent> = TestBed.createComponent(
      ArticleArchitectureComponent,
    );
    fixture.componentRef.setInput('diagram', DIAGRAM);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[data-slot="diagram-drawing"] li')?.textContent).toContain('API');
    expect(root.querySelector('figure > figcaption')?.textContent).toBe(
      'Un service\u00a0: il répond seul.',
    );
    expect(root.querySelector('[role="region"]')?.getAttribute('aria-label')).toBe(
      DIAGRAM.description,
    );
    expect(root.querySelector('button[aria-label="Copier le code du schéma"]')).not.toBeNull();
  });
});
