/**
 * Function insertText
 *
 * @description
 * Types a text at the caret of a field, or over its selection, and leaves the caret after it. The field gets the
 * focus and its `input` event, as when the owner types.
 *
 * @param {HTMLInputElement | HTMLTextAreaElement} field - Field to write in.
 * @param {string} text - Text to insert.
 *
 * @returns {void}
 */
export function insertText(field: HTMLInputElement | HTMLTextAreaElement, text: string): void {
  field.focus();
  const page: Document = field.ownerDocument;
  // Deprecated, but the only insertion that Ctrl+Z takes back.
  if (typeof page.execCommand === 'function' && page.execCommand('insertText', false, text)) return;
  const end: number = field.value.length;
  field.setRangeText(text, field.selectionStart ?? end, field.selectionEnd ?? end, 'end');
  field.dispatchEvent(new Event('input', { bubbles: true }));
}
