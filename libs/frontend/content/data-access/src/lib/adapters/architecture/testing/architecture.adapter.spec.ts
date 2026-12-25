import type { ArchitectureBlockDto } from '@vfortin/content-contracts';
import type { ArticleArchitecture } from '@vfortin/content-web-model';
import { toArchitecture } from '@internal/content-web-data-access/lib/adapters/architecture/architecture.adapter';

describe('toArchitecture', (): void => {
  it('keeps the source, the description and the geometry of the service', (): void => {
    const drawing: Omit<ArchitectureBlockDto, 'type'> = {
      source: 'a: Web\nb: API\na -> b',
      description: 'Le site et son API.',
      width: 400,
      height: 60,
      groups: [{ label: 'VPS', icon: 'server', x: 200, y: 0, width: 200, height: 60 }],
      nodes: [
        { label: 'Web', note: null, icon: null, shape: 'card', x: 2, y: 2, width: 96, height: 56 },
        {
          label: 'API',
          note: null,
          icon: null,
          shape: 'card',
          x: 220,
          y: 2,
          width: 96,
          height: 56,
        },
      ],
      links: [
        {
          from: 'Web',
          to: 'API',
          ends: 'to',
          style: 'solid',
          label: null,
          points: [
            [98, 30],
            [220, 30],
          ],
        },
      ],
    };
    expect(toArchitecture({ type: 'architecture', ...drawing })).toEqual<ArticleArchitecture>({
      kind: 'architecture',
      ...drawing,
    });
  });
});
