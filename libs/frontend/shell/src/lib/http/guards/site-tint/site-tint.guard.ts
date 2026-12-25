import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { readySiteContent } from '@vfortin/content-web-data-access';
import { SiteTintService } from '@vfortin/content-web-feature';
import { SiteIconService } from '@internal/web-shell/lib/site-icon/site-icon.service';

/**
 * Function siteTintGuard
 *
 * @description
 * Draws the technology that gives the site its colour before any page shows, an error, the maintenance and the admin area
 * included (D59), and starts the icon of the tab that takes it. `maintenanceGuard` has just read the content of a public page, or failed to: this one never asks for it.
 *
 * @returns {boolean} Always true.
 */
export const siteTintGuard: CanActivateFn = (): boolean => {
  inject<SiteTintService>(SiteTintService).start(readySiteContent());
  inject<SiteIconService>(SiteIconService);
  return true;
};
