/**
 * Function savedId
 *
 * @description
 * Identifier in the address of an editor, `undefined` at `new`, where the item is not saved yet. One route (`:id`) serves
 * both addresses: the page that creates an item stays in place when the first save gives it its own. A route for each
 * would build a second page, and lose the focus, the caret and the scroll position.
 *
 * @param {string | undefined} segment - Last segment of the address, as the router binds it.
 *
 * @returns {string | undefined} Identifier of a saved item.
 */
export function savedId(segment: string | undefined): string | undefined {
  return segment === 'new' ? undefined : segment;
}
