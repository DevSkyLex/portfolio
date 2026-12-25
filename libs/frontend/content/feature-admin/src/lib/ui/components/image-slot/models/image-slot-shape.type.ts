/**
 * Type ImageSlotShape
 *
 * @description
 * How an image slot shows its picture: cropped to 16:9 over the width of the slot (`landscape`), whole
 * within a bounded height (`portrait`), or whole on a small white tile beside its buttons (`square`, a
 * logo).
 */
export type ImageSlotShape = 'landscape' | 'portrait' | 'square';
