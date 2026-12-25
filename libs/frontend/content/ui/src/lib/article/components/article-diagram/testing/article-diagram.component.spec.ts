import { TestBed, type ComponentFixture } from '@angular/core/testing';
import mermaid, { type MermaidConfig, type RenderResult } from 'mermaid';
import { ArticleDiagramComponent } from '@internal/content-web-ui/lib/article/components/article-diagram/article-diagram.component';

vi.mock('mermaid', () => ({ default: { initialize: vi.fn(), render: vi.fn() } }));

const SOURCE: string = 'flowchart LR\n  Browser --> API';
const IMAGE: RenderResult = {
  diagramType: 'flowchart-v2',
  svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"><desc>Request flow</desc></svg>',
};

function mount(source: string): ComponentFixture<ArticleDiagramComponent> {
  const fixture: ComponentFixture<ArticleDiagramComponent> =
    TestBed.createComponent(ArticleDiagramComponent);
  fixture.componentRef.setInput('source', source);
  fixture.detectChanges();
  return fixture;
}

describe('ArticleDiagramComponent', (): void => {
  beforeEach((): void => {
    vi.resetAllMocks();
    vi.mocked(mermaid.render).mockResolvedValue(IMAGE);
    document.documentElement.setAttribute('data-theme', 'dark');
  });

  afterEach((): void => document.documentElement.removeAttribute('data-theme'));

  it('replaces the readable source with an accessible image and redraws it in the new theme', async (): Promise<void> => {
    const root: HTMLElement = mount(SOURCE).nativeElement;
    expect(root.querySelector('code')?.textContent).toBe(SOURCE);
    await vi.waitFor((): void => {
      const image: HTMLImageElement | null = root.querySelector('img');
      expect(image?.alt).toBe('Request flow');
      expect(image?.width).toBe(240);
      expect(image?.height).toBe(80);
      expect(image?.src).toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(IMAGE.svg)}`);
    });
    expect(root.querySelector('code')).toBeNull();
    expect(vi.mocked(mermaid.render).mock.lastCall?.[2]?.isConnected).toBe(false);

    document.documentElement.setAttribute('data-theme', 'light');
    await vi.waitFor((): void => expect(mermaid.render).toHaveBeenCalledTimes(2));
    expect(mermaid.initialize).toHaveBeenLastCalledWith(
      expect.objectContaining({
        securityLevel: 'strict',
        themeVariables: expect.objectContaining({ darkMode: false }),
      }),
    );
  });

  it('redraws when the reader asks for more contrast or for another font (D60)', async (): Promise<void> => {
    const root: HTMLElement = document.documentElement;
    mount(SOURCE);
    await vi.waitFor((): void => expect(mermaid.render).toHaveBeenCalledTimes(1));
    root.setAttribute('data-contrast', 'more');
    await vi.waitFor((): void => expect(mermaid.render).toHaveBeenCalledTimes(2));
    root.setAttribute('data-font', 'legible');
    await vi.waitFor((): void => expect(mermaid.render).toHaveBeenCalledTimes(3));
    root.removeAttribute('data-contrast');
    root.removeAttribute('data-font');
  });

  it('waits for the reader to come near before it loads the drawing, then draws them all', async (): Promise<void> => {
    const notify: ((isIntersecting: boolean) => void)[] = [];
    const disconnect: ReturnType<typeof vi.fn> = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        public readonly observe: ReturnType<typeof vi.fn> = vi.fn();
        public readonly disconnect: ReturnType<typeof vi.fn> = disconnect;

        public constructor(callback: IntersectionObserverCallback) {
          notify.push((isIntersecting: boolean): void =>
            callback([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver),
          );
        }
      },
    );
    try {
      const fixture: ComponentFixture<ArticleDiagramComponent> = mount(SOURCE);
      mount(`${SOURCE}\n  API --> Database`);
      notify[0]?.(false);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('code')?.textContent).toBe(SOURCE);
      expect(mermaid.render).not.toHaveBeenCalled();
      notify[0]?.(true);
      await vi.waitFor((): void => expect(mermaid.render).toHaveBeenCalledTimes(2));
      expect(disconnect).toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('lays the nodes on the card surface and measures them with the font of the page', async (): Promise<void> => {
    const root: HTMLElement = document.documentElement;
    const tokens: readonly (readonly [string, string])[] = [
      ['--surface', '#090909'],
      ['--surface-raised', '#111111'],
      ['--border-strong', '#666666'],
      ['--font-sans', "'Geist Variable', system-ui"],
    ];
    for (const [name, value] of tokens) root.style.setProperty(name, value);
    try {
      mount(SOURCE);
      await vi.waitFor((): void => expect(mermaid.render).toHaveBeenCalledTimes(1));
      expect(mermaid.initialize).toHaveBeenLastCalledWith(
        expect.objectContaining({
          fontFamily: "'Geist Variable', system-ui",
          themeVariables: expect.objectContaining({
            background: '#111111',
            edgeLabelBackground: '#111111',
            primaryColor: '#090909',
            primaryBorderColor: '#666666',
          }),
        }),
      );
    } finally {
      for (const [name] of tokens) root.style.removeProperty(name);
    }
  });

  it('wraps the messages of a sequence so that the drawing stays narrow', async (): Promise<void> => {
    mount('sequenceDiagram\n  A->>B: Long message');
    await vi.waitFor((): void => expect(mermaid.render).toHaveBeenCalledTimes(1));
    const sequence: MermaidConfig['sequence'] = vi.mocked(mermaid.initialize).mock.lastCall?.[0]
      .sequence;
    expect(sequence?.wrap).toBe(true);
    // Mermaid draws the lines of a wrapped message over each other without a padding.
    expect(sequence?.wrapPadding).toBeGreaterThan(0);
    // Three participants are whole at the smallest scale of the viewer, in the 294 px that a phone of 360 px leaves it.
    const width = (config: MermaidConfig['sequence']): number =>
      3 * (config?.width ?? 0) + 2 * (config?.actorMargin ?? 0) + 2 * (config?.diagramMarginX ?? 0);
    expect((width(sequence) * 2) / 3).toBeLessThanOrEqual(294);
    // The texts have the size of the other drawings, and the names are measured with the weight that the theme draws them with.
    expect(`${vi.mocked(mermaid.initialize).mock.lastCall?.[0].fontSize}px`).toBe(
      vi.mocked(mermaid.initialize).mock.lastCall?.[0].themeVariables?.['fontSize'],
    );
    expect(sequence?.actorFontWeight).toBe(500);
    expect(vi.mocked(mermaid.initialize).mock.lastCall?.[0].themeCSS).toMatch(
      /text\.actor > tspan \{\s*font-weight: 500;/,
    );
  });

  it('uses a localized description and restores the source if the image fails to load', async (): Promise<void> => {
    vi.mocked(mermaid.render).mockResolvedValue({
      ...IMAGE,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 80"></svg>',
    });
    const root: HTMLElement = mount(SOURCE).nativeElement;
    await vi.waitFor((): void => expect(root.querySelector('img')?.alt).toBe('Diagramme Mermaid'));
    root.querySelector('img')?.dispatchEvent(new Event('error'));
    await vi.waitFor((): void => expect(root.querySelector('code')?.textContent).toBe(SOURCE));
  });

  it.each([
    ['empty', ''],
    ['oversized', 'x'.repeat(10_001)],
  ])('keeps %s source out of Mermaid', async (_label: string, source: string): Promise<void> => {
    const fixture: ComponentFixture<ArticleDiagramComponent> = mount(source);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('code')?.textContent).toBe(source);
    expect(mermaid.render).not.toHaveBeenCalled();
  });

  it('preserves the source if Mermaid rejects the diagram and removes the measurement container', async (): Promise<void> => {
    vi.mocked(mermaid.render).mockRejectedValue(new Error('Invalid diagram'));
    const root: HTMLElement = mount(SOURCE).nativeElement;
    await vi.waitFor((): void => {
      expect(vi.mocked(mermaid.render).mock.lastCall?.[2]?.isConnected).toBe(false);
    });
    expect(root.querySelector('code')?.textContent).toBe(SOURCE);
    expect(root.querySelector('img')).toBeNull();
    // The source kept in place of the image scrolls sideways too: it takes the focus under a name.
    const fallback: HTMLElement | null = root.querySelector('pre');
    expect(fallback?.getAttribute('tabindex')).toBe('0');
    expect(fallback?.getAttribute('role')).toBe('group');
    expect(fallback?.getAttribute('aria-label')).toBe('Diagramme Mermaid');
  });

  it('ignores an in-flight diagram once its source has been replaced', async (): Promise<void> => {
    let finishFirst: (result: RenderResult) => void = (): void => undefined;
    const first: Promise<RenderResult> = new Promise((resolve): void => {
      finishFirst = resolve;
    });
    vi.mocked(mermaid.render)
      .mockReturnValueOnce(first)
      .mockResolvedValueOnce({
        ...IMAGE,
        svg: IMAGE.svg.replace('<desc>Request flow</desc>', '<title>Data flow</title>'),
      });
    const fixture: ComponentFixture<ArticleDiagramComponent> = mount(SOURCE);
    const root: HTMLElement = fixture.nativeElement;
    await vi.waitFor((): void => expect(mermaid.render).toHaveBeenCalledTimes(1));
    const replacement: string = 'flowchart TB\n  API --> Database';
    fixture.componentRef.setInput('source', replacement);
    await fixture.whenStable();

    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('code')?.textContent).toBe(replacement);
    finishFirst(IMAGE);
    await vi.waitFor((): void => expect(root.querySelector('img')?.alt).toBe('Data flow'));
  });
});
