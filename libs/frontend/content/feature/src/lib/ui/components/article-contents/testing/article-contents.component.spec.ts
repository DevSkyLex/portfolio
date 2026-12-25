import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { Mock } from 'vitest';
import { ArticleContentsComponent } from '@internal/content-web-feature/lib/ui/components/article-contents/article-contents.component';

const SECTIONS: readonly { id: string; label: string; blocks: [] }[] = [
  { id: 'contexte', label: 'Contexte', blocks: [] },
  { id: 'resultat', label: 'Résultat', blocks: [] },
];

describe('ArticleContentsComponent', (): void => {
  /** Height of an entry: 0 while the list is hidden. */
  let height: number = 0;
  let resize: () => void = (): void => undefined;
  const disconnect: Mock<() => void> = vi.fn();

  const render = async (): Promise<ComponentFixture<ArticleContentsComponent>> => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture: ComponentFixture<ArticleContentsComponent> =
      TestBed.createComponent(ArticleContentsComponent);
    fixture.componentRef.setInput('sections', SECTIONS);
    fixture.componentRef.setInput('active', 'contexte');
    await fixture.whenStable();
    return fixture;
  };

  const bar = (fixture: ComponentFixture<ArticleContentsComponent>): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '[data-slot="contents-mark"]',
    );

  beforeEach((): void => {
    height = 36;
    disconnect.mockClear();
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation((): number => height);
    vi.spyOn(HTMLElement.prototype, 'offsetTop', 'get').mockImplementation(function (
      this: HTMLElement,
    ): number {
      return this.textContent === 'Résultat' ? 36 : 0;
    });
    vi.stubGlobal(
      'ResizeObserver',
      class implements ResizeObserver {
        public readonly unobserve: ResizeObserver['unobserve'] = vi.fn();
        public readonly disconnect: ResizeObserver['disconnect'] = disconnect;

        public constructor(callback: ResizeObserverCallback) {
          resize = (): void => callback([], this);
        }

        public readonly observe: ResizeObserver['observe'] = vi.fn();
      },
    );
  });

  afterEach((): void => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('moves one bar from the entry that was read to the next', async (): Promise<void> => {
    const fixture: ComponentFixture<ArticleContentsComponent> = await render();
    const mark: HTMLElement | null = bar(fixture);
    expect(mark?.style.translate).toBe('0 6px');
    expect(mark?.style.scale).toBe('1 24');
    expect(mark?.getAttribute('aria-hidden')).toBe('true');

    fixture.componentRef.setInput('active', 'resultat');
    await fixture.whenStable();
    expect(bar(fixture)).toBe(mark);
    expect(mark?.style.translate).toBe('0 42px');
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('a[aria-current="true"]')?.textContent).toBe('Résultat');
  });

  it('leaves the mark to the link while the list cannot be measured', async (): Promise<void> => {
    height = 0;
    const fixture: ComponentFixture<ArticleContentsComponent> = await render();
    const link: Element | null = (fixture.nativeElement as HTMLElement).querySelector('a');
    expect(bar(fixture)).toBeNull();
    expect(link?.className).toContain('aria-[current]:before:bg-brand');

    height = 56;
    resize();
    await fixture.whenStable();
    expect(bar(fixture)?.style.scale).toBe('1 44');
    expect(link?.className).not.toContain('aria-[current]:before:bg-brand');

    fixture.destroy();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
