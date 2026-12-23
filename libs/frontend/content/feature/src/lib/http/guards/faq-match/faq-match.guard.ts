import type { CanMatchFn } from '@angular/router';
import { loadSiteContent } from '@vfortin/content-web-data-access';

/** Without a published question the address falls through to the shell's not-found route. */
export const faqMatchGuard: CanMatchFn = () =>
  loadSiteContent().then((content): boolean => content.faq().length > 0);
