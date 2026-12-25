import {
  lucideBriefcase,
  lucideGraduationCap,
  lucideInfo,
  lucideLanguages,
  lucideMapPin,
  lucideSearch,
  lucideUserRound,
} from '@ng-icons/lucide';
import { factIcon } from '@internal/content-web-feature/lib/ui/sections/about-section/utils/fact-icon/fact-icon.utils';

describe('factIcon', (): void => {
  it.each<[string, string]>([
    ['Recherche', lucideSearch],
    ['À l’écoute', lucideSearch],
    ['Looking for', lucideSearch],
    ['Expérience', lucideBriefcase],
    ['Années d’expérience', lucideBriefcase],
    ['Parcours', lucideBriefcase],
    ['Parcours scolaire', lucideGraduationCap],
    ['Niveau d’étude', lucideGraduationCap],
    ['Diplôme', lucideGraduationCap],
    ['Diploma', lucideGraduationCap],
    ['Training', lucideGraduationCap],
    ['Education', lucideGraduationCap],
    ['Langues', lucideLanguages],
    ['Languages', lucideLanguages],
    ['Lieu', lucideMapPin],
    ['Mobilité', lucideMapPin],
    ['Mobility', lucideMapPin],
    ['Basé à', lucideMapPin],
    ['Based in', lucideMapPin],
    ['Rôle', lucideUserRound],
  ])('reads the subject in the label « %s »', (label: string, icon: string): void => {
    expect(factIcon(label)).toBe(icon);
  });

  it.each(['Loisirs', 'Parole', 'Base académique'])(
    'gives a neutral icon to a label of another subject: « %s »',
    (label: string): void => {
      expect(factIcon(label)).toBe(lucideInfo);
    },
  );
});
