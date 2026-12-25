import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { keepRowFocus } from '@internal/content-web-feature-admin/lib/utils/keep-row-focus/keep-row-focus.utils';

/**
 * Function mount
 *
 * @description
 * Adds a list of rows, each with its menu button, and a creation link to the document.
 *
 * @param {readonly string[]} ids - Rows.
 *
 * @returns {HTMLElement} List.
 */
function mount(ids: readonly string[]): HTMLElement {
  document.body.innerHTML = `<a id="create" href="#"></a><ol>${ids
    .map((id: string): string => `<li><button id="${id}" data-entry-actions="${id}"></button></li>`)
    .join('')}</ol>`;
  return document.querySelector('ol') as HTMLElement;
}

/**
 * Function remove
 *
 * @description
 * Removes a row whose menu button holds the focus, as a confirmed deletion does.
 *
 * @param {HTMLElement} list - List.
 * @param {string} id - Row.
 * @param {() => void} [meanwhile] - What the user does before the answer.
 */
function remove(list: HTMLElement, id: string, meanwhile?: () => void): void {
  const trigger: HTMLElement | null = list.querySelector(`#${id}`);
  trigger?.focus();
  const keep: () => void = keepRowFocus(
    list,
    trigger,
    (): HTMLElement | null => document.querySelector('#create'),
    TestBed.inject<Injector>(Injector),
  );
  meanwhile?.();
  trigger?.closest('li')?.remove();
  keep();
  TestBed.tick();
}

describe('keepRowFocus', (): void => {
  afterEach((): void => {
    document.body.replaceChildren();
  });

  it('focuses the row that took the place of the removed one, or the last one', (): void => {
    const list: HTMLElement = mount(['a', 'b', 'c']);
    remove(list, 'b');
    expect(document.activeElement?.id).toBe('c');
    remove(list, 'c');
    expect(document.activeElement?.id).toBe('a');
  });

  it('focuses the fallback once the list is empty', (): void => {
    remove(mount(['a']), 'a');
    expect(document.activeElement?.id).toBe('create');
  });

  it('leaves the focus where the user moved it meanwhile', (): void => {
    const list: HTMLElement = mount(['a', 'b', 'c']);
    remove(list, 'a', (): void => list.querySelector<HTMLElement>('#c')?.focus());
    expect(document.activeElement?.id).toBe('c');
  });
});
