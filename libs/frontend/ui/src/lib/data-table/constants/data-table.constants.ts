/**
 * Constant alignClasses
 *
 * @description
 * Maps column alignment options to the corresponding text alignment utility.
 *
 * @type {Readonly<{ start: 'text-start'; center: 'text-center'; end: 'text-end' }>}
 */
export const alignClasses = {
  start: 'text-start',
  center: 'text-center',
  end: 'text-end',
} as const;

/**
 * Constant justifyClasses
 *
 * @description
 * Maps column alignment options to the utility placing a cell's flex content on the same edge.
 *
 * @type {Readonly<{ start: 'justify-start'; center: 'justify-center'; end: 'justify-end' }>}
 */
export const justifyClasses = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
} as const;
