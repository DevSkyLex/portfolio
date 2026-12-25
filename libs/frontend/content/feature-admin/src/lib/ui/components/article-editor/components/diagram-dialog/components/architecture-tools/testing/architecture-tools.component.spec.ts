import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { SiteLocale } from '@vfortin/content-web-data-access/admin';
import { ArchitectureToolsComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/components/architecture-tools/architecture-tools.component';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';
import { wordsOf } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/testing/diagram-fixtures';

const SOURCE: string = 'site: Site\napi: API';

/** Rendered tools, with the changes that they asked for. */
interface Mounted {
  readonly fixture: ComponentFixture<ArchitectureToolsComponent>;
  readonly root: HTMLElement;
  readonly edits: SourceEdit[];
  readonly button: (label: string) => HTMLButtonElement;
  readonly search: () => HTMLInputElement;
}

async function mount(source: string, caret: number, locale: SiteLocale = 'fr'): Promise<Mounted> {
  const fixture: ComponentFixture<ArchitectureToolsComponent> = TestBed.createComponent(
    ArchitectureToolsComponent,
  );
  const edits: SourceEdit[] = [];
  fixture.componentInstance.edited.subscribe((edit: SourceEdit): unknown => edits.push(edit));
  fixture.componentRef.setInput('source', source);
  fixture.componentRef.setInput('caret', caret);
  fixture.componentRef.setInput('locale', locale);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    root,
    edits,
    button: (label: string): HTMLButtonElement => {
      const found: HTMLButtonElement | undefined = [...root.querySelectorAll('button')].find(
        (candidate: HTMLButtonElement): boolean => wordsOf(candidate) === label,
      );
      if (!found) throw new Error(`${label} missing`);
      return found;
    },
    search: (): HTMLInputElement => {
      const input: HTMLInputElement | null = root.querySelector('input');
      if (!input) throw new Error('search missing');
      return input;
    },
  };
}

describe('ArchitectureToolsComponent', (): void => {
  it('asks for a piece at the caret, in the language of the article', async (): Promise<void> => {
    const { button, edits, root } = await mount(SOURCE, 0, 'en');
    expect(root.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe(
      'Ajouter au schéma',
    );
    for (const label of ['Élément', 'Base de données', 'Personne', 'Groupe', 'Lien'])
      button(label).click();
    expect(edits.map(({ text }: SourceEdit): string => text)).toEqual([
      '\nelement: Element',
      '\ndatabase: Database {icon: database; shape: store}',
      '\nperson: Person {icon: user; shape: person}',
      '\ngroup: Group {\n  element: Element\n}',
      '\nsite -> api',
    ]);
  });

  it('leaves the focus to the code, and a link to two elements', async (): Promise<void> => {
    const { button, fixture } = await mount('site: Site', 0);
    expect(button('Lien').disabled).toBe(true);
    const press: MouseEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    button('Élément').dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
    fixture.componentRef.setInput('source', SOURCE);
    await fixture.whenStable();
    expect(button('Lien').disabled).toBe(false);
  });

  it('says to which element the logo goes', async (): Promise<void> => {
    const { fixture, search } = await mount(`${SOURCE}\n`, 3);
    const hint = (): string => search().placeholder.replaceAll('\u00a0', ' ');
    expect(hint()).toBe('Chercher un logo pour « site »');
    expect(search().getAttribute('aria-label')).toBe(search().placeholder);
    fixture.componentRef.setInput('caret', SOURCE.length + 1);
    await fixture.whenStable();
    expect(hint()).toBe('Chercher un logo pour un nouvel élément');
  });

  it('finds a logo by its name or a role by its word, and gives it to the element', async (): Promise<void> => {
    const { edits, fixture, search } = await mount(SOURCE, 3);
    const pick = async (text: string): Promise<string | undefined> => {
      search().value = text;
      search().dispatchEvent(new Event('input'));
      await fixture.whenStable();
      search().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await fixture.whenStable();
      return edits.at(-1)?.text;
    };
    await expect(pick('angul')).resolves.toBe(' {icon: angular}');
    // The field is ready for the next search.
    expect(search().value).toBe('');
    await expect(pick('cadenas')).resolves.toBe(' {icon: lock}');
    await pick('introuvable');
    expect(edits).toHaveLength(2);
  });
});
