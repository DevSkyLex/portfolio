import type { SiteCopyService } from '@vfortin/content-web-data-access';
import { bindPunctuation } from '@vfortin/ui';

/** Settings of a section, as the content library gives them. */
type Section = ReturnType<SiteCopyService['section']>;

/**
 * Function sectionTexts
 *
 * @description
 * Texts of the owner for a section of the home page (D61), ready to show; a `null` one leaves the text of the site.
 *
 * @param {SiteCopyService} copy - Settings of the owner; reads a signal.
 * @param {Section['key']} key - Section.
 *
 * @returns {Pick<Section, 'title' | 'intro' | 'link'>} Title, introduction and label of the link.
 */
export function sectionTexts(
  copy: SiteCopyService,
  key: Section['key'],
): Pick<Section, 'title' | 'intro' | 'link'> {
  const { title, intro, link }: Section = copy.section(key);
  return {
    title: bindPunctuation(title),
    intro: bindPunctuation(intro),
    link: bindPunctuation(link),
  };
}
