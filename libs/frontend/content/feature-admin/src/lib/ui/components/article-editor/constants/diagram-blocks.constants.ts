import { signal, type WritableSignal } from '@angular/core';
import { Extension } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, type EditorState, type Transaction } from '@tiptap/pm/state';
import { Mapping } from '@tiptap/pm/transform';
import { Decoration, DecorationSet, type EditorView } from '@tiptap/pm/view';
import { DIAGRAM_BLOCKS_KEY } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/constants/diagram-blocks-key.constants';
import type { DiagramBlock } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-block.interface';
import type { DiagramBlocksState } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-blocks-state.interface';
import type { DiagramMount } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-mount.type';
import type { TrackedDiagram } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/tracked-diagram.interface';
import { trackDiagrams } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/track-diagrams/track-diagrams.utils';

/** Longest source shown whole; a longer one folds to six lines (`max-h-36`, in lines of `leading-6`). */
const WHOLE: number = 9;

/** Code of a diagram: it makes one frame with the drawing under it, and fades where it is folded. */
const CODE_CLASSES: string =
  'rounded-b-none border-b-0 data-folded:pb-0 data-folded:[&>code]:max-h-36 data-folded:[&>code]:overflow-y-hidden data-folded:[&>code]:mask-b-from-40%';

/** Drawing under the code: the flow of the article keeps 16 px between two blocks. */
const DRAWING_CLASSES: string =
  '-mt-4 min-w-0 cursor-default overflow-hidden rounded-b-xl border border-t-0 border-border bg-surface-raised';

/** Number of the last block: unique in the page, where both languages of an article have their editor. */
let last: number = 0;

/** Drawing on display and the state that it reads. */
interface MountedDiagram {
  readonly id: number;
  readonly block: WritableSignal<DiagramBlock>;
  readonly unmount: () => void;
}

/**
 * Function readBlock
 *
 * @description
 * What a drawing needs to know of its block.
 *
 * @param {TrackedDiagram} diagram - Diagram of the document.
 *
 * @returns {DiagramBlock} Its source and its fold.
 */
function readBlock({ id, node, open }: TrackedDiagram): DiagramBlock {
  const source: string = node.textContent;
  const lines: number = source.split('\n').length;
  return {
    id,
    language: node.attrs['language'] === 'architecture' ? 'architecture' : 'mermaid',
    source,
    lines,
    foldable: lines > WHOLE,
    open,
  };
}

/**
 * Constant DiagramBlocks
 *
 * @description
 * Shows the drawing of each diagram under its code (D40): a widget beside the block, never a part of the document. The number of a
 * block names its widget, so that typing in the code or around it keeps the drawing in place. A long source is folded
 * until the caret comes into it, then stays open until its button folds it again: nothing closes above the text being
 * written.
 */
export const DiagramBlocks: Extension<{ mount: DiagramMount }> = Extension.create<{
  mount: DiagramMount;
}>({
  name: 'diagramBlocks',

  addOptions() {
    return { mount: (): (() => void) => (): void => undefined };
  },

  addProseMirrorPlugins() {
    const { mount }: { mount: DiagramMount } = this.options;
    const mounted: Map<Node, MountedDiagram> = new Map<Node, MountedDiagram>();
    const nextId = (): number => ++last;

    const show = (view: EditorView, diagram: TrackedDiagram): HTMLElement => {
      const host: HTMLElement = view.dom.ownerDocument.createElement('div');
      host.className = DRAWING_CLASSES;
      const block: WritableSignal<DiagramBlock> = signal<DiagramBlock>(readBlock(diagram));
      mounted.set(host, { id: diagram.id, block, unmount: mount(host, block.asReadonly()) });
      return host;
    };
    const hide = (host: Node): void => {
      mounted.get(host)?.unmount();
      mounted.delete(host);
    };
    const decorate = (doc: ProseMirrorNode, blocks: readonly TrackedDiagram[]): DecorationSet =>
      DecorationSet.create(
        doc,
        blocks.flatMap((diagram: TrackedDiagram): Decoration[] => {
          const end: number = diagram.pos + diagram.node.nodeSize;
          const { foldable, open }: DiagramBlock = readBlock(diagram);
          return [
            Decoration.node(diagram.pos, end, {
              class: CODE_CLASSES,
              ...(foldable && !open ? { 'data-folded': '' } : {}),
            }),
            Decoration.widget(end, (view: EditorView): HTMLElement => show(view, diagram), {
              key: `diagram-${diagram.id}`,
              side: -1,
              ignoreSelection: true,
              stopEvent: (): boolean => true,
              destroy: hide,
            }),
          ];
        }),
      );

    return [
      new Plugin<DiagramBlocksState>({
        key: DIAGRAM_BLOCKS_KEY,
        state: {
          init: (_: unknown, { doc }: EditorState): DiagramBlocksState => {
            const blocks: readonly TrackedDiagram[] = trackDiagrams(doc, [], new Mapping(), nextId);
            return { blocks, entered: false, decorations: decorate(doc, blocks) };
          },
          apply: (tr: Transaction, value: DiagramBlocksState): DiagramBlocksState => {
            const fold: { readonly id: number; readonly open: boolean } | undefined = tr.getMeta(
              DIAGRAM_BLOCKS_KEY,
            ) as { readonly id: number; readonly open: boolean } | undefined;
            const entered: boolean = value.entered || tr.getMeta('focus') !== undefined;
            // The caret opens the code that it comes into; a selection that only passes over it does not.
            const holdsCaret = ({ node, pos }: TrackedDiagram): boolean =>
              entered &&
              tr.getMeta('blur') === undefined &&
              tr.selection.from > pos &&
              tr.selection.to < pos + node.nodeSize;
            let changed: boolean = tr.docChanged;
            const blocks: readonly TrackedDiagram[] = (
              tr.docChanged ? trackDiagrams(tr.doc, value.blocks, tr.mapping, nextId) : value.blocks
            ).map((diagram: TrackedDiagram): TrackedDiagram => {
              const open: boolean =
                fold === undefined
                  ? diagram.open || holdsCaret(diagram)
                  : fold.id === diagram.id
                    ? fold.open
                    : diagram.open;
              if (open === diagram.open) return diagram;
              changed = true;
              return { ...diagram, open };
            });
            if (!changed) return entered === value.entered ? value : { ...value, entered };
            return { blocks, entered, decorations: decorate(tr.doc, blocks) };
          },
        },
        view: () => ({
          update: ({ state }: EditorView): void => {
            const blocks: readonly TrackedDiagram[] =
              DIAGRAM_BLOCKS_KEY.getState(state)?.blocks ?? [];
            for (const { id, block } of mounted.values()) {
              const diagram: TrackedDiagram | undefined = blocks.find(
                (candidate: TrackedDiagram): boolean => candidate.id === id,
              );
              if (diagram) block.set(readBlock(diagram));
            }
          },
        }),
        props: {
          decorations: (state: EditorState): DecorationSet | undefined =>
            DIAGRAM_BLOCKS_KEY.getState(state)?.decorations,
        },
      }),
    ];
  },
});
