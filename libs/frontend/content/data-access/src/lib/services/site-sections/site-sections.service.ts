import { Injectable, signal, type Signal, type WritableSignal } from '@angular/core';
import type { SiteSectionKey } from '@vfortin/content-web-model';

/**
 * Service SiteSectionsService
 * @class SiteSectionsService
 *
 * @description
 * Sections that render on the home page, in the order of the owner (D61): the page draws them from this list, and the
 * site layout links to them and to nothing else. A section that the owner hides, or that the snapshot leaves empty (the
 * FAQ without a question, « À propos » without a fact), is absent; the contact, always shown and last, is left out.
 * `SiteContentService` publishes them once it has read the snapshot, the way it hands over the links
 * (`SiteLinksService`). A page rendered without the snapshot (error pages) lists the projects alone: they are what a
 * lost visitor came for, and only the snapshot could tell that there are none.
 */
@Injectable({ providedIn: 'root' })
export class SiteSectionsService {
  // #region Properties
  /**
   * Property current
   * @readonly
   *
   * @description
   * Sections published so far, the projects before any snapshot.
   *
   * @type {WritableSignal<readonly SiteSectionKey[]>}
   */
  private readonly current: WritableSignal<readonly SiteSectionKey[]> = signal<
    readonly SiteSectionKey[]
  >(['projects']);

  /**
   * Property optional
   * @readonly
   *
   * @description
   * Sections of the home page before the contact, in page order; a key is also the id and the fragment of its section.
   *
   * @type {Signal<readonly SiteSectionKey[]>}
   */
  public readonly optional: Signal<readonly SiteSectionKey[]> = this.current.asReadonly();

  /**
   * Property questions
   * @readonly
   *
   * @description
   * Whether the FAQ page was published, false before any snapshot.
   *
   * @type {WritableSignal<boolean>}
   */
  private readonly questions: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property faqPage
   * @readonly
   *
   * @description
   * Whether the FAQ page has questions to show: it stays, with its link, when the owner hides them on the home page.
   *
   * @type {Signal<boolean>}
   */
  public readonly faqPage: Signal<boolean> = this.questions.asReadonly();
  // #endregion

  // #region Methods
  /**
   * Method publish
   * @method publish
   *
   * @description
   * Replaces the sections.
   *
   * @param {readonly SiteSectionKey[]} sections - Sections that render on the home page, in page order.
   * @param {boolean} [faqPage] - Whether there are questions for the FAQ page, as on the home page by default.
   */
  public publish(
    sections: readonly SiteSectionKey[],
    faqPage: boolean = sections.includes('faq'),
  ): void {
    this.current.set(sections);
    this.questions.set(faqPage);
  }
  // #endregion
}
