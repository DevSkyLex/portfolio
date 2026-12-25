import { insertText } from '@internal/contact-web-feature-admin/lib/utils/insert-text/insert-text.utils';

/**
 * Function field
 *
 * @description
 * Field in the page, with a text and a selection.
 *
 * @param {string} value - Text.
 * @param {number} start - Start of the selection.
 * @param {number} end - End of the selection.
 *
 * @returns {HTMLTextAreaElement} Field.
 */
function field(value: string, start: number, end: number): HTMLTextAreaElement {
  const element: HTMLTextAreaElement = document.createElement('textarea');
  document.body.append(element);
  element.value = value;
  element.setSelectionRange(start, end);
  return element;
}

describe('insertText', () => {
  afterEach((): void => {
    document.body.replaceChildren();
    Reflect.deleteProperty(document, 'execCommand');
  });

  it('writes at the caret, leaves it after the text and tells the form', () => {
    const element: HTMLTextAreaElement = field('Bonjour ,', 8, 8);
    const heard: string[] = [];
    element.addEventListener('input', (): void => void heard.push(element.value));
    insertText(element, '{{name}}');
    expect(heard).toEqual(['Bonjour {{name}},']);
    expect(element.selectionStart).toBe(16);
    expect(element.selectionEnd).toBe(16);
    expect(document.activeElement).toBe(element);
  });

  it('replaces the selection', () => {
    const element: HTMLTextAreaElement = field('Bonjour Camille,', 8, 15);
    insertText(element, '{{name}}');
    expect(element.value).toBe('Bonjour {{name}},');
  });

  it('leaves the insertion to the browser when it can be undone', () => {
    const element: HTMLTextAreaElement = field('Bonjour ', 8, 8);
    const commands: unknown[][] = [];
    Object.defineProperty(document, 'execCommand', {
      configurable: true,
      value: (...command: unknown[]): boolean => {
        commands.push(command);
        return true;
      },
    });
    insertText(element, '{{name}}');
    expect(commands).toEqual([['insertText', false, '{{name}}']]);
    // The browser writes the text itself.
    expect(element.value).toBe('Bonjour ');
  });
});
