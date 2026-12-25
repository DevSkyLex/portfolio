import type { Mock } from 'vitest';
import type { DrawingFont } from '@internal/content-web-ui/lib/article/components/article-diagram/models/drawing-font/drawing-font.interface';
import { drawingFont } from '@internal/content-web-ui/lib/article/components/article-diagram/utils/drawing-font/drawing-font.utils';

const face = (src: string, range: string): CSSRule => {
  const values: Readonly<Record<string, string>> = {
    'font-family': '"Site Variable"',
    'font-weight': '100 900',
    'unicode-range': range,
    src,
  };
  return {
    cssText: '@font-face { }',
    style: { getPropertyValue: (name: string): string => values[name] ?? '' },
  } as unknown as CSSRule;
};

/** Two files of one font, as the site declares them: the letters of Europe, then the ones of French and English. */
const sheet = (name: string): CSSStyleSheet =>
  ({
    href: 'https://site.test/fr/styles.css',
    cssRules: [
      { cssText: 'body { margin: 0px; }' },
      face(`url("../assets/${name}-ext.woff2") format("woff2-variations")`, 'U+100-2BA'),
      face(`url("../assets/${name}.woff2") format("woff2-variations")`, 'U+0-FF, U+131'),
    ],
  }) as unknown as CSSStyleSheet;

/** The browser hides the rules of a style sheet that comes from another site. */
const CLOSED: CSSStyleSheet = {
  get cssRules(): never {
    throw new DOMException('Not allowed', 'SecurityError');
  },
} as unknown as CSSStyleSheet;

describe('drawingFont', (): void => {
  const root: HTMLElement = document.documentElement;
  const added: string[] = [];
  const read: Mock<typeof fetch> = vi.fn<typeof fetch>();
  const declare = (...sheets: CSSStyleSheet[]): void => {
    vi.spyOn(document, 'styleSheets', 'get').mockReturnValue(sheets as unknown as StyleSheetList);
  };

  beforeEach((): void => {
    added.length = 0;
    read
      .mockReset()
      .mockImplementation((): Promise<Response> =>
        Promise.resolve(new Response(new Uint8Array([1, 2, 3]))),
      );
    vi.stubGlobal('fetch', read);
    vi.stubGlobal(
      'FontFace',
      class {
        public constructor(public readonly family: string) {}

        public load(): Promise<this> {
          return Promise.resolve(this);
        }
      },
    );
    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: { add: (font: FontFace): number => added.push(font.family) },
    });
    root.style.setProperty('--font-sans', "'Site Variable', system-ui, sans-serif");
  });

  afterEach((): void => {
    root.style.removeProperty('--font-sans');
    Reflect.deleteProperty(document, 'fonts');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('puts a copy of the web font in the image, and measures with that same file', async (): Promise<void> => {
    declare(CLOSED, sheet('once'));
    const font: DrawingFont = await drawingFont(document);
    expect(font).toEqual({
      family: 'Diagram, system-ui, sans-serif',
      rule: '@font-face{font-family:Diagram;font-weight:100 900;src:url(data:font/woff2;base64,AQID)}',
    });
    expect(added).toEqual(['Diagram']);
    expect(read.mock.lastCall?.[0]).toBe('https://site.test/assets/once.woff2');

    // One file serves every drawing.
    expect(await drawingFont(document)).toEqual(font);
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('leaves a font of the device to the image, which can read it', async (): Promise<void> => {
    declare(sheet('unused'));
    root.style.setProperty('--font-sans', "Verdana, 'DejaVu Sans', sans-serif");
    expect(await drawingFont(document)).toEqual({
      family: "Verdana, 'DejaVu Sans', sans-serif",
      rule: '',
    });
    root.style.removeProperty('--font-sans');
    expect(await drawingFont(document)).toEqual({ family: 'sans-serif', rule: '' });
    expect(read).not.toHaveBeenCalled();
  });

  it('draws with the next families when the file does not come, and asks for it again later', async (): Promise<void> => {
    declare(sheet('late'));
    read.mockResolvedValueOnce(new Response(null, { status: 503 }));
    expect(await drawingFont(document)).toEqual({ family: 'system-ui, sans-serif', rule: '' });
    expect((await drawingFont(document)).rule).toContain('base64,AQID');
  });
});
