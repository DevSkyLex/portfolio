import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MermaidToolsComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/components/mermaid-tools/mermaid-tools.component';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';
import { wordsOf } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

const SOURCE: string = 'flowchart LR\n  demande[Demande]:::success --> etude[Étude]';

async function mount(caret: number): Promise<{
  readonly fixture: ComponentFixture<MermaidToolsComponent>;
  readonly edits: SourceEdit[];
  readonly text: () => string;
  readonly buttons: () => readonly HTMLButtonElement[];
}> {
  const fixture: ComponentFixture<MermaidToolsComponent> =
    TestBed.createComponent(MermaidToolsComponent);
  const edits: SourceEdit[] = [];
  fixture.componentInstance.edited.subscribe((edit: SourceEdit): unknown => edits.push(edit));
  fixture.componentRef.setInput('source', SOURCE);
  fixture.componentRef.setInput('kind', 'flowchart');
  fixture.componentRef.setInput('caret', caret);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    edits,
    text: (): string => wordsOf(root.querySelector('p')),
    buttons: (): readonly HTMLButtonElement[] => [...root.querySelectorAll('button')],
  };
}

describe('MermaidToolsComponent', (): void => {
  it('names the box of the caret and shows its colour', async (): Promise<void> => {
    const { buttons, edits, text } = await mount(SOURCE.indexOf('demande'));
    expect(text()).toBe('Couleur de « demande »');
    expect(
      buttons().map(
        (button: HTMLButtonElement): string =>
          `${wordsOf(button)} ${button.getAttribute('aria-pressed')}`,
      ),
    ).toEqual(['Accent false', 'Succès true', 'Échec false', 'Discret false']);
    // Another colour takes its place; the same one is taken away.
    buttons()[2]?.click();
    buttons()[1]?.click();
    expect(
      edits.map(
        ({ from, text: written, to }: SourceEdit): string =>
          (SOURCE.slice(0, from) + written + SOURCE.slice(to)).split('\n')[1]?.trim() ?? '',
      ),
    ).toEqual(['demande[Demande]:::danger --> etude[Étude]', 'demande[Demande] --> etude[Étude]']);
  });

  it('says what to do while the caret is on no box', async (): Promise<void> => {
    const { buttons, fixture, text } = await mount(3);
    expect(text()).toBe('Couleur d’une boîte : placez le curseur sur son nom');
    expect(buttons().every((button: HTMLButtonElement): boolean => button.disabled)).toBe(true);
    fixture.componentRef.setInput('caret', SOURCE.indexOf('etude'));
    await fixture.whenStable();
    expect(text()).toBe('Couleur de « etude »');
    expect(buttons().some((button: HTMLButtonElement): boolean => button.disabled)).toBe(false);
  });
});
