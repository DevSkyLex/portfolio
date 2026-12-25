import { PluginKey } from '@tiptap/pm/state';
import type { DiagramBlocksState } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-blocks-state.interface';

/**
 * Constant DIAGRAM_BLOCKS_KEY
 *
 * @description
 * Reads the diagrams of an editor, and folds one: a transaction carries `{ id, open }` under this key.
 */
export const DIAGRAM_BLOCKS_KEY: PluginKey<DiagramBlocksState> = new PluginKey<DiagramBlocksState>(
  'diagramBlocks',
);
