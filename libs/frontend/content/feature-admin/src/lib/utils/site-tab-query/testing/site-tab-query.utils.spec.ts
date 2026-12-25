import {
  SITE_TABS,
  siteTabFromParam,
  siteTabParam,
} from '@internal/content-web-feature-admin/lib/utils/site-tab-query/site-tab-query.utils';

describe('siteTabParam', (): void => {
  it('drops the parameter for the first tab and names the others', (): void => {
    expect(SITE_TABS.map(siteTabParam)).toEqual([null, 'texts', 'seo', 'cv']);
  });
});

describe('siteTabFromParam', (): void => {
  it('reads a known tab and falls back to the first one', (): void => {
    expect(siteTabFromParam('cv')).toBe('cv');
    expect(siteTabFromParam(null)).toBe('home');
    expect(siteTabFromParam('nope')).toBe('home');
  });
});
