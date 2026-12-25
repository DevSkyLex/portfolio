import { SKILL_GROUP_LIMITS } from '@vfortin/content-web-data-access/admin';
import { SKILL_SITE_GROUPS } from '@internal/content-web-feature-admin/lib/constants/skill-site-groups.constants';
import { siteMessage } from '@internal/content-web-feature-admin/lib/testing/site-messages';

describe('SKILL_SITE_GROUPS', (): void => {
  it('repeats the names and the usages of the site, in both languages', (): void => {
    expect(Object.keys(SKILL_SITE_GROUPS)).toEqual(['interface', 'mobile', 'services', 'tools']);
    for (const [id, group] of Object.entries(SKILL_SITE_GROUPS)) {
      expect(group.domain).toEqual(siteMessage(`skills.${id}.title`));
      expect(group.usage).toEqual(siteMessage(`skills.${id}.usage`));
    }
  });

  it('fits in the fields of the form', (): void => {
    for (const { domain, usage } of Object.values(SKILL_SITE_GROUPS)) {
      for (const locale of ['fr', 'en'] as const) {
        expect(domain[locale].length).toBeLessThanOrEqual(SKILL_GROUP_LIMITS.domain);
        expect(usage[locale].length).toBeLessThanOrEqual(SKILL_GROUP_LIMITS.usage);
      }
    }
  });
});
