import type { MockInstance } from 'vitest';
import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  firstError,
  focusError,
  focusFirstError,
} from '@internal/content-web-feature-admin/lib/utils/focus-error/focus-error.utils';

/**
 * Function mount
 *
 * @description
 * Adds an element holding the markup to the document.
 *
 * @param {string} html - Markup.
 *
 * @returns {HTMLElement} Element.
 */
function mount(html: string): HTMLElement {
  const root: HTMLElement = document.createElement('div');
  root.innerHTML = html;
  document.body.append(root);
  return root;
}

describe('focus-error utils', (): void => {
  afterEach((): void => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('finds the first control in error, passing over the hidden parts', (): void => {
    const root: HTMLElement = mount(`
      <input id="valid" />
      <div hidden><input id="other-language" aria-invalid="true" /></div>
      <input id="first" aria-invalid="true" />
      <input id="second" aria-invalid="true" />`);
    expect(firstError(root)?.id).toBe('first');
    expect(firstError(mount('<input aria-invalid="false" />'))).toBeNull();
    expect(firstError(null)).toBeNull();
  });

  it('focuses without the native jump, then scrolls clear of the sticky bars', (): void => {
    const root: HTMLElement = mount('<input id="field" />');
    const field: HTMLInputElement | null = root.querySelector('input');
    if (!field) throw new Error('field missing');
    const focus: MockInstance<HTMLInputElement['focus']> = vi.spyOn(field, 'focus');
    let margin: string = '';
    const scroll: MockInstance<HTMLInputElement['scrollIntoView']> = vi
      .spyOn(field, 'scrollIntoView')
      .mockImplementation((): void => {
        margin = field.style.scrollMarginBlock;
      });
    focusError(field);
    expect(document.activeElement).toBe(field);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
    expect(margin).toBe('2rem');
    expect(field.style.scrollMarginBlock).toBe('');
  });

  it('brings the message or the given part of a control taller than the window to its middle', (): void => {
    const root: HTMLElement = mount(
      '<div id="article" tabindex="-1"><p id="fault"></p></div><p id="article-error"></p>',
    );
    const scrolled: (string | ScrollIntoViewOptions | boolean | undefined)[] = [];
    vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (
      this: HTMLElement,
      options?: ScrollIntoViewOptions | boolean,
    ): void {
      scrolled.push(this.id, options);
    });
    const article: HTMLElement = root.querySelector<HTMLElement>('#article') as HTMLElement;
    const fault: HTMLElement = root.querySelector<HTMLElement>('#fault') as HTMLElement;
    const height: MockInstance = vi
      .spyOn(article, 'offsetHeight', 'get')
      .mockReturnValue(window.innerHeight);

    focusError(article);
    expect(document.activeElement).toBe(article);
    expect(scrolled.splice(0)).toEqual(['article-error', { block: 'center' }]);
    focusError(article, fault);
    expect(document.activeElement).toBe(article);
    expect(scrolled.splice(0)).toEqual(['fault', { block: 'center' }]);

    // A control that shows whole comes with its message: the part is not needed.
    height.mockReturnValue(120);
    focusError(article, fault);
    expect(scrolled.splice(0)).toEqual(['article', { block: 'nearest' }]);
    // Without a message to show, a tall control scrolls itself.
    height.mockReturnValue(window.innerHeight);
    root.querySelector('#article-error')?.remove();
    focusError(article);
    expect(scrolled).toEqual(['article', { block: 'nearest' }]);
  });

  it('leaves the focus to a dialog open over the field', (): void => {
    const root: HTMLElement = mount('<div aria-hidden="true"><input id="field" /></div>');
    focusError(root.querySelector('input') as HTMLInputElement);
    expect(document.activeElement).toBe(document.body);
  });

  it('waits for the render that shows the error, and keeps the focus without one', (): void => {
    const root: HTMLElement = mount('<button id="save"></button><input id="field" />');
    root.querySelector<HTMLButtonElement>('#save')?.focus();
    const injector: Injector = TestBed.inject<Injector>(Injector);
    focusFirstError(root, injector);
    TestBed.tick();
    expect(document.activeElement?.id).toBe('save');

    focusFirstError(root, injector);
    root.querySelector('#field')?.setAttribute('aria-invalid', 'true');
    expect(document.activeElement?.id).toBe('save');
    TestBed.tick();
    expect(document.activeElement?.id).toBe('field');
  });
});
