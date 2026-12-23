/**
 * Constant TECHS_WITHOUT_LOGO
 *
 * @description
 * Catalogue keys that no icon pack draws. The logos sit in a deferred chunk (D53): this list tells
 * without loading them whether a technology has one.
 *
 * @type {ReadonlySet<string>}
 */
export const TECHS_WITHOUT_LOGO: ReadonlySet<string> = new Set<string>([
  'sql',
  'riverpod',
  'bloc',
  'api-platform',
  'twig',
  'oauth',
  'playwright',
  'phpunit',
]);
