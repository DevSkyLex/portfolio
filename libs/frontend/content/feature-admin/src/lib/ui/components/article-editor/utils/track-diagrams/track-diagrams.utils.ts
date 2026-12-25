import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import type { MapResult, Mapping } from '@tiptap/pm/transform';
import type { TrackedDiagram } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/tracked-diagram.interface';
import { isDiagramLanguage } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/diagram-kind/diagram-kind.utils';

/**
 * Function trackDiagrams
 *
 * @description
 * Finds the diagrams of a document and recognises those that it already had, so that a drawing survives what happens around it:
 * by their place first, then by their source, which a moved block or a document loaded again keeps, last by their rank while
 * their number is the same, as after a change of language or of an answer of the server.
 *
 * @param {ProseMirrorNode} doc - Document after the change.
 * @param {readonly TrackedDiagram[]} previous - Diagrams before it.
 * @param {Mapping} mapping - Moves of the positions.
 * @param {() => number} nextId - Gives the number of a new diagram.
 *
 * @returns {readonly TrackedDiagram[]} Diagrams, in document order; code blocks stand at the top level only.
 */
export function trackDiagrams(
  doc: ProseMirrorNode,
  previous: readonly TrackedDiagram[],
  mapping: Mapping,
  nextId: () => number,
): readonly TrackedDiagram[] {
  const found: { readonly node: ProseMirrorNode; readonly pos: number }[] = [];
  doc.forEach((node: ProseMirrorNode, pos: number): void => {
    if (node.type.name === 'codeBlock' && isDiagramLanguage(node.attrs['language'])) {
      found.push({ node, pos });
    }
  });
  const left: Set<TrackedDiagram> = new Set<TrackedDiagram>(previous);
  const known: Map<number, TrackedDiagram> = new Map<number, TrackedDiagram>();
  const recognise = (
    same: (block: TrackedDiagram, node: ProseMirrorNode, pos: number, rank: number) => boolean,
  ): void =>
    found.forEach(({ node, pos }: (typeof found)[number], rank: number): void => {
      if (known.has(pos)) return;
      for (const block of left) {
        if (!same(block, node, pos, rank)) continue;
        known.set(pos, block);
        left.delete(block);
        return;
      }
    });
  recognise((block: TrackedDiagram, _node: ProseMirrorNode, pos: number): boolean => {
    const place: MapResult = mapping.mapResult(block.pos);
    return !place.deletedAfter && place.pos === pos;
  });
  // Two diagrams with one source keep their order.
  recognise(
    (block: TrackedDiagram, node: ProseMirrorNode, _pos: number, rank: number): boolean =>
      previous[rank] === block && block.node.eq(node),
  );
  recognise((block: TrackedDiagram, node: ProseMirrorNode): boolean => block.node.eq(node));
  if (found.length === previous.length) {
    recognise(
      (block: TrackedDiagram, _node: ProseMirrorNode, _pos: number, rank: number): boolean =>
        previous[rank] === block,
    );
  }
  return found.map(({ node, pos }: (typeof found)[number]): TrackedDiagram => {
    const block: TrackedDiagram | undefined = known.get(pos);
    return { id: block?.id ?? nextId(), open: block?.open ?? false, node, pos };
  });
}
