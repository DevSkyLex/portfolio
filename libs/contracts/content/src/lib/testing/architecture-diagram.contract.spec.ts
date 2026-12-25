import {
  ARCHITECTURE_LIMITS,
  ArchitectureBlockSchema,
  type ArchitecturePreviewDto,
  ArchitecturePreviewDtoSchema,
  ArchitecturePreviewRequestSchema,
} from '@internal/content-contracts/lib/architecture-diagram.contract';
import { PublicArticleDocumentSchema } from '@internal/content-contracts/lib/article-document.contract';
import preview from '@internal/content-contracts/lib/testing/architecture-diagram.fixture.json';

describe('ArchitecturePreviewDtoSchema', (): void => {
  it('accepts the drawing of a source and keeps every field of it', (): void => {
    expect(ArchitecturePreviewDtoSchema.parse(preview)).toEqual(preview);
  });

  it('accepts the errors of a source, never an empty list', (): void => {
    const refused: ArchitecturePreviewDto = {
      ok: false,
      errors: [
        { line: 2, code: 'unknown-name', name: 'vps.web' },
        { line: 3, code: 'too-long', name: 'note', max: 40 },
      ],
    };
    expect(ArchitecturePreviewDtoSchema.parse(refused)).toEqual(refused);
    expect(ArchitecturePreviewDtoSchema.safeParse({ ok: false, errors: [] }).success).toBe(false);
    expect(
      ArchitecturePreviewDtoSchema.safeParse({ ok: false, errors: [{ line: 0, code: 'empty' }] })
        .success,
    ).toBe(false);
  });
});

describe('ArchitectureBlockSchema', (): void => {
  it('is a block of the public document', (): void => {
    const document: unknown = { type: 'doc', content: [preview.diagram] };
    expect(PublicArticleDocumentSchema.parse(document)).toEqual(document);
  });

  it.each([
    ['without a node', { nodes: [] }],
    ['with a fractional size', { width: 10.5 }],
    ['with a link of one point', { links: [{ ...preview.diagram.links[0], points: [[0, 0]] }] }],
    ['with an unknown shape', { nodes: [{ ...preview.diagram.nodes[0], shape: 'cloud' }] }],
  ])('refuses a drawing %s', (_label: string, change: object): void => {
    expect(ArchitectureBlockSchema.safeParse({ ...preview.diagram, ...change }).success).toBe(
      false,
    );
  });
});

describe('ArchitecturePreviewRequestSchema', (): void => {
  it('keeps the source as typed, up to its limit', (): void => {
    const source: string = '\n  a: A\n';
    expect(ArchitecturePreviewRequestSchema.parse({ source })).toEqual({ source });
    const full: string = 'x'.repeat(ARCHITECTURE_LIMITS.source);
    expect(ArchitecturePreviewRequestSchema.safeParse({ source: full }).success).toBe(true);
    expect(ArchitecturePreviewRequestSchema.safeParse({ source: `${full}x` }).success).toBe(false);
  });
});
