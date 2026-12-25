/** Piece of a text that moves on its own. */
export type TextUnit = 'letters' | 'words';

/**
 * Interface TextPiece
 * @interface TextPiece
 *
 * @description
 * A letter or a word, and where the browser drew it in its element.
 */
export interface TextPiece {
  // #region Properties
  readonly text: string;

  readonly color: string;

  readonly left: number;

  readonly top: number;

  readonly width: number;

  readonly height: number;
  // #endregion
}

/**
 * Function measureText
 *
 * @description
 * Cuts the text of an element in letters or in words, in the order of the text, each with its place from the inner edge of
 * the element. A word that the browser breaks over two lines gives one piece by line.
 *
 * @param {HTMLElement} element - Element of the text; its parts may have their own colour.
 * @param {TextUnit} unit - Piece to cut.
 * @returns {readonly TextPiece[]} Pieces, without the spaces.
 */
export function measureText(element: HTMLElement, unit: TextUnit): readonly TextPiece[] {
  const document: Document = element.ownerDocument;
  const view: Window | null = document.defaultView;
  const range: Range = document.createRange();
  if (!view || typeof range.getBoundingClientRect !== 'function') return [];
  const origin: DOMRect = element.getBoundingClientRect();
  const texts: TreeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const pieces: TextPiece[] = [];
  for (let node: Node | null = texts.nextNode(); node; node = texts.nextNode()) {
    const { data, parentElement }: Text = node as Text;
    if (!parentElement || !data.trim()) continue;
    const { color, textTransform }: CSSStyleDeclaration = view.getComputedStyle(parentElement);
    if (textTransform !== 'none') continue;
    // Whether the last piece goes on with the next letter.
    let open: boolean = false;
    let start: number = 0;
    for (const letter of data) {
      range.setStart(node, start);
      start += letter.length;
      range.setEnd(node, start);
      const { left, top, width, height, right }: DOMRect = range.getBoundingClientRect();
      if (!letter.trim() || width === 0) {
        open = open && !/\s/.test(letter);
        continue;
      }
      const last: TextPiece | undefined = pieces[pieces.length - 1];
      const line: number = top - origin.top - element.clientTop;
      if (unit === 'words' && open && last && Math.abs(last.top - line) < 1) {
        pieces[pieces.length - 1] = {
          ...last,
          text: last.text + letter,
          width: right - origin.left - element.clientLeft - last.left,
        };
      } else {
        pieces.push({
          text: letter,
          color,
          left: left - origin.left - element.clientLeft,
          top: line,
          width,
          height,
        });
      }
      open = true;
    }
  }
  return pieces;
}
