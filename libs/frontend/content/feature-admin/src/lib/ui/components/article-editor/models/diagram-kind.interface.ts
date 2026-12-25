import type { SiteLocale } from '@vfortin/content-web-data-access/admin';
import type { DiagramKindId } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-kind-id.type';
import type { DiagramLanguage } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-language.type';
import type { DiagramMemoLine } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-memo-line.interface';

/**
 * Interface DiagramKind
 * @interface DiagramKind
 *
 * @description
 * Kind of diagram offered by the editor, named after what it shows.
 */
export interface DiagramKind {
  // #region Properties
  /**
   * Property id
   * @readonly
   *
   * @type {DiagramKindId}
   */
  readonly id: DiagramKindId;

  /**
   * Property language
   * @readonly
   *
   * @description
   * Language of its code block.
   *
   * @type {DiagramLanguage}
   */
  readonly language: DiagramLanguage;

  /**
   * Property label
   * @readonly
   *
   * @description
   * Name in the menu and title of the dialog.
   *
   * @type {string}
   */
  readonly label: string;

  /**
   * Property hint
   * @readonly
   *
   * @description
   * What it shows, in one sentence.
   *
   * @type {string}
   */
  readonly hint: string;

  /**
   * Property icon
   * @readonly
   *
   * @description
   * Lucide icon.
   *
   * @type {string}
   */
  readonly icon: string;

  /**
   * Property headers
   * @readonly
   *
   * @description
   * First word of a Mermaid source of this kind, older spellings included; none for an architecture.
   *
   * @type {readonly string[]}
   */
  readonly headers: readonly string[];

  /**
   * Property example
   * @readonly
   *
   * @description
   * Source a new diagram starts from, by language of the article.
   *
   * @type {Readonly<Record<SiteLocale, string>>}
   */
  readonly example: Readonly<Record<SiteLocale, string>>;

  /**
   * Property syntax
   * @readonly
   *
   * @description
   * Official page of the syntax, in English; `null` for an architecture, whose grammar belongs to the site.
   *
   * @type {string | null}
   */
  readonly syntax: string | null;

  /**
   * Property colours
   * @readonly
   *
   * @description
   * Whether a box takes one of the four classes of the site's theme (`:::accent`).
   *
   * @type {boolean}
   */
  readonly colours: boolean;

  /**
   * Property memo
   * @readonly
   *
   * @description
   * Reminder of the syntax.
   *
   * @type {readonly DiagramMemoLine[]}
   */
  readonly memo: readonly DiagramMemoLine[];
  // #endregion
}
