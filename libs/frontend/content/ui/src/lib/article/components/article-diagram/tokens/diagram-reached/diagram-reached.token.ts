import { InjectionToken, signal, type WritableSignal } from '@angular/core';

/**
 * Constant DIAGRAM_REACHED
 *
 * @description
 * Whether the reader has come near a diagram, on this page or on one before it (D40): the drawing library is then paid for, and every
 * diagram is drawn at once.
 */
export const DIAGRAM_REACHED: InjectionToken<WritableSignal<boolean>> = new InjectionToken<
  WritableSignal<boolean>
>('DIAGRAM_REACHED', { providedIn: 'root', factory: () => signal<boolean>(false) });
