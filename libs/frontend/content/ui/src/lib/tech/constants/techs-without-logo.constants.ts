/**
 * Constant TECHS_WITHOUT_LOGO
 *
 * @description
 * Catalogue keys whose brand no `@ng-icons` pack draws: a plain symbol stands for them in the lists, and they get
 * no key on the pad nor lend a colour to the site. Known without the logos, which load apart (D53).
 *
 * @type {ReadonlySet<string>}
 */
export const TECHS_WITHOUT_LOGO: ReadonlySet<string> = new Set<string>([
  'sql',
  'riverpod',
  'bloc',
  'api-platform',
  'oauth',
]);
