import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { DiagramBlockComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-block/diagram-block.component';
import type { DiagramBlock } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-block.interface';
import { DiagramDrawingsService } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/services/diagram-drawings/diagram-drawings.service';
import {
  fakeDrawings,
  wordsOf,
  type FakeDrawings,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

const BLOCK: DiagramBlock = {
  id: 7,
  language: 'architecture',
  source: 'description: Le site appelle l’API.\nsite: Site',
  lines: 2,
  foldable: false,
  open: false,
};

/** Rendered block and what it asked for. */
interface Mounted {
  readonly fixture: ComponentFixture<DiagramBlockComponent>;
  readonly root: HTMLElement;
  readonly asked: unknown[][];
  readonly button: (label: string) => HTMLButtonElement;
  readonly state: () => string;
}

async function mount(
  block: Partial<DiagramBlock>,
  drawings: FakeDrawings = fakeDrawings(),
): Promise<Mounted> {
  TestBed.configureTestingModule({
    providers: [{ provide: DiagramDrawingsService, useValue: drawings }],
  });
  const fixture: ComponentFixture<DiagramBlockComponent> =
    TestBed.createComponent(DiagramBlockComponent);
  const asked: unknown[][] = [];
  fixture.componentInstance.editRequested.subscribe((): unknown => asked.push(['edit']));
  fixture.componentInstance.openRequested.subscribe((open: boolean): unknown =>
    asked.push(['open', open]),
  );
  fixture.componentInstance.lineRequested.subscribe((line: number): unknown =>
    asked.push(['line', line]),
  );
  fixture.componentRef.setInput('block', { ...BLOCK, ...block });
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    root,
    asked,
    button: (label: string): HTMLButtonElement => {
      const found: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(
        (candidate: HTMLButtonElement): boolean => wordsOf(candidate) === label,
      );
      if (!found) throw new Error(`${label} missing`);
      return found;
    },
    state: (): string => wordsOf(root.querySelector('#diagram-state-7')),
  };
}

describe('DiagramBlockComponent', (): void => {
  afterEach((): void => {
    vi.unstubAllGlobals();
  });

  it('shows the drawing with its description and the way to the dialog', async (): Promise<void> => {
    const { asked, button, fixture, root, state } = await mount({});
    expect(root.querySelector('content-diagram-picture')).not.toBeNull();
    expect(state()).toBe('Le site appelle l’API.');
    const edit: HTMLButtonElement = button('Modifier le schéma');
    expect(edit.getAttribute('aria-describedby')).toBe('diagram-state-7');
    expect(edit.getAttribute('aria-haspopup')).toBe('dialog');
    edit.click();
    const drawing: Element | null | undefined =
      root.querySelector('content-diagram-picture')?.parentElement;
    drawing?.dispatchEvent(new MouseEvent('dblclick'));
    expect(asked).toEqual([['edit'], ['edit']]);
    // While the article is being saved.
    fixture.componentRef.setInput('locked', true);
    await fixture.whenStable();
    expect(edit.disabled).toBe(true);
    drawing?.dispatchEvent(new MouseEvent('dblclick'));
    expect(asked).toHaveLength(2);
  });

  it('says the first error, goes to its line, and keeps the last drawing dimmed', async (): Promise<void> => {
    const { asked, button, fixture, root, state } = await mount({});
    fixture.componentRef.setInput('block', { ...BLOCK, source: 'a: A\nb!\nc!' });
    await fixture.whenStable();
    expect(state()).toBe('Ligne 2 : « b! » n’est pas compris. Une autre erreur suit.');
    expect(root.querySelector('[data-stale] content-diagram-picture[inert]')).not.toBeNull();
    button('Ligne 2 : « b! » n’est pas compris.').click();
    expect(asked).toEqual([['line', 2]]);
  });

  it('warns that an architecture without a description cannot be published', async (): Promise<void> => {
    expect((await mount({ source: 'site: Site' })).state()).toBe(
      'Il manque la description, demandée pour publier.',
    );
    TestBed.resetTestingModule();
    // A Mermaid drawing may go without.
    expect((await mount({ language: 'mermaid', source: 'pie' })).state()).toBe('');
  });

  it('unfolds and folds a long source', async (): Promise<void> => {
    const { asked, button, fixture, root } = await mount({ foldable: true, lines: 14 });
    button('Voir les 14 lignes').click();
    fixture.componentRef.setInput('block', { ...BLOCK, foldable: true, lines: 14, open: true });
    await fixture.whenStable();
    button('Réduire le code').click();
    expect(asked).toEqual([
      ['open', true],
      ['open', false],
    ]);
    fixture.componentRef.setInput('block', BLOCK);
    await fixture.whenStable();
    expect(root.querySelectorAll('button')).toHaveLength(1);
  });

  it('has only the dialog to offer for an empty source', async (): Promise<void> => {
    const { root, state } = await mount({ source: '' });
    expect(state()).toBe('Le code est vide.');
    expect(root.querySelector('content-diagram-picture')).toBeNull();
    expect(root.querySelectorAll('button')).toHaveLength(1);
  });

  it('tries again when the preview does not answer', async (): Promise<void> => {
    const drawings: FakeDrawings = fakeDrawings((): null => null);
    drawings.draw.mockResolvedValue({ state: 'unreachable' });
    const { button, fixture, state } = await mount({}, drawings);
    await vi.waitFor((): void => expect(state()).toBe('L’aperçu ne répond pas. Réessayer'));
    drawings.draw.mockImplementation(fakeDrawings().draw);
    button('Réessayer').click();
    await vi.waitFor(async (): Promise<void> => {
      await fixture.whenStable();
      expect(state()).toBe('Le site appelle l’API.');
    });
  });

  it('waits until the block is near the screen, and keeps room for the drawing', async (): Promise<void> => {
    const observed: {
      near: (isIntersecting: boolean) => void;
      disconnect: ReturnType<typeof vi.fn>;
    } = { near: (): void => undefined, disconnect: vi.fn() };
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        public readonly observe: ReturnType<typeof vi.fn> = vi.fn();
        public readonly disconnect: ReturnType<typeof vi.fn> = observed.disconnect;

        public constructor(callback: IntersectionObserverCallback) {
          observed.near = (isIntersecting: boolean): void =>
            callback([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver);
        }
      },
    );
    const drawings: FakeDrawings = fakeDrawings((): null => null);
    const { fixture, root } = await mount({}, drawings);
    expect(drawings.draw).not.toHaveBeenCalled();
    expect(root.querySelector('.animate-spin')).not.toBeNull();
    observed.near(true);
    await vi.waitFor(async (): Promise<void> => {
      await fixture.whenStable();
      expect(root.querySelector('content-diagram-picture')).not.toBeNull();
    });
    expect(root.querySelector('.animate-spin')).toBeNull();
    fixture.destroy();
    expect(observed.disconnect).toHaveBeenCalled();
  });
});
