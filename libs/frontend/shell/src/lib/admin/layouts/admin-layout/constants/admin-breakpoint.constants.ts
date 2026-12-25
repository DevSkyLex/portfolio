/**
 * Constant ADMIN_NARROW_QUERY
 *
 * @description
 * Media query of the narrow administration layout: below 1024 px the sidebar opens as
 * a sheet from the button of the page header, matching the layout's `@max-[1024px]`
 * container variants (the layout spans the viewport).
 *
 * @type {string}
 */
export const ADMIN_NARROW_QUERY = '(max-width: 1023.98px)' as const;

/**
 * Constant ADMIN_DOCUMENT_ATTRIBUTE
 *
 * @description
 * Attribute set on `<html>` while an administration layout is mounted (the sidebar's or the login's);
 * `apps/web/src/admin.css` drops the stable scrollbar gutter under it, so that the CDK overlay
 * container and the right-based positions of end-aligned menus share one width. The public site keeps
 * its gutter.
 *
 * @type {string}
 */
export const ADMIN_DOCUMENT_ATTRIBUTE = 'data-admin' as const;

/**
 * Constant ADMIN_SCROLLBAR_PROPERTY
 *
 * @description
 * Custom property on `<html>` holding the window scrollbar's width in pixels, given back by the
 * viewport-wide administration layout as its page margin.
 *
 * @type {string}
 */
export const ADMIN_SCROLLBAR_PROPERTY = '--admin-scrollbar' as const;

/**
 * Constant ADMIN_SCROLLBAR_LIMIT
 *
 * @description
 * Width in pixels that no classic scrollbar reaches: a window wider than its page by more than that is a
 * phone counting what overflows the page.
 *
 * @type {number}
 */
export const ADMIN_SCROLLBAR_LIMIT = 32 as const;
