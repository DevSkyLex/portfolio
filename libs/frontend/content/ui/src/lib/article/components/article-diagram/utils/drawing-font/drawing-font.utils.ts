import type { DrawingFont } from '@internal/content-web-ui/lib/article/components/article-diagram/models/drawing-font/drawing-font.interface';

/** File of a web font of the page, with the weights that it holds. */
type FontFile = { readonly url: string; readonly weight: string };

/** Name of the font in the drawings: with one of its own, the page measures the labels with the file that the image carries. */
const FAMILY: string = 'Diagram';

/** Rules already made, by the address of their file. */
const RULES: Map<string, Promise<string>> = new Map<string, Promise<string>>();

/**
 * Function drawingFont
 *
 * @description
 * Gives a drawing the font of the page. An SVG inside an `<img>` never sees the web fonts around it, so it carries a copy
 * of the file (about 40 kB, already loaded by the page). A font of the device, such as the more legible one that a reader
 * may choose (D60), needs no copy, and a file that does not come leaves the next families of the list.
 *
 * @param {Document} document - Page whose `--font-sans` names the font.
 *
 * @returns {Promise<DrawingFont>} Family of the labels, and the rule to put in the image.
 */
export async function drawingFont(document: Document): Promise<DrawingFont> {
  const list: string = getComputedStyle(document.documentElement).getPropertyValue('--font-sans');
  const [first = '', ...others]: string[] = list.split(',').map((name) => name.trim());
  const next: string = others.join(', ') || 'sans-serif';
  const file: FontFile | null = latinFile(document, first);
  if (!file) return { family: first ? `${first}, ${next}` : next, rule: '' };
  try {
    const rule: Promise<string> = RULES.get(file.url) ?? carry(document, file);
    RULES.set(file.url, rule);
    return { family: `${FAMILY}, ${next}`, rule: await rule };
  } catch {
    RULES.delete(file.url);
    return { family: next, rule: '' };
  }
}

/** Finds the file that holds the basic Latin letters of a web font: a font comes as one file per range of characters. */
function latinFile(document: Document, family: string): FontFile | null {
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of rulesOf(sheet)) {
      if (!rule.cssText.startsWith('@font-face')) continue;
      const { style }: CSSFontFaceRule = rule as CSSFontFaceRule;
      if (unquoted(style.getPropertyValue('font-family')) !== unquoted(family)) continue;
      if (!/^U\+0{1,6}-/i.test(style.getPropertyValue('unicode-range').trim())) continue;
      const address: string | undefined = /url\(([^)]+)\)/.exec(style.getPropertyValue('src'))?.[1];
      if (!address) continue;
      return {
        url: new URL(unquoted(address), sheet.href ?? document.baseURI).href,
        weight: style.getPropertyValue('font-weight') || 'normal',
      };
    }
  }
  return null;
}

/** Reads a style sheet; a browser hides the rules of one that comes from another site. */
function rulesOf(sheet: CSSStyleSheet): readonly CSSRule[] {
  try {
    return Array.from(sheet.cssRules);
  } catch {
    return [];
  }
}

function unquoted(value: string): string {
  return value.trim().replace(/^(["'])(.*)\1$/, '$2');
}

/** Loads the file under the name of the drawings, for the measures of the page, and writes it in a rule for the image. */
async function carry(document: Document, { url, weight }: FontFile): Promise<string> {
  const response: Response = await fetch(url, { cache: 'force-cache' });
  if (!response.ok) throw new Error(`Font of the drawings: ${response.status}`);
  const file: ArrayBuffer = await response.arrayBuffer();
  document.fonts.add(await new FontFace(FAMILY, file, { weight }).load());
  const bytes: string = Array.from(new Uint8Array(file), (byte) => String.fromCharCode(byte)).join(
    '',
  );
  return `@font-face{font-family:${FAMILY};font-weight:${weight};src:url(data:font/woff2;base64,${btoa(bytes)})}`;
}
