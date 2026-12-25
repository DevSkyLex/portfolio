import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { DiagramProblemsComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-problems/diagram-problems.component';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';
import { wordsOf } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

const problem = (line: number | null, detail: string | null = null): DiagramProblem => ({
  line,
  text: 'Il manque un texte.',
  detail,
});

async function mount(...problems: DiagramProblem[]): Promise<{
  readonly fixture: ComponentFixture<DiagramProblemsComponent>;
  readonly root: HTMLElement;
  readonly entries: () => readonly HTMLButtonElement[];
}> {
  const fixture: ComponentFixture<DiagramProblemsComponent> =
    TestBed.createComponent(DiagramProblemsComponent);
  fixture.componentRef.setInput('problems', problems);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    root,
    entries: (): readonly HTMLButtonElement[] => [
      ...root.querySelectorAll<HTMLButtonElement>('li > button'),
    ],
  };
}

describe('DiagramProblemsComponent', (): void => {
  it('says each error with its line and goes to it', async (): Promise<void> => {
    const { entries, fixture } = await mount(problem(4), problem(9));
    const lines: number[] = [];
    fixture.componentInstance.lineRequested.subscribe((line: number): unknown => lines.push(line));
    expect(entries().map(wordsOf)).toEqual([
      'Ligne 4 : Il manque un texte.',
      'Ligne 9 : Il manque un texte.',
    ]);
    entries()[1]?.click();
    expect(lines).toEqual([9]);
  });

  it('counts the errors that it does not list', async (): Promise<void> => {
    const { entries, fixture, root } = await mount(...[1, 2, 3, 4].map((line) => problem(line)));
    expect(entries()).toHaveLength(3);
    expect(wordsOf(root.querySelector(':scope > p'))).toBe('Une autre erreur suit.');
    fixture.componentRef.setInput('limit', 1);
    await fixture.whenStable();
    expect(wordsOf(root.querySelector(':scope > p'))).toBe('3 autres erreurs suivent.');
    fixture.componentRef.setInput('problems', [problem(1)]);
    await fixture.whenStable();
    expect(root.querySelector(':scope > p')).toBeNull();
  });

  it('folds the message of Mermaid, and cannot go to a line that it does not tell', async (): Promise<void> => {
    const { entries, fixture, root } = await mount(problem(null, 'Parse error: got SQE'));
    expect(entries()[0]?.disabled).toBe(true);
    expect(wordsOf(entries()[0])).toBe('Il manque un texte.');
    const trigger: HTMLButtonElement | null = root.querySelector('[aria-expanded]');
    expect(wordsOf(trigger)).toBe('Message de Mermaid');
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    trigger?.click();
    await fixture.whenStable();
    expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    const message: HTMLElement | null = root.querySelector('pre');
    expect(message?.textContent).toBe('Parse error: got SQE');
    // A long message scrolls: the keyboard reaches it, in its language.
    expect([message?.tabIndex, message?.lang]).toEqual([0, 'en']);
  });
});
