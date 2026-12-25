import { Injectable, signal, type Signal, type WritableSignal } from '@angular/core';
import type {
  SiteCopyKey,
  SiteSection,
  SiteSectionKey,
  SiteSettings,
} from '@vfortin/content-web-model';
import { DEFAULT_SITE_SETTINGS } from '@internal/content-web-data-access/lib/constants/default-site-settings.constants';

/**
 * Service SiteCopyService
 * @class SiteCopyService
 *
 * @description
 * Owner's texts and sections for the parts of the site that do not read the content snapshot (layout,
 * contact and legal pages, error pages). `SiteContentService` publishes the settings once it has read
 * the snapshot, the way it hands over the links (`SiteLinksService`); until then the settings are those
 * of an unchanged site, so every caller shows its own text.
 */
@Injectable({ providedIn: 'root' })
export class SiteCopyService {
  // #region Properties
  /**
   * Property current
   * @readonly
   *
   * @description
   * Settings last published.
   *
   * @type {WritableSignal<SiteSettings>}
   */
  private readonly current: WritableSignal<SiteSettings> =
    signal<SiteSettings>(DEFAULT_SITE_SETTINGS);

  /**
   * Property settings
   * @readonly
   *
   * @description
   * Settings of the site, those of an unchanged site before the snapshot is read.
   *
   * @type {Signal<SiteSettings>}
   */
  public readonly settings: Signal<SiteSettings> = this.current.asReadonly();
  // #endregion

  // #region Methods
  /**
   * Method text
   * @method text
   *
   * @description
   * Owner's text for a key. Reads a signal: call it from a template, a `computed` or an effect.
   *
   * @param {SiteCopyKey} key - Replaceable text.
   *
   * @returns {string | null} Owner's text, or `null` to show the text of the site.
   */
  public text(key: SiteCopyKey): string | null {
    return this.current().copy[key] ?? null;
  }

  /**
   * Method section
   * @method section
   *
   * @description
   * Settings of one section of the home page. Reads a signal, as `text`.
   *
   * @param {SiteSectionKey} key - Section.
   *
   * @returns {SiteSection} Its visibility and texts; a section the snapshot does not list is shown
   * with the texts of the site.
   */
  public section(key: SiteSectionKey): SiteSection {
    return (
      this.current().sections.find((section: SiteSection): boolean => section.key === key) ?? {
        key,
        visible: true,
        title: null,
        menu: null,
        intro: null,
        link: null,
      }
    );
  }

  /**
   * Method publish
   * @method publish
   *
   * @description
   * Replaces the settings; called by `SiteContentService` with the snapshot's.
   *
   * @param {SiteSettings} settings - Settings of the snapshot.
   */
  public publish(settings: SiteSettings): void {
    this.current.set(settings);
  }
  // #endregion
}
