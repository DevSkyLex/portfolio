import type { ArchitectureError } from '@vfortin/content-web-data-access/admin';
import type { DiagramProblem } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/models/diagram-problem.interface';

/** Longest name that the content service accepts. It answers `invalid-name` past it too, without the limit. */
const NAME_LIMIT: number = 40;

/** What an attribute accepts, for the value that it refused. */
function accepted(name: string): string {
  switch (name) {
    case 'direction':
      return $localize`:@@admin.article.diagram.error.value.direction:écrivez right ou down`;
    case 'shape':
      return $localize`:@@admin.article.diagram.error.value.shape:écrivez card, store ou person`;
    case 'style':
      return $localize`:@@admin.article.diagram.error.value.style:écrivez solid ou dashed`;
    case 'icon':
      return $localize`:@@admin.article.diagram.error.value.icon:choisissez un logo dans la liste, par exemple postgresql`;
    default:
      return $localize`:@@admin.article.diagram.error.value.text:écrivez un texte ou retirez la précision`;
  }
}

/** Name, or part of the path of a link, whose only fault is its length. */
function longName(path: string): string | undefined {
  return path
    .split('.')
    .find((name: string): boolean => name.length > NAME_LIMIT && /^[A-Za-z][\w-]*$/.test(name));
}

function sentence(error: ArchitectureError): string {
  const max: number = error.max ?? 0;
  const name: string = error.name ?? '';
  const value: string = error.value ?? '';
  switch (error.code) {
    case 'source-too-long':
      return $localize`:@@admin.article.diagram.error.sourceTooLong:Le code dépasse ${max}:max: caractères\u00a0: raccourcissez-le ou faites deux schémas.`;
    case 'empty':
      return $localize`:@@admin.article.diagram.error.empty:Le schéma est vide\u00a0: ajoutez un premier élément.`;
    case 'too-many-nodes':
      return $localize`:@@admin.article.diagram.error.tooManyNodes:Le schéma dépasse ${max}:max: éléments\u00a0: faites-en deux.`;
    case 'too-many-links':
      return $localize`:@@admin.article.diagram.error.tooManyLinks:Le schéma dépasse ${max}:max: liens\u00a0: faites-en deux.`;
    case 'unterminated-string':
      return $localize`:@@admin.article.diagram.error.unterminatedString:Il manque le guillemet " qui ferme le texte.`;
    case 'unexpected-character':
      return $localize`:@@admin.article.diagram.error.unexpectedCharacter:«\u00a0${value}:value:\u00a0» n’est pas attendu ici\u00a0: mettez entre guillemets " " un texte qui le contient.`;
    case 'unclosed-attributes':
      return $localize`:@@admin.article.diagram.error.unclosedAttributes:Il manque l’accolade } à la fin des précisions de «\u00a0${name}:name:\u00a0».`;
    case 'unclosed-group':
      return $localize`:@@admin.article.diagram.error.unclosedGroup:Le groupe «\u00a0${name}:name:\u00a0» n’est pas fermé\u00a0: ajoutez une ligne avec } après son dernier élément.`;
    case 'unexpected-close':
      return $localize`:@@admin.article.diagram.error.unexpectedClose:Cette accolade } ne ferme aucun groupe\u00a0: supprimez-la.`;
    case 'empty-group':
      return $localize`:@@admin.article.diagram.error.emptyGroup:Le groupe «\u00a0${name}:name:\u00a0» est vide\u00a0: ajoutez-y un élément ou supprimez-le.`;
    case 'too-deep':
      return $localize`:@@admin.article.diagram.error.tooDeep:Le groupe «\u00a0${name}:name:\u00a0» est trop profond\u00a0: ${max}:max: niveaux au plus.`;
    case 'invalid-name': {
      const long: string | undefined = longName(name);
      if (long)
        return $localize`:@@admin.article.diagram.error.longName:Le nom «\u00a0${long}:name:\u00a0» dépasse ${NAME_LIMIT}:max: caractères\u00a0: raccourcissez-le.`;
      return $localize`:@@admin.article.diagram.error.invalidName:«\u00a0${name}:name:\u00a0» n’est pas un nom\u00a0: une lettre, puis des lettres sans accent, des chiffres, - ou _.`;
    }
    case 'duplicate-name':
      return $localize`:@@admin.article.diagram.error.duplicateName:Le nom «\u00a0${name}:name:\u00a0» sert déjà\u00a0: donnez-en un autre.`;
    case 'unknown-name':
      return $localize`:@@admin.article.diagram.error.unknownName:«\u00a0${name}:name:\u00a0» n’existe pas dans ce schéma\u00a0: ajoutez cet élément ou corrigez son nom.`;
    case 'missing-label':
      return $localize`:@@admin.article.diagram.error.missingLabel:Il manque le texte de «\u00a0${name}:name:\u00a0»\u00a0: écrivez-le après le deux-points.`;
    case 'too-long':
      return $localize`:@@admin.article.diagram.error.tooLong:Le texte de «\u00a0${name}:name:\u00a0» dépasse ${max}:max: caractères.`;
    case 'unknown-attribute':
      return $localize`:@@admin.article.diagram.error.unknownAttribute:«\u00a0${name}:name:\u00a0» n’est pas une précision connue\u00a0: icon, note ou shape pour un élément, style pour un lien.`;
    case 'duplicate-attribute':
      return $localize`:@@admin.article.diagram.error.duplicateAttribute:«\u00a0${name}:name:\u00a0» est écrit deux fois\u00a0: gardez-en un.`;
    case 'invalid-value':
      return value === ''
        ? $localize`:@@admin.article.diagram.error.missingValue:Il manque la valeur de «\u00a0${name}:name:\u00a0»\u00a0: ${accepted(name)}:accepted:.`
        : $localize`:@@admin.article.diagram.error.invalidValue:«\u00a0${value}:value:\u00a0» ne convient pas à «\u00a0${name}:name:\u00a0»\u00a0: ${accepted(name)}:accepted:.`;
    case 'invalid-link':
      return $localize`:@@admin.article.diagram.error.invalidLink:Ce lien n’est pas compris\u00a0: reliez deux éléments par ligne, comme a -> b.`;
    case 'self-link':
      return $localize`:@@admin.article.diagram.error.selfLink:«\u00a0${name}:name:\u00a0» ne peut pas être relié à lui-même ni à son propre groupe.`;
  }
}

/**
 * Function architectureProblem
 *
 * @description
 * Says an error of an architecture source in words, one sentence for each code of the contract.
 *
 * @param {ArchitectureError} error - Error of the content service.
 *
 * @returns {DiagramProblem} Problem shown beside the source.
 */
export function architectureProblem(error: ArchitectureError): DiagramProblem {
  return { line: error.line, text: sentence(error), detail: null };
}
