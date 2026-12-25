import type { LegalDocument } from '@vfortin/content-web-model';
import { toLegalDocument } from '@internal/content-web-data-access/lib/adapters/legal-document/legal-document.adapter';

describe('toLegalDocument', (): void => {
  it('keeps the diagrams as code, since the page draws none (D40)', (): void => {
    const document: LegalDocument = toLegalDocument({
      updatedOn: '2026-01-01',
      document: {
        type: 'doc',
        content: [
          {
            type: 'codeBlock',
            attrs: { language: 'mermaid' },
            content: [{ type: 'text', text: 'flowchart LR' }],
          },
          {
            type: 'architecture',
            source: 'api: API',
            description: 'Un service.',
            width: 0,
            height: 0,
            groups: [],
            nodes: [],
            links: [],
          },
        ],
      },
    });
    expect(document.intro).toEqual([
      { kind: 'code', language: 'Mermaid', text: 'flowchart LR', tokens: [] },
      { kind: 'code', language: 'Architecture', text: 'api: API', tokens: [] },
    ]);
  });
});
