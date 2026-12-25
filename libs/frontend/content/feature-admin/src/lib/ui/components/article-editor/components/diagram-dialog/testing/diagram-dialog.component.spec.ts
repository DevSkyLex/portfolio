import { TestBed } from '@angular/core/testing';
import { ApplicationRef } from '@angular/core';
import { DialogService, type DialogRef } from '@vfortin/ui';
import type { Mock } from 'vitest';
import { DiagramDialogComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/diagram-dialog.component';
import type { DiagramDialogData } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-dialog-data.interface';
import type { DiagramSource } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-source.interface';
import { DiagramDrawingsService } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/services/diagram-drawings/diagram-drawings.service';
import {
  fakeDrawings,
  wordsOf,
  type FakeDrawings,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

const DESCRIBED: string = 'description: Le site.\nsite: Site\napi: API';

/** Dialog of the running test. */
let dialog: DialogRef<string, DiagramDialogComponent> | null = null;

/** Open dialog and what a test does in it. */
interface Mounted {
  readonly panel: HTMLElement;
  readonly code: HTMLTextAreaElement;
  readonly closed: Mock<(source: string | undefined) => void>;
  readonly type: (source: string) => Promise<void>;
  readonly button: (label: string, within?: ParentNode) => HTMLButtonElement;
  readonly settle: () => Promise<void>;
}

async function settle(): Promise<void> {
  await TestBed.inject<ApplicationRef>(ApplicationRef).whenStable();
  await new Promise((done: (value: unknown) => void): unknown => setTimeout(done));
  await TestBed.inject<ApplicationRef>(ApplicationRef).whenStable();
}

async function open(
  diagram: DiagramSource,
  data: Partial<DiagramDialogData> = {},
  drawings: FakeDrawings = fakeDrawings(),
): Promise<Mounted> {
  TestBed.configureTestingModule({
    providers: [{ provide: DiagramDrawingsService, useValue: drawings }],
  });
  dialog = TestBed.inject<DialogService>(DialogService).open<
    string,
    DiagramDialogData,
    DiagramDialogComponent
  >(DiagramDialogComponent, {
    data: { diagram, locale: 'fr', existing: false, ...data },
    autoFocus: 'dialog',
  });
  const closed: Mock<(source: string | undefined) => void> = vi.fn();
  dialog.closed.subscribe(closed);
  await settle();
  const panel: HTMLElement | null = document.querySelector('[data-slot="dialog-content"]');
  const code: HTMLTextAreaElement | null | undefined = panel?.querySelector('textarea');
  if (!panel || !code) throw new Error('dialog missing');
  return {
    panel,
    code,
    closed,
    settle,
    type: async (source: string): Promise<void> => {
      code.value = source;
      code.dispatchEvent(new Event('input'));
      await settle();
    },
    button: (label: string, within: ParentNode = panel): HTMLButtonElement => {
      const found: HTMLButtonElement | undefined = [
        ...within.querySelectorAll<HTMLButtonElement>('button'),
      ].find((candidate: HTMLButtonElement): boolean => {
        const copy: HTMLElement = candidate.cloneNode(true) as HTMLElement;
        copy.querySelectorAll('kbd').forEach((cap: Element): void => cap.remove());
        return wordsOf(copy) === label;
      });
      if (!found) throw new Error(`${label} missing`);
      return found;
    },
  };
}

/** Presses a key where the focus is. */
const press = (key: string, init: KeyboardEventInit = {}): boolean =>
  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
  );

const titleOf = (panel: HTMLElement): string => wordsOf(panel.querySelector('h2'));
const announced = (panel: HTMLElement): string =>
  wordsOf(panel.querySelector('form > [role="status"]'));

describe('DiagramDialogComponent', (): void => {
  afterEach((): void => {
    // Without the question of a changed code, which nobody would answer.
    if (dialog) dialog.config.closePredicate = (): boolean => true;
    dialog?.close();
    dialog = null;
    document
      .querySelectorAll('.cdk-overlay-container')
      .forEach((node: Element): void => node.remove());
    vi.unstubAllGlobals();
  });

  it('opens on the code beside its drawing and answers the code', async (): Promise<void> => {
    const { button, closed, code, panel, type } = await open({
      language: 'architecture',
      source: DESCRIBED,
    });
    expect(titleOf(panel)).toBe('Architecture');
    expect(document.activeElement).toBe(code);
    expect(code.value).toBe(DESCRIBED);
    expect(
      panel.querySelector('content-diagram-preview content-article-architecture'),
    ).not.toBeNull();
    expect(panel.querySelector('content-architecture-tools')).not.toBeNull();
    expect(wordsOf(panel)).toContain('Code valable');
    expect(announced(panel)).toBe('Dessin à jour.');
    await type(`${DESCRIBED}\nbase: Base\n\n`);
    expect(button('Insérer').type).toBe('submit');
    button('Insérer').click();
    await settle();
    expect(closed).toHaveBeenCalledExactlyOnceWith(`${DESCRIBED}\nbase: Base`);
  });

  it('confirms from the code with Ctrl+Enter, and applies to a diagram that exists', async (): Promise<void> => {
    const { button, closed } = await open(
      { language: 'architecture', source: DESCRIBED },
      { existing: true },
    );
    expect(button('Appliquer').getAttribute('aria-keyshortcuts')).toBe('Control+Enter');
    press('Enter', { ctrlKey: true });
    await settle();
    expect(closed).toHaveBeenCalledExactlyOnceWith(DESCRIBED);
  });

  it('says each error, goes to its line, and still takes the code', async (): Promise<void> => {
    const { button, closed, code, panel, type } = await open({
      language: 'architecture',
      source: DESCRIBED,
    });
    await type(`${DESCRIBED}\nb!`);
    expect(announced(panel)).toBe('Le code a une erreur.');
    expect(code.getAttribute('aria-invalid')).toBe('true');
    expect(code.getAttribute('aria-describedby')).toBe('diagram-problems diagram-keys');
    // The last good drawing stays.
    expect(wordsOf(panel)).toContain('Dernier dessin valable : le code a une erreur.');
    button('Ligne 4 : « b! » n’est pas compris.').click();
    expect(code.value.slice(code.selectionStart, code.selectionEnd)).toBe('b!');
    button('Insérer').click();
    await settle();
    expect(closed).toHaveBeenCalledExactlyOnceWith(`${DESCRIBED}\nb!`);
  });

  it('warns that a description is missing and writes its line', async (): Promise<void> => {
    const { button, code, panel } = await open({
      language: 'architecture',
      source: 'direction: right\nsite: Site',
    });
    expect(wordsOf(panel)).toContain('Il manque la description, demandée pour publier.');
    expect(announced(panel)).toBe('Dessin à jour, description manquante.');
    button('Ajouter la description').click();
    await settle();
    expect(code.value).toBe('direction: right\ndescription: \nsite: Site');
    expect(code.selectionStart).toBe('direction: right\ndescription: '.length);
  });

  it('writes the pieces that its tools ask for', async (): Promise<void> => {
    const { button, code } = await open({ language: 'architecture', source: DESCRIBED });
    button('Lien').click();
    await settle();
    expect(code.value).toBe(`${DESCRIBED}\napi -> site`);
    expect(code.value.slice(code.selectionStart, code.selectionEnd)).toBe('site');
  });

  it('refuses an empty code and gives the example of its kind back', async (): Promise<void> => {
    const { button, closed, code, panel, type } = await open(
      { language: 'mermaid', source: 'pie\n  "a": 1' },
      { locale: 'en' },
    );
    expect(titleOf(panel)).toBe('Répartition');
    await type('  ');
    expect(button('Insérer').disabled).toBe(true);
    press('Enter', { ctrlKey: true });
    await settle();
    expect(closed).not.toHaveBeenCalled();
    expect(wordsOf(panel)).toContain('Le code est vide.');
    // The kind stays the one it was, and the example is in the language of the article.
    expect(titleOf(panel)).toBe('Répartition');
    button('Partir d’un exemple').click();
    await settle();
    expect(code.value).toMatch(/^pie/);
    expect(code.value).toMatch(/accDescr: .* the /i);
    expect(button('Insérer').disabled).toBe(false);
  });

  it('offers the colours, the reminder and the official syntax of a kind of Mermaid', async (): Promise<void> => {
    const { button, code, panel, type } = await open({
      language: 'mermaid',
      source: 'flowchart LR\n  a[Un] --> b[Deux]',
    });
    expect(titleOf(panel)).toBe('Organigramme');
    expect(panel.querySelector('content-architecture-tools')).toBeNull();
    button('Succès').click();
    await settle();
    expect(code.value).toBe('flowchart LR\n  a[Un] --> b[Deux]:::success');
    const link: HTMLAnchorElement | null = panel.querySelector('a[target="_blank"]');
    expect(link?.href).toBe('https://mermaid.js.org/syntax/flowchart.html');
    expect(wordsOf(link)).toBe('Syntaxe complète, en anglais, dans un nouvel onglet');
    button('Aide-mémoire').click();
    await settle();
    expect(panel.querySelector('dt')?.textContent).toBe('flowchart LR');

    // A kind that the menu does not offer has neither, but the whole reference.
    await type('journey\n  title Un jour');
    expect(titleOf(panel)).toBe('Organigramme');
  });

  it('takes a kind of Mermaid that the menu does not offer', async (): Promise<void> => {
    const { panel } = await open({ language: 'mermaid', source: 'journey\n  title Un jour' });
    expect(titleOf(panel)).toBe('Schéma Mermaid');
    expect(panel.querySelector('content-mermaid-tools')).toBeNull();
    expect(panel.querySelector<HTMLAnchorElement>('a[target="_blank"]')?.href).toBe(
      'https://mermaid.js.org/intro/syntax-reference.html',
    );
  });

  it('never loses a changed code without a question', async (): Promise<void> => {
    const { button, closed, code, type } = await open({
      language: 'architecture',
      source: DESCRIBED,
    });
    const question = (): HTMLElement | null =>
      document.querySelector<HTMLElement>('[data-slot="alert-dialog-content"]');
    await type(`${DESCRIBED}x`);
    // The first Escape gives Tab back to the page, the next one asks to leave.
    press('Escape');
    await settle();
    expect(question()).toBeNull();
    press('Escape');
    await settle();
    expect(wordsOf(question())).toContain('Abandonner ce schéma ?');
    expect(wordsOf(question())).toContain('Son code sera perdu.');
    button('Continuer', question() ?? undefined).click();
    await settle();
    expect(closed).not.toHaveBeenCalled();
    expect(code.value).toBe(`${DESCRIBED}x`);
    button('Annuler').click();
    await settle();
    button('Abandonner', question() ?? undefined).click();
    await settle();
    expect(closed).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it('gives its code to the article when the Back button of the browser takes it away', async (): Promise<void> => {
    const { closed, type } = await open({ language: 'architecture', source: DESCRIBED });
    await type(`${DESCRIBED}\nbase: Base\n`);
    const leaving: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);
    window.dispatchEvent(new PopStateEvent('popstate'));
    await settle();
    expect(closed).toHaveBeenCalledExactlyOnceWith(`${DESCRIBED}\nbase: Base`);
    expect(document.querySelector('[data-slot="alert-dialog-content"]')).toBeNull();
  });

  it('closes with nothing on a step back when nothing would be lost', async (): Promise<void> => {
    const { closed, type } = await open({ language: 'architecture', source: DESCRIBED });
    const leaving: Event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(false);
    // An emptied code is nothing that the article could keep.
    await type('');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await settle();
    expect(closed).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it('closes at once while nothing was written', async (): Promise<void> => {
    const { button, closed } = await open({ language: 'architecture', source: DESCRIBED });
    button('Annuler').click();
    await settle();
    expect(closed).toHaveBeenCalledExactlyOnceWith(undefined);
  });

  it('shows one pane at a time on a phone, without its keyboard at the opening', async (): Promise<void> => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query.includes('coarse'),
      addEventListener: (): void => undefined,
      removeEventListener: (): void => undefined,
    }));
    const { button, code, panel } = await open({ language: 'architecture', source: DESCRIBED });
    expect(document.activeElement).not.toBe(code);
    const hidden = (selector: string): boolean =>
      panel.querySelector(selector)?.closest('[data-hidden]') !== null;
    expect([hidden('textarea'), hidden('content-diagram-preview')]).toEqual([false, true]);
    button('Aperçu').click();
    await settle();
    expect([hidden('textarea'), hidden('content-diagram-preview')]).toEqual([true, false]);
    button('Code').click();
    await settle();
    expect([hidden('textarea'), hidden('content-diagram-preview')]).toEqual([false, true]);
  });

  it('says that the preview does not answer, and takes the code all the same', async (): Promise<void> => {
    const drawings: FakeDrawings = fakeDrawings((): null => null);
    drawings.draw.mockResolvedValue({ state: 'unreachable' });
    const { button, closed, panel } = await open(
      { language: 'architecture', source: DESCRIBED },
      {},
      drawings,
    );
    await vi.waitFor(async (): Promise<void> => {
      await settle();
      expect(wordsOf(panel)).toContain('L’aperçu ne répond pas : le code n’est pas vérifié.');
    });
    expect(announced(panel)).toBe('L’aperçu ne répond pas.');
    drawings.draw.mockImplementation(fakeDrawings().draw);
    button('Réessayer').click();
    await vi.waitFor(async (): Promise<void> => {
      await settle();
      expect(wordsOf(panel)).toContain('Code valable');
    });
    button('Insérer').click();
    await settle();
    expect(closed).toHaveBeenCalledExactlyOnceWith(DESCRIBED);
  });
});
