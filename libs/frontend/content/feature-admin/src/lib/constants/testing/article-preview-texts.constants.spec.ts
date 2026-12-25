import { describe, expect, it } from 'vitest';
import { ARTICLE_PREVIEW_TEXTS } from '@internal/content-web-feature-admin/lib/constants/article-preview-texts.constants';
import { siteMessage } from '@internal/content-web-feature-admin/lib/testing/site-messages';

describe('ARTICLE_PREVIEW_TEXTS', (): void => {
  it('reads as the page of an article on the site, in both languages', (): void => {
    expect(ARTICLE_PREVIEW_TEXTS).toEqual({
      category: siteMessage('articles.category'),
      client: siteMessage('project.client'),
      contents: siteMessage('project.toc'),
      period: siteMessage('project.period'),
      place: siteMessage('project.place'),
      role: siteMessage('project.role'),
      techs: siteMessage('section.techs'),
      visit: siteMessage('project.visit'),
    });
  });
});
