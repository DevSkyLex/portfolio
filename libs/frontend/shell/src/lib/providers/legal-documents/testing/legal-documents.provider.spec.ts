import { TestBed } from '@angular/core/testing';
import { PageSeoService, SiteCopyService } from '@vfortin/content-web-data-access';
import { PAGE_METADATA, type PageMetadata } from '@vfortin/legal-web-feature';
import type { Mock } from 'vitest';
import { provideLegalMetadata } from '@internal/web-shell/lib/providers/legal-documents/legal-documents.provider';

/** Metadata that a legal page asks for. */
type LegalPage = Parameters<PageMetadata['website']>[0];

/**
 * Constant NOTICE
 *
 * @description
 * Texts of the site for the legal notice.
 */
const NOTICE: LegalPage = {
  kind: 'notice',
  title: 'Mentions légales — Valentin Fortin',
  description: 'Éditeur du site.',
  path: '/legal-notice',
};

/**
 * Constant PRIVACY
 *
 * @description
 * Texts of the site for the privacy policy.
 */
const PRIVACY: LegalPage = {
  kind: 'privacy',
  title: 'Politique de confidentialité — Valentin Fortin',
  description: 'Données collectées.',
  path: '/privacy',
};

describe('provideLegalMetadata', (): void => {
  let website: Mock<PageSeoService['website']>;
  let clear: Mock<PageSeoService['clear']>;
  let metadata: PageMetadata;

  beforeEach((): void => {
    website = vi.fn<PageSeoService['website']>();
    clear = vi.fn<PageSeoService['clear']>();
    TestBed.configureTestingModule({
      providers: [
        provideLegalMetadata(),
        { provide: PageSeoService, useValue: { website, clear } },
      ],
    });
    metadata = TestBed.inject<PageMetadata>(PAGE_METADATA);
  });

  it('hands over the texts of the page while the owner wrote none', (): void => {
    metadata.website(NOTICE);
    expect(website).toHaveBeenCalledExactlyOnceWith({
      title: 'Mentions légales — Valentin Fortin',
      description: 'Éditeur du site.',
      path: '/legal-notice',
    });
    expect(clear).not.toHaveBeenCalled();
    metadata.clear();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it('puts each text that the owner wrote for the document before the one of its page', (): void => {
    const copy: SiteCopyService = TestBed.inject<SiteCopyService>(SiteCopyService);
    copy.publish({
      ...copy.settings(),
      copy: {
        'seo.notice.title': 'Qui publie ce site',
        'seo.privacy.description': 'Ce que je fais de vos données.',
      },
    });
    metadata.website(NOTICE);
    metadata.website(PRIVACY);
    expect(website.mock.calls).toEqual([
      [{ title: 'Qui publie ce site', description: 'Éditeur du site.', path: '/legal-notice' }],
      [
        {
          title: 'Politique de confidentialité — Valentin Fortin',
          description: 'Ce que je fais de vos données.',
          path: '/privacy',
        },
      ],
    ]);
  });
});
