import { LOCALE_ID } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { AdminProject } from '@vfortin/content-web-data-access/admin';
import type { SortableMove } from '@vfortin/ui';
import { NOTES, publication } from '@internal/content-web-feature-admin/lib/testing/publications';
import { ProjectOrderDataviewComponent } from '@internal/content-web-feature-admin/lib/ui/dataviews/project-order-dataview/project-order-dataview.component';

/** Rendered list and what it reported. */
interface Harness {
  readonly fixture: ComponentFixture<ProjectOrderDataviewComponent>;
  readonly root: HTMLElement;
  readonly moves: SortableMove[];
}

describe('ProjectOrderDataviewComponent', (): void => {
  beforeEach((): void => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  });

  /**
   * Function mount
   *
   * @description
   * Renders the order of the supplied publications and keeps the moves it reports.
   *
   * @param {readonly AdminProject[]} projects - Publications, in the stored order.
   * @param {boolean} [loading] - Whether they are still loading.
   *
   * @returns {Promise<Harness>} The list and its moves.
   */
  const mount = async (
    projects: readonly AdminProject[],
    loading: boolean = false,
  ): Promise<Harness> => {
    const fixture: ComponentFixture<ProjectOrderDataviewComponent> = TestBed.createComponent(
      ProjectOrderDataviewComponent,
    );
    const moves: SortableMove[] = [];
    fixture.componentInstance.moved.subscribe((move: SortableMove): void => {
      moves.push(move);
    });
    fixture.componentRef.setInput('projects', projects);
    fixture.componentRef.setInput('loading', loading);
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement, moves };
  };

  /**
   * Function press
   *
   * @description
   * Presses an arrow key on the grip of a publication.
   *
   * @param {HTMLElement} root - Rendered list.
   * @param {string} id - Identifier of the publication.
   * @param {string} key - Key.
   *
   * @returns {void}
   */
  const press = (root: HTMLElement, id: string, key: string): void => {
    const grip: HTMLButtonElement | null = root.querySelector<HTMLButtonElement>(
      `button[data-entry-handle="${id}"]`,
    );
    if (!grip) throw new Error(`${id} grip missing`);
    grip.focus();
    grip.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  };

  /** Titles of each list, under its name. */
  const lists = (root: HTMLElement): [string | null, string[]][] =>
    [...root.querySelectorAll('ol')].map((list: Element): [string | null, string[]] => [
      list.getAttribute('aria-label'),
      [...list.querySelectorAll('[data-slot="order-title"]')].map(
        (title: Element): string => title.textContent?.trim() ?? '',
      ),
    ]);

  it('names the articles and the projects, in the order of the site, when there are both', async (): Promise<void> => {
    const { root } = await mount([
      publication('a'),
      publication('n', { taxonomy: NOTES }),
      publication('b', { status: 'draft' }),
    ]);
    expect(lists(root)).toEqual([
      ['Articles', ['Titre n']],
      ['Projets', ['Titre a', 'Titre b']],
    ]);
    expect(
      [...root.querySelectorAll('h2')].map((h: Element): string => h.textContent?.trim() ?? ''),
    ).toEqual(['Articles', 'Projets']);
    // Only what the site does not show yet carries a status.
    expect(
      [...root.querySelectorAll('[data-slot="order-row"]')].map((row: Element): boolean =>
        (row.textContent ?? '').includes('Brouillon'),
      ),
    ).toEqual([false, false, true]);
    expect(root.querySelector('[data-slot="order-hint"]')?.textContent?.trim()).toBe(
      'La page Articles du site suit cet ordre. L’accueil montre les quatre premiers projets, en commençant par celui mis en avant.',
    );
  });

  it('shows one list without a heading, and does not speak of the home page, for articles alone', async (): Promise<void> => {
    const { root } = await mount([
      publication('m', { taxonomy: NOTES }),
      publication('n', { taxonomy: NOTES }),
    ]);
    expect(lists(root)).toEqual([['Articles', ['Titre m', 'Titre n']]]);
    expect(root.querySelector('h2')).toBeNull();
    expect(root.querySelector('[data-slot="order-hint"]')?.textContent?.trim()).toBe(
      'La page Articles du site suit cet ordre.',
    );
  });

  it('reports a move within a part in the places of the complete list', async (): Promise<void> => {
    const { root, moves } = await mount([
      publication('a'),
      publication('n', { taxonomy: NOTES }),
      publication('b'),
      publication('m', { taxonomy: NOTES }),
    ]);
    press(root, 'a', 'ArrowDown');
    press(root, 'm', 'ArrowUp');
    expect(moves).toEqual([
      { previousIndex: 0, currentIndex: 2, keyboard: true },
      { previousIndex: 3, currentIndex: 1, keyboard: true },
    ]);
  });

  it('keeps the rows still while a move is being written, without taking the focus of the grip', async (): Promise<void> => {
    const { fixture, root, moves } = await mount([publication('a'), publication('b')]);
    fixture.componentRef.setInput('writing', true);
    await fixture.whenStable();
    press(root, 'a', 'ArrowDown');
    expect(moves).toEqual([]);
    const grip: Element | null = document.activeElement;
    expect(grip?.getAttribute('aria-label')).toBe('Déplacer «\u00a0Titre a\u00a0»');
    expect(grip?.getAttribute('aria-disabled')).toBe('true');
    expect((grip as HTMLButtonElement | null)?.disabled).toBe(false);
  });

  it('holds the place of the rows while the list loads', async (): Promise<void> => {
    const { root } = await mount([], true);
    expect(root.querySelector('[role="status"]')?.textContent?.trim()).toBe(
      'Chargement des articles…',
    );
    expect(root.querySelectorAll('ol')).toHaveLength(0);
  });
});
