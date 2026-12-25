import type { Signal } from '@angular/core';
import type { DiagramBlock } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-block.interface';

/**
 * Type DiagramMount
 * @type DiagramMount
 *
 * @description
 * Draws what stands under the code of a diagram in an element of the text, and answers how to take it away.
 */
export type DiagramMount = (host: HTMLElement, block: Signal<DiagramBlock>) => () => void;
