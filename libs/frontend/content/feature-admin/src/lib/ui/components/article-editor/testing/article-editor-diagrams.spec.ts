import { ApplicationRef, Component, signal, type WritableSignal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { disabled, form, FormField, type FieldTree } from '@angular/forms/signals';
import type { Editor, JSONContent } from '@tiptap/core';
import type { ArticleDocumentDraft } from '@vfortin/content-web-data-access/admin';
import { ArticleEditorComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/article-editor.component';
import { ARCHITECTURE_KIND } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/constants/diagram-kinds.constants';
import type { ArticleImageUpload } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/article-image-upload.type';
import { DiagramDrawingsService } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/services/diagram-drawings/diagram-drawings.service';
import {
  fakeDrawings,
  wordsOf,
  type FakeDrawings,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

/** Diagram without any error, described. */
const SOURCE: string = 'description: Le site.\nsite: Site\napi: API';

const paragraph = (text: string = ''): JSONContent => ({
  type: 'paragraph',
  ...(text ? { content: [{ type: 'text', text }] } : {}),
});

const diagram = (source: string, language: string = 'architecture'): JSONContent => ({
  type: 'codeBlock',
  attrs: { language },
  ...(source ? { content: [{ type: 'text', text: source }] } : {}),
});

/** Form of an article, or of a legal page, which cannot upload. */
@Component({
  imports: [ArticleEditorComponent, FormField],
  template: `<content-article-editor
    controlId="edit"
    [language]="language()"
    [upload]="upload()"
    [formField]="article.doc"
  />`,
})
class HostComponent {
  public readonly locked: WritableSignal<boolean> = signal<boolean>(false);
  public readonly language: WritableSignal<string> = signal<string>('fr');
  public readonly upload: WritableSignal<ArticleImageUpload | null> =
    signal<ArticleImageUpload | null>((): Promise<never> => Promise.reject(new Error('unused')));
  public readonly model: WritableSignal<{ doc: ArticleDocumentDraft }> = signal<{
    doc: ArticleDocumentDraft;
  }>({ doc: { type: 'doc', content: [] } });
  public readonly article: FieldTree<{ doc: ArticleDocumentDraft }, string | number, 'writable'> =
    form(this.model, (path): void => disabled(path.doc, (): boolean => this.locked()));
}

/** Rendered editor and what a test reads in it. */
interface Mounted {
  readonly host: HostComponent;
  readonly editor: Editor;
  readonly root: HTMLElement;
  readonly settle: () => Promise<void>;
  /** Blocks of the document: the text of a paragraph, the language and the source of a code block. */
  readonly blocks: () => readonly string[];
  /** Frames of the drawings, under their code. */
  readonly drawings: () => readonly HTMLElement[];
  /** Opens the menu of the diagrams and gives its entries. */
  readonly menu: () => Promise<readonly HTMLElement[]>;
}

async function mount(
  content: JSONContent[],
  setup: (host: HostComponent) => void = (): void => undefined,
  drawings: FakeDrawings = fakeDrawings(),
): Promise<Mounted> {
  TestBed.configureTestingModule({
    providers: [{ provide: DiagramDrawingsService, useValue: drawings }],
  });
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  const host: HostComponent = fixture.componentInstance;
  host.model.set({ doc: { type: 'doc', content } as unknown as ArticleDocumentDraft });
  setup(host);
  document.body.append(fixture.nativeElement);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  const surface: (HTMLElement & { editor?: Editor }) | null = root.querySelector('#edit');
  const editor: Editor | undefined = surface?.editor;
  if (!editor) throw new Error('editor missing');
  const settle = async (): Promise<void> => {
    await new Promise((done: (value: unknown) => void): unknown => setTimeout(done, 20));
    await fixture.whenStable();
  };
  return {
    host,
    editor,
    root,
    settle,
    blocks: (): readonly string[] =>
      (editor.getJSON().content ?? []).map(({ attrs, content: inner, type }: JSONContent) => {
        const text: string = inner?.[0]?.text ?? '';
        return type === 'codeBlock' ? `${attrs?.['language']}: ${text}` : text;
      }),
    drawings: (): readonly HTMLElement[] =>
      [...root.querySelectorAll('[id^="diagram-state-"]')].flatMap((state: Element) => {
        const frame: HTMLElement | null = state.closest<HTMLElement>('.ProseMirror > div');
        return frame ? [frame] : [];
      }),
    menu: async (): Promise<readonly HTMLElement[]> => {
      root.querySelector<HTMLButtonElement>('[data-slot="diagram-menu"]')?.click();
      await settle();
      return [...document.querySelectorAll<HTMLElement>('[role="menu"] [role="menuitem"]')];
    },
  };
}

/** Open dialog of a diagram. */
function dialog(): { readonly panel: HTMLElement; readonly code: HTMLTextAreaElement } {
  const panel: HTMLElement | null = document.querySelector('[data-slot="dialog-content"]');
  const code: HTMLTextAreaElement | null | undefined = panel?.querySelector('textarea');
  if (!panel || !code) throw new Error('dialog missing');
  return { panel, code };
}

function pressIn(root: ParentNode, label: string): void {
  const found: HTMLButtonElement | undefined = [
    ...root.querySelectorAll<HTMLButtonElement>('button'),
  ].find((button: HTMLButtonElement): boolean => wordsOf(button).startsWith(label));
  if (!found) throw new Error(`${label} missing`);
  found.click();
}

describe('ArticleEditorComponent, diagrams', (): void => {
  afterEach((): void => {
    document
      .querySelectorAll('.cdk-overlay-container')
      .forEach((node: Element): void => node.remove());
  });

  it('offers the kinds of diagram by what they show, architecture first', async (): Promise<void> => {
    const { menu, root } = await mount([paragraph('Texte')]);
    const trigger: Element | null = root.querySelector('[data-slot="diagram-menu"]');
    expect(wordsOf(trigger)).toBe('Schéma');
    expect(trigger?.closest('[role="toolbar"]')).not.toBeNull();
    expect((await menu()).map(wordsOf)).toEqual([
      'ArchitectureServices, bases de données et liens, avec leurs logos.',
      'Organigramme',
      'Séquence',
      'États',
      'Base de données',
      'Classes',
      'Carte mentale',
      'Branches Git',
      'Frise chronologique',
      'Planning (Gantt)',
      'Tableau de tâches',
      'Graphique',
      'Répartition',
      'Priorités',
      'Flux',
    ]);
  });

  it('inserts the example under the paragraph of the caret, with room to write below', async (): Promise<void> => {
    const { blocks, drawings, editor, host, menu, settle } = await mount([
      paragraph('Avant'),
      paragraph('Après'),
    ]);
    editor.commands.setTextSelection(3);
    (await menu())[0]?.click();
    await settle();
    const { code, panel } = dialog();
    expect(code.value).toBe(ARCHITECTURE_KIND.example.fr);
    pressIn(panel, 'Insérer');
    await settle();
    expect(blocks()).toEqual(['Avant', `architecture: ${ARCHITECTURE_KIND.example.fr}`, 'Après']);
    // The caret goes on in the text that follows.
    expect(editor.state.selection.$from.parent.textContent).toBe('Après');
    expect(drawings()).toHaveLength(1);
    expect(host.article.doc().dirty()).toBe(true);
    // Its code is all that is stored.
    expect(JSON.parse(JSON.stringify(host.model().doc.content[1]))).toEqual(
      diagram(ARCHITECTURE_KIND.example.fr),
    );
    editor.commands.undo();
    expect(blocks()).toEqual(['Avant', 'Après']);
    expect(drawings()).toHaveLength(0);
  });

  it('keeps an empty paragraph under a new diagram, and adds one at the end', async (): Promise<void> => {
    const { blocks, editor, menu, settle } = await mount([paragraph()], (host): void =>
      host.language.set('en'),
    );
    editor.commands.setTextSelection(1);
    const insert = async (index: number): Promise<void> => {
      (await menu())[index]?.click();
      await settle();
      pressIn(dialog().panel, 'Insérer');
      await settle();
    };
    await insert(0);
    // In the language of the article.
    expect(blocks()).toEqual([`architecture: ${ARCHITECTURE_KIND.example.en}`, '']);
    editor.commands.setTextSelection(3);
    await insert(1);
    expect(blocks().map((text: string): string => text.split(/[ :\n]/)[0] ?? '')).toEqual([
      'architecture',
      'mermaid',
      '',
    ]);
  });

  it('gives the focus back to the text when a new diagram is cancelled', async (): Promise<void> => {
    const { blocks, editor, host, menu, settle } = await mount([paragraph('Avant')]);
    editor.commands.setTextSelection({ from: 2, to: 4 });
    (await menu())[1]?.click();
    await settle();
    pressIn(dialog().panel, 'Annuler');
    await settle();
    expect(blocks()).toEqual(['Avant']);
    expect([editor.state.selection.from, editor.state.selection.to]).toEqual([2, 4]);
    expect(document.activeElement).toBe(editor.view.dom);
    expect(host.article.doc().dirty()).toBe(false);
  });

  it('replaces the code of a diagram from its button, one step of the history', async (): Promise<void> => {
    const { blocks, drawings, editor, settle } = await mount([
      paragraph('Avant'),
      diagram(SOURCE),
      paragraph('Après'),
    ]);
    const [drawing] = drawings();
    if (!drawing) throw new Error('drawing missing');
    expect(wordsOf(drawing)).toContain('Le site.');
    expect(drawing.previousElementSibling?.tagName).toBe('PRE');
    editor.commands.insertContentAt(1, 'Bien ');
    pressIn(drawing, 'Modifier le schéma');
    await settle();
    const { code, panel } = dialog();
    expect(code.value).toBe(SOURCE);
    code.value = `${SOURCE}\nbase: Base`;
    code.dispatchEvent(new Event('input'));
    await settle();
    pressIn(panel, 'Appliquer');
    await settle();
    expect(blocks()).toEqual(['Bien Avant', `architecture: ${SOURCE}\nbase: Base`, 'Après']);
    // The same frame, whose drawing follows the code.
    expect(drawings()).toEqual([drawing]);
    editor.commands.undo();
    expect(blocks()).toEqual(['Bien Avant', `architecture: ${SOURCE}`, 'Après']);
    editor.commands.undo();
    expect(blocks()).toEqual(['Avant', `architecture: ${SOURCE}`, 'Après']);
    editor.commands.redo();
    editor.commands.redo();
    expect(blocks()[1]).toBe(`architecture: ${SOURCE}\nbase: Base`);
  });

  it('comes back to the button of the block after a double click on its drawing', async (): Promise<void> => {
    const { drawings, settle } = await mount([paragraph('Avant'), diagram(SOURCE)]);
    const [drawing] = drawings();
    drawing
      ?.querySelector('content-diagram-picture')
      ?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
    pressIn(dialog().panel, 'Annuler');
    await settle();
    expect(drawing?.contains(document.activeElement)).toBe(true);
    expect(wordsOf(document.activeElement)).toBe('Modifier le schéma');
  });

  it('keeps what was written on a diagram that is gone meanwhile', async (): Promise<void> => {
    const { blocks, drawings, editor, host, settle } = await mount([diagram(SOURCE)]);
    const [drawing] = drawings();
    if (!drawing) throw new Error('drawing missing');
    pressIn(drawing, 'Modifier le schéma');
    await settle();
    host.model.set({ doc: { type: 'doc', content: [paragraph('Autre')] } as never });
    await settle();
    expect(editor.getText()).toBe('Autre');
    const { code, panel } = dialog();
    code.value = `${SOURCE}\nbase: Base`;
    code.dispatchEvent(new Event('input'));
    await settle();
    pressIn(panel, 'Appliquer');
    await settle();
    expect(blocks()).toEqual(['Autre', `architecture: ${SOURCE}\nbase: Base`, '']);
  });

  it('shows the first error under the code and selects its line', async (): Promise<void> => {
    const { drawings, editor, settle } = await mount([paragraph('Avant'), diagram(SOURCE)]);
    const [drawing] = drawings();
    if (!drawing) throw new Error('drawing missing');
    // Typed in the code itself, the drawing follows.
    editor.commands.insertContentAt(editor.state.doc.content.size - 1, '\nb!');
    await vi.waitFor((): void => {
      expect(wordsOf(drawing)).toContain('Ligne 4 : « b! » n’est pas compris.');
    }, 2000);
    expect(drawing.querySelector('[data-stale] content-diagram-picture')).not.toBeNull();
    pressIn(drawing, 'Ligne 4');
    await settle();
    const { from, to } = editor.state.selection;
    expect(editor.state.doc.textBetween(from, to)).toBe('b!');
    expect(document.activeElement).toBe(editor.view.dom);
  });

  it('folds a long code until the caret comes into it', async (): Promise<void> => {
    const long: string = Array.from(
      { length: 12 },
      (_: unknown, index: number): string => `n${index}: N`,
    ).join('\n');
    const { drawings, editor, root, settle } = await mount([paragraph('Avant'), diagram(long)]);
    const folded = (): boolean => root.querySelector('pre')?.hasAttribute('data-folded') ?? false;
    const [drawing] = drawings();
    if (!drawing) throw new Error('drawing missing');
    expect(folded()).toBe(true);
    pressIn(drawing, 'Voir les 12 lignes');
    await settle();
    expect(folded()).toBe(false);
    pressIn(drawing, 'Réduire le code');
    await settle();
    expect(folded()).toBe(true);
    editor.view.focus();
    editor.view.dom.dispatchEvent(new FocusEvent('focus'));
    editor.commands.setTextSelection(12);
    expect(folded()).toBe(false);
    // Nothing closes above the text being written.
    editor.commands.setTextSelection(2);
    expect(folded()).toBe(false);
  });

  it('draws a block that becomes a diagram, and only then', async (): Promise<void> => {
    const { drawings, editor, settle } = await mount([paragraph('Avant'), diagram('pie', 'bash')]);
    expect(drawings()).toHaveLength(0);
    editor.commands.setTextSelection(9);
    editor.commands.updateAttributes('codeBlock', { language: 'mermaid' });
    await settle();
    expect(drawings()).toHaveLength(1);
    editor.commands.updateAttributes('codeBlock', { language: null });
    await settle();
    expect(drawings()).toHaveLength(0);
  });

  it('changes nothing while the article is being saved', async (): Promise<void> => {
    const { drawings, host, root, settle } = await mount([diagram(SOURCE)]);
    const [drawing] = drawings();
    if (!drawing) throw new Error('drawing missing');
    host.locked.set(true);
    await settle();
    expect(root.querySelector<HTMLButtonElement>('[data-slot="diagram-menu"]')?.disabled).toBe(
      true,
    );
    pressIn(drawing, 'Modifier le schéma');
    await settle();
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull();
    expect(drawing.querySelector('content-diagram-picture')).not.toBeNull();
    host.locked.set(false);
    await settle();
    expect(drawings()).toEqual([drawing]);
    pressIn(drawing, 'Modifier le schéma');
    await settle();
    expect(document.querySelector('[data-slot="dialog-content"]')).not.toBeNull();
  });

  it('shows only the code on a legal page, which has no diagram', async (): Promise<void> => {
    const drawings: FakeDrawings = fakeDrawings();
    const legal: Mounted = await mount(
      [diagram(SOURCE)],
      (host): void => host.upload.set(null),
      drawings,
    );
    expect(legal.root.querySelector('[data-slot="diagram-menu"]')).toBeNull();
    expect(legal.drawings()).toHaveLength(0);
    expect(legal.root.querySelector('pre')?.textContent).toContain('site: Site');
    expect(drawings.peek).not.toHaveBeenCalled();
  });

  it('lets its drawings go with the editor', async (): Promise<void> => {
    const { drawings, editor } = await mount([diagram(SOURCE), diagram('pie', 'mermaid')]);
    const application: ApplicationRef = TestBed.inject<ApplicationRef>(ApplicationRef);
    const views: number = application.viewCount;
    expect(drawings()).toHaveLength(2);
    editor.destroy();
    expect(application.viewCount).toBe(views - 2);
  });
});
