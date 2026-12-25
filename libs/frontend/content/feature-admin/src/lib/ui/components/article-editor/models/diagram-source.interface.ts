import type { DiagramLanguage } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-language.type';

/**
 * Interface DiagramSource
 * @interface DiagramSource
 *
 * @description
 * Diagram as an article stores it: the text of a code block and its language (D40).
 */
export interface DiagramSource {
  // #region Properties
  /**
   * Property language
   * @readonly
   *
   * @type {DiagramLanguage}
   */
  readonly language: DiagramLanguage;

  /**
   * Property source
   * @readonly
   *
   * @type {string}
   */
  readonly source: string;
  // #endregion
}
