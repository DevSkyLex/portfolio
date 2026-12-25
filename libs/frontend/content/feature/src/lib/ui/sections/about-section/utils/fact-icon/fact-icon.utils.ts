import {
  lucideBriefcase,
  lucideGraduationCap,
  lucideInfo,
  lucideLanguages,
  lucideMapPin,
  lucideMonitorSmartphone,
  lucideSearch,
  lucideUserRound,
} from '@ng-icons/lucide';

/**
 * Constant FACT_ICONS
 *
 * @description
 * Icon of each subject that a label of the profile can name, in French or in English, without its accents.
 */
const FACT_ICONS: readonly (readonly [RegExp, string])[] = [
  [/\b(recherche|disponib|a l.ecoute|looking|seeking|availab|open to)/, lucideSearch],
  [
    /\b(formation|diplom|etude|scolaire|education|training|degree|stud(y|ies))/,
    lucideGraduationCap,
  ],
  [/\b(experience|parcours|career)/, lucideBriefcase],
  [/\b(langue|language)/, lucideLanguages],
  [/\b(lieu|ville|localisation|mobilit|location|city|based|basee? (a|au|aux|en)\b)/, lucideMapPin],
  [/\b(plateforme|platform)/, lucideMonitorSmartphone],
  [/\b(role|metier|poste|job|position)/, lucideUserRound],
];

/**
 * Function factIcon
 *
 * @description
 * Icon of a fact of the profile, read in its label like a technology is read in its name: the owner types
 * nothing more. A label that names none of the subjects takes a neutral one.
 *
 * @param {string} label - Label of the fact.
 *
 * @returns {string} SVG of the icon.
 */
export function factIcon(label: string): string {
  const plain: string = label.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  return FACT_ICONS.find(([subject]): boolean => subject.test(plain))?.[1] ?? lucideInfo;
}
