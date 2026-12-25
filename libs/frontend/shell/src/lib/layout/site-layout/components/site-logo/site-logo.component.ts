import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SITE_MARK } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/constants/site-mark.constants';

/**
 * Class SiteLogoComponent
 * @class SiteLogoComponent
 *
 * @description
 * Brand mark of the site ("Strates", `branding/generate.py`, kept beside the repository): bands of a disc
 * in the aurora hues, cut by a centred hole and tilted by 14 degrees. Of its two drawings, the one of the favicon: three
 * bands with wide gaps, for a mark of up to 48 px. Its own geometry, found in no icon pack, hence inline paths instead of
 * an `ng-icon`; the fills follow the theme through the brand tokens, and the key that is down on the first screen of the
 * home page. Decorative: the link around it carries the name. Size it with the host classes.
 */
@Component({
  selector: 'app-site-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `
    <svg class="size-full" viewBox="0 0 100 100" focusable="false">
      <g
        class="*:transition-[fill] *:duration-500 motion-reduce:*:transition-none"
        transform="rotate(-14 50 50)"
      >
        <path class="fill-brand-top" [attr.d]="mark.top" />
        <path class="fill-brand" [attr.d]="mark.middle" />
        <path class="fill-brand-bottom" [attr.d]="mark.bottom" />
      </g>
    </svg>
  `,
})
export class SiteLogoComponent {
  // #region Properties
  protected readonly mark: typeof SITE_MARK = SITE_MARK;
  // #endregion
}
