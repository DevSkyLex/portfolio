import {
  lucideAppWindow,
  lucideBox,
  lucideCloud,
  lucideCode,
  lucideDatabase,
  lucideGlobe,
  lucideHardDrive,
  lucideLayers,
  lucideLock,
  lucideMail,
  lucideServer,
  lucideSmartphone,
  lucideUser,
} from '@ng-icons/lucide';

/**
 * Constant GENERIC_ICONS
 *
 * @description
 * Icons of an architecture diagram that name a role rather than a technology (D40), by the name that an
 * author writes. Any other name is a key of the technology catalogue.
 */
export const GENERIC_ICONS: ReadonlyMap<string, string> = new Map<string, string>([
  ['browser', lucideAppWindow],
  ['user', lucideUser],
  ['server', lucideServer],
  ['database', lucideDatabase],
  ['queue', lucideLayers],
  ['storage', lucideHardDrive],
  ['cloud', lucideCloud],
  ['mail', lucideMail],
  ['phone', lucideSmartphone],
  ['lock', lucideLock],
  ['code', lucideCode],
  ['globe', lucideGlobe],
  ['box', lucideBox],
]);
