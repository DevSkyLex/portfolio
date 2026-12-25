/**
 * Constant ENLARGED_PANEL_CLASSES
 *
 * @description
 * Panel of the dialog that enlarges a diagram: the whole screen of a phone, upright or on its side, and a
 * panel over the page in a window that has room around it.
 */
export const ENLARGED_PANEL_CLASSES: string =
  'h-dvh max-h-none w-screen max-w-none rounded-none border-0 p-0 pt-14 shadow-none ' +
  'sm:[@media(min-height:32rem)]:h-auto sm:[@media(min-height:32rem)]:max-h-[calc(100dvh-2rem)] ' +
  'sm:[@media(min-height:32rem)]:w-[calc(100vw-2rem)] sm:[@media(min-height:32rem)]:max-w-7xl ' +
  'sm:[@media(min-height:32rem)]:rounded-xl sm:[@media(min-height:32rem)]:border ' +
  'sm:[@media(min-height:32rem)]:p-5 sm:[@media(min-height:32rem)]:pt-12';

/**
 * Constant ENLARGED_FRAME_CLASSES
 *
 * @description
 * Frame of the diagram in that dialog. Its height is the window without the close button above the drawing
 * and the row of controls under it.
 */
export const ENLARGED_FRAME_CLASSES: string =
  'border-t [--diagram-inset:0.5rem] [--diagram-room:calc(100dvh-6.75rem)] ' +
  'sm:[@media(min-height:32rem)]:rounded-xl sm:[@media(min-height:32rem)]:border ' +
  'sm:[@media(min-height:32rem)]:[--diagram-inset:1.75rem] ' +
  'sm:[@media(min-height:32rem)]:[--diagram-room:calc(100dvh-9.75rem)]';
