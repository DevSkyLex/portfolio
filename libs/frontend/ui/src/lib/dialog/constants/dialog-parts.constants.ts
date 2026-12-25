/**
 * Constant dialogHeaderClasses
 *
 * @description
 * Shared spacing and close-button clearance for the dialog header.
 *
 * @type {string}
 */
export const dialogHeaderClasses: string = 'flex flex-col gap-2 pr-8 text-left';

/**
 * Constant dialogHeaderBarClasses
 *
 * @description
 * Header flush with the panel's top and side edges, for a panel whose own inset is zero: negative
 * margins cancel the panel's `--dialog-inset` padding and give it back as the header's own. Space alone
 * separates it from the body, as in the dialogs of the site (D36 tiles revision).
 *
 * @type {string}
 */
export const dialogHeaderBarClasses: string =
  '-mx-(--dialog-inset) -mt-(--dialog-inset) flex flex-col gap-1.5 px-[max(--spacing(4),var(--dialog-inset))] pt-[max(--spacing(4),var(--dialog-inset))] text-left';

/**
 * Constant dialogTitleClasses
 *
 * @description
 * Display typography of a dialog's title, one step under the title of a page or of a tile.
 *
 * @type {string}
 */
export const dialogTitleClasses: string = 'font-display text-lg/6 font-semibold text-fg';

/**
 * Constant dialogDescriptionClasses
 *
 * @description
 * Muted 14 px text of a dialog's description.
 *
 * @type {string}
 */
export const dialogDescriptionClasses: string = 'text-sm/6 text-pretty text-fg-muted';

/**
 * Constant dialogFooterClasses
 *
 * @description
 * Responsive footer layout that stacks actions on narrow screens and aligns them at wider sizes.
 *
 * @type {string}
 */
export const dialogFooterClasses: string =
  'flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end';

/**
 * Constant dialogFooterBarClasses
 *
 * @description
 * Footer bar flush with the panel's bottom and side edges (D36): negative
 * margins cancel the panel's `--dialog-inset` padding, the panel's `overflow-y-auto` clips it to the
 * rounded corners, and `sticky` keeps it visible while a long body scrolls, on the panel's own
 * surface so the body passes under it unseen (`z-30` keeps it above the body's raised layers, such as
 * the `z-20` native input of `ui-input-otp`). No line: a body that scrolls fades out over the 20 px gap
 * above the bar, which is empty when everything fits. Browsers
 * resolve a sticky offset against the scroll container's padding-inset edge, so `bottom-0` would stop
 * the bar `--dialog-inset` above the panel edge, over the last lines of the body, with an empty strip
 * below it; `-bottom-(--dialog-inset)` moves that edge back to the panel's padding box, where the
 * negative bottom margin already rests the bar in the flow, so the bar never shifts.
 * Keyboard hints sit at the start; a trailing group pushed with `ml-auto` holds the actions and wraps
 * under the hints on narrow screens. Its padding matches the panel's and never drops below
 * `--spacing(4)`.
 *
 * @type {string}
 */
export const dialogFooterBarClasses: string =
  'sticky -bottom-(--dialog-inset) z-30 -mx-(--dialog-inset) -mb-(--dialog-inset) flex flex-wrap items-center gap-x-4 gap-y-2 bg-surface-raised px-[max(--spacing(4),var(--dialog-inset))] pb-[max(--spacing(4),var(--dialog-inset))] before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-5 before:bg-linear-to-t before:from-surface-raised before:to-transparent';
