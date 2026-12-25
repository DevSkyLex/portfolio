import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  type InputSignal,
  type OutputEmitterRef,
  type Signal,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowRight,
  lucideBlocks,
  lucideBox,
  lucideDatabase,
  lucideUser,
} from '@ng-icons/lucide';
import type { SiteLocale } from '@vfortin/content-web-data-access/admin';
import {
  ArchitectureIconComponent,
  GENERIC_ICONS,
  hasTechLogo,
  TECHS,
} from '@vfortin/content-web-ui';
import {
  ButtonDirective,
  ComboboxComponent,
  ComboboxItemTemplateDirective,
  type ComboboxEntry,
} from '@vfortin/ui';
import type { ArchitecturePiece } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/architecture-piece.type';
import type { SourceEdit } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/source-edit.interface';
import {
  architectureIconTarget,
  insertArchitecturePiece,
  setArchitectureIcon,
} from '@internal/content-web-feature-admin/lib/ui/components/article-editor/utils/architecture-source/architecture-source.utils';

/** Names of the icons that tell a role, in the words of the administration. */
const ROLES: Readonly<Record<string, string>> = {
  browser: $localize`:@@admin.article.diagram.icon.browser:Navigateur`,
  user: $localize`:@@admin.article.diagram.icon.user:Personne`,
  server: $localize`:@@admin.article.diagram.icon.server:Serveur`,
  database: $localize`:@@admin.article.diagram.icon.database:Base de données`,
  queue: $localize`:@@admin.article.diagram.icon.queue:File de messages`,
  storage: $localize`:@@admin.article.diagram.icon.storage:Stockage`,
  cloud: $localize`:@@admin.article.diagram.icon.cloud:Nuage`,
  mail: $localize`:@@admin.article.diagram.icon.mail:E-mail`,
  phone: $localize`:@@admin.article.diagram.icon.phone:Téléphone`,
  lock: $localize`:@@admin.article.diagram.icon.lock:Cadenas`,
  code: $localize`:@@admin.article.diagram.icon.code:Code`,
  globe: $localize`:@@admin.article.diagram.icon.globe:Web`,
  box: $localize`:@@admin.article.diagram.icon.box:Boîte`,
};

/** Logos of the catalogue in the order of their names, then the icons that tell a role. */
const ICONS: readonly ComboboxEntry<string>[] = [
  ...Object.entries(TECHS)
    .filter(([key]: [string, { readonly label: string }]): boolean => hasTechLogo(key))
    .map(([key, { label }]: [string, { readonly label: string }]): ComboboxEntry<string> => ({
      value: key,
      label,
      keywords: [key, label],
    }))
    .sort((a: ComboboxEntry<string>, b: ComboboxEntry<string>): number =>
      a.label.localeCompare(b.label),
    ),
  ...[...GENERIC_ICONS.keys()].map((name: string): ComboboxEntry<string> => ({
    value: name,
    label: ROLES[name] ?? name,
    keywords: [name, ROLES[name] ?? name],
  })),
];

/**
 * Component ArchitectureToolsComponent
 * @class ArchitectureToolsComponent
 *
 * @description
 * What writes the code of an architecture for its author: the pieces of the diagram, and the search of a logo, which says to which
 * element it goes. Each one asks for a change of the source around the caret.
 */
@Component({
  selector: 'content-architecture-tools',
  imports: [
    ArchitectureIconComponent,
    ButtonDirective,
    ComboboxComponent,
    ComboboxItemTemplateDirective,
    NgIcon,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-3' },
  templateUrl: './architecture-tools.component.html',
})
export class ArchitectureToolsComponent {
  // #region Properties
  /**
   * Property source
   * @readonly
   *
   * @description
   * Code being written.
   *
   * @type {InputSignal<string>}
   */
  public readonly source: InputSignal<string> = input.required<string>();

  /**
   * Property caret
   * @readonly
   *
   * @description
   * Offset of the caret in the code.
   *
   * @type {InputSignal<number>}
   */
  public readonly caret: InputSignal<number> = input.required<number>();

  /**
   * Property locale
   * @readonly
   *
   * @description
   * Language of the article, which the new texts take.
   *
   * @type {InputSignal<SiteLocale>}
   */
  public readonly locale: InputSignal<SiteLocale> = input.required<SiteLocale>();

  /**
   * Property edited
   * @readonly
   *
   * @description
   * Emits the change to write in the code.
   *
   * @type {OutputEmitterRef<SourceEdit>}
   */
  public readonly edited: OutputEmitterRef<SourceEdit> = output<SourceEdit>();

  /**
   * Property pieces
   * @readonly
   *
   * @description
   * Pieces of a diagram, in the order in which one draws.
   */
  protected readonly pieces: readonly {
    readonly piece: ArchitecturePiece;
    readonly label: string;
    readonly icon: string;
  }[] = [
    {
      piece: 'node',
      label: $localize`:@@admin.article.diagram.piece.node:Élément`,
      icon: lucideBox,
    },
    {
      piece: 'store',
      label: $localize`:@@admin.article.diagram.piece.store:Base de données`,
      icon: lucideDatabase,
    },
    {
      piece: 'person',
      label: $localize`:@@admin.article.diagram.piece.person:Personne`,
      icon: lucideUser,
    },
    {
      piece: 'group',
      label: $localize`:@@admin.article.diagram.piece.group:Groupe`,
      icon: lucideBlocks,
    },
    {
      piece: 'link',
      label: $localize`:@@admin.article.diagram.piece.link:Lien`,
      icon: lucideArrowRight,
    },
  ];

  /**
   * Property logos
   * @readonly
   *
   * @description
   * Entries of the search.
   *
   * @type {readonly ComboboxEntry<string>[]}
   */
  protected readonly logos: readonly ComboboxEntry<string>[] = ICONS;

  /**
   * Property linkable
   * @readonly
   *
   * @description
   * Whether two elements exist for a link to join.
   *
   * @type {Signal<boolean>}
   */
  protected readonly linkable: Signal<boolean> = computed<boolean>(
    (): boolean =>
      insertArchitecturePiece(this.source(), this.caret(), 'link', this.locale()) !== null,
  );

  /**
   * Property search
   * @readonly
   *
   * @description
   * Text and name of the search: the element of the caret takes the logo, else a new one does.
   *
   * @type {Signal<string>}
   */
  protected readonly search: Signal<string> = computed<string>((): string => {
    const target: string | null = architectureIconTarget(this.source(), this.caret());
    return target === null
      ? $localize`:@@admin.article.diagram.logo.new:Chercher un logo pour un nouvel élément`
      : $localize`:@@admin.article.diagram.logo.of:Chercher un logo pour «\u00a0${target}:element:\u00a0»`;
  });
  // #endregion

  // #region Methods
  /**
   * Method insert
   *
   * @description
   * Asks for a new piece at the caret.
   *
   * @param {ArchitecturePiece} piece - Piece pressed.
   */
  protected insert(piece: ArchitecturePiece): void {
    const edit: SourceEdit | null = insertArchitecturePiece(
      this.source(),
      this.caret(),
      piece,
      this.locale(),
    );
    if (edit) this.edited.emit(edit);
  }

  /**
   * Method pick
   *
   * @description
   * Asks for the logo chosen in the search.
   *
   * @param {unknown} icon - Value of the search, `null` once cleared.
   */
  protected pick(icon: unknown): void {
    const entry: ComboboxEntry<string> | undefined = this.logos.find(
      ({ value }: ComboboxEntry<string>): boolean => value === icon,
    );
    if (!entry) return;
    this.edited.emit(setArchitectureIcon(this.source(), this.caret(), entry.value, entry.label));
  }
  // #endregion
}
