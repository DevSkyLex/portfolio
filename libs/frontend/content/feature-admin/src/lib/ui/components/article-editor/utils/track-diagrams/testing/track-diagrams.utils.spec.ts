import { getSchema, type JSONContent } from '@tiptap/core';
import type { Node as ProseMirrorNode, Schema } from '@tiptap/pm/model';
import { Mapping, Transform } from '@tiptap/pm/transform';
import type { TrackedDiagram } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/tracked-diagram.interface';
import { articleExtensions } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/article-extensions/article-extensions.utils';
import { trackDiagrams } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/track-diagrams/track-diagrams.utils';

const SCHEMA: Schema = getSchema(articleExtensions());

const code = (text: string, language: string = 'mermaid'): JSONContent => ({
  type: 'codeBlock',
  attrs: { language },
  content: [{ type: 'text', text }],
});
const paragraph: JSONContent = { type: 'paragraph', content: [{ type: 'text', text: 'Texte.' }] };
const documentOf = (...content: JSONContent[]): ProseMirrorNode =>
  SCHEMA.nodeFromJSON({ type: 'doc', content });

/** Source and number of each diagram. */
const read = (blocks: readonly TrackedDiagram[]): readonly string[] =>
  blocks.map(({ id, node }: TrackedDiagram): string => `${node.textContent} ${id}`);

describe('trackDiagrams', (): void => {
  let last: number;
  const nextId = (): number => ++last;
  const first = (doc: ProseMirrorNode): readonly TrackedDiagram[] =>
    trackDiagrams(doc, [], new Mapping(), nextId);
  const after = (tr: Transform, blocks: readonly TrackedDiagram[]): readonly TrackedDiagram[] =>
    trackDiagrams(tr.doc, blocks, tr.mapping, nextId);
  /** The document set again as a whole, as after an answer of the server. */
  const loaded = (
    doc: ProseMirrorNode,
    blocks: readonly TrackedDiagram[],
    next: ProseMirrorNode,
  ): readonly TrackedDiagram[] =>
    after(new Transform(doc).replaceWith(0, doc.content.size, next.content), blocks);

  beforeEach((): void => {
    last = 0;
  });

  it('finds the diagrams among the blocks of code, where they stand', (): void => {
    const doc: ProseMirrorNode = documentOf(
      paragraph,
      code('a'),
      code('const b = 1;', 'typescript'),
      code('c: C', 'architecture'),
    );
    const blocks: readonly TrackedDiagram[] = first(doc);
    expect(read(blocks)).toEqual(['a 1', 'c: C 2']);
    for (const { node, pos } of blocks) expect(doc.nodeAt(pos)).toBe(node);
  });

  it('keeps the number and the fold of a diagram while the text around it and its source change', (): void => {
    const doc: ProseMirrorNode = documentOf(paragraph, code('a'), code('b'));
    const blocks: readonly TrackedDiagram[] = first(doc).map(
      (block: TrackedDiagram): TrackedDiagram => ({ ...block, open: block.id === 2 }),
    );
    const typed: readonly TrackedDiagram[] = after(
      new Transform(doc)
        .insert((blocks[0]?.pos ?? 0) + 2, SCHEMA.text('x'))
        .insert(1, SCHEMA.text('Un autre ')),
      blocks,
    );
    expect(read(typed)).toEqual(['ax 1', 'b 2']);
    expect(typed.map(({ open }: TrackedDiagram): boolean => open)).toEqual([false, true]);
  });

  it('recognises a diagram moved elsewhere, and gives a copy its own number', (): void => {
    const doc: ProseMirrorNode = documentOf(code('a'), code('b'), paragraph);
    const blocks: readonly TrackedDiagram[] = first(doc);
    const moved: ProseMirrorNode = documentOf(code('a'));
    const size: number = moved.content.size;
    const dragged: Transform = new Transform(doc).delete(0, size);
    dragged.insert(dragged.doc.content.size, moved.content);
    expect(read(after(dragged, blocks))).toEqual(['b 2', 'a 1']);
    expect(read(after(new Transform(doc).insert(size, moved.content), blocks))).toEqual([
      'a 1',
      'a 3',
      'b 2',
    ]);
  });

  it('forgets a deleted diagram', (): void => {
    const doc: ProseMirrorNode = documentOf(code('a'), code('b'));
    const blocks: readonly TrackedDiagram[] = first(doc);
    expect(read(after(new Transform(doc).delete(0, blocks[1]?.pos ?? 0), blocks))).toEqual(['b 2']);
  });

  it('recognises the diagrams of a document loaded again by their source, then by their rank', (): void => {
    const doc: ProseMirrorNode = documentOf(code('a'), code('a'), paragraph, code('b'));
    const blocks: readonly TrackedDiagram[] = first(doc);
    expect(read(loaded(doc, blocks, doc))).toEqual(['a 1', 'a 2', 'b 3']);
    expect(read(loaded(doc, blocks, documentOf(code('b'), code('c'), code('a'))))).toEqual([
      'b 3',
      'c 2',
      'a 1',
    ]);
    expect(read(loaded(doc, blocks, documentOf(code('c'), code('b'))))).toEqual(['c 4', 'b 3']);
  });
});
