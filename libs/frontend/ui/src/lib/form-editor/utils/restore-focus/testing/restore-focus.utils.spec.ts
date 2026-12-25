import { Component, Injector, inject } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { restoreFocus } from '@internal/ui/lib/form-editor/utils/restore-focus/restore-focus.utils';

/**
 * Component PageComponent
 * @class PageComponent
 *
 * @description
 * Page left before the answer that it waits for.
 */
@Component({ template: '<button>Réessayer</button>' })
class PageComponent {
  /** Injector of the page. */
  public readonly injector: Injector = inject<Injector>(Injector);
}

/**
 * Function lose
 *
 * @description
 * Removes the focused button of a group, then asks for the focus in what is left.
 *
 * @param {string} selector - Places asked for.
 * @param {() => void} [meanwhile] - What the user does before the rendering.
 *
 * @returns {string | undefined} Id of the element that has the focus afterwards.
 */
function lose(selector: string, meanwhile?: () => void): string | undefined {
  document.body.innerHTML =
    '<div><button id="gone"></button><p hidden><button id="hidden"></button></p><button id="first"></button><button id="second"></button></div>';
  const root: HTMLElement = document.querySelector('div') as HTMLElement;
  root.querySelector<HTMLElement>('#gone')?.focus();
  root.querySelector('#gone')?.remove();
  meanwhile?.();
  restoreFocus(root, selector, TestBed.inject<Injector>(Injector));
  TestBed.tick();
  return document.activeElement?.id;
}

describe('restoreFocus', (): void => {
  afterEach((): void => {
    document.body.replaceChildren();
  });

  it('gives a lost focus to the first match that shows', (): void => {
    expect(lose('button')).toBe('first');
    expect(lose('#second, #missing')).toBe('second');
  });

  it('leaves the focus where the user moved it meanwhile', (): void => {
    expect(
      lose('#first', (): void => document.querySelector<HTMLElement>('#second')?.focus()),
    ).toBe('second');
  });

  it('does nothing when the place is not there', (): void => {
    lose('#missing');
    expect(document.activeElement).toBe(document.body);
  });

  it('does nothing once the page is left', (): void => {
    const fixture: ComponentFixture<PageComponent> = TestBed.createComponent(PageComponent);
    const { injector }: PageComponent = fixture.componentInstance;
    fixture.destroy();
    expect((): void =>
      restoreFocus(fixture.nativeElement as HTMLElement, 'button', injector),
    ).not.toThrow();
  });
});
