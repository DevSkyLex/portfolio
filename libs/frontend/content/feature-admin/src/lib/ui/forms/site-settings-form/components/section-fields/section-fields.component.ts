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
import type { FieldTree } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { lucideArrowRight } from '@ng-icons/lucide';
import {
  SITE_COPY_LIMITS,
  SITE_SETTINGS_LIMITS,
  type BilingualText,
  type SiteSectionDraft,
  type SiteSectionKey,
} from '@vfortin/content-web-data-access/admin';
import { ButtonDirective } from '@vfortin/ui';
import { SITE_COPY_DEFAULTS } from '@internal/content-web-feature-admin/lib/constants/site-copy-defaults.constants';
import { SITE_SECTION_CONTENTS } from '@internal/content-web-feature-admin/lib/constants/site-section-contents.constants';
import { SITE_SECTION_DEFAULTS } from '@internal/content-web-feature-admin/lib/constants/site-section-defaults.constants';
import type { SiteSectionTexts } from '@internal/content-web-feature-admin/lib/models/site-section-texts/site-section-texts.interface';
import { BilingualFieldComponent } from '@internal/content-web-feature-admin/lib/ui/components/bilingual-field/bilingual-field.component';

/**
 * Component SectionFieldsComponent
 * @class SectionFieldsComponent
 *
 * @description
 * Texts of one section of the home page, each over the one that the site uses while it is empty, and the way
 * to the page that holds the content of the section.
 */
@Component({
  selector: 'content-section-fields',
  imports: [BilingualFieldComponent, ButtonDirective, NgIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex min-w-0 flex-col gap-6', 'data-slot': 'section-fields' },
  templateUrl: './section-fields.component.html',
})
export class SectionFieldsComponent {
  // #region Properties
  /**
   * Property section
   * @readonly
   *
   * @description
   * Section in the form.
   *
   * @type {InputSignal<FieldTree<SiteSectionDraft, string | number, 'writable'>>}
   */
  public readonly section: InputSignal<FieldTree<SiteSectionDraft, string | number, 'writable'>> =
    input.required<FieldTree<SiteSectionDraft, string | number, 'writable'>>();

  /**
   * Property today
   * @readonly
   *
   * @description
   * Text that ends a current experience, written with « Parcours ».
   *
   * @type {InputSignal<FieldTree<BilingualText, string | number, 'writable'>>}
   */
  public readonly today: InputSignal<FieldTree<BilingualText, string | number, 'writable'>> =
    input.required<FieldTree<BilingualText, string | number, 'writable'>>();

  /**
   * Property name
   * @readonly
   *
   * @description
   * Name of the section, said after the link to its content.
   *
   * @type {InputSignal<string>}
   */
  public readonly name: InputSignal<string> = input.required<string>();

  /**
   * Property rowId
   * @readonly
   *
   * @description
   * Stem of the ids of the fields.
   *
   * @type {InputSignal<string>}
   */
  public readonly rowId: InputSignal<string> = input.required<string>();

  /**
   * Property contentRequested
   * @readonly
   *
   * @description
   * Asks for the content of a section that has no page of its own (the contact).
   *
   * @type {OutputEmitterRef<void>}
   */
  public readonly contentRequested: OutputEmitterRef<void> = output<void>();

  /**
   * Property limits
   * @readonly
   *
   * @description
   * Longest texts of a section.
   *
   * @type {typeof SITE_SETTINGS_LIMITS}
   */
  protected readonly limits: typeof SITE_SETTINGS_LIMITS = SITE_SETTINGS_LIMITS;

  /**
   * Property todayLimit
   * @readonly
   *
   * @description
   * Longest end of a current experience.
   *
   * @type {number}
   */
  protected readonly todayLimit: number = SITE_COPY_LIMITS['timeline.today'];

  /**
   * Property todayText
   * @readonly
   *
   * @description
   * The one of the site.
   *
   * @type {Readonly<BilingualText>}
   */
  protected readonly todayText: Readonly<BilingualText> = SITE_COPY_DEFAULTS['timeline.today'];

  /**
   * Property texts
   * @readonly
   *
   * @description
   * Texts of the site for the section.
   *
   * @type {Signal<SiteSectionTexts>}
   */
  protected readonly texts: Signal<SiteSectionTexts> = computed<SiteSectionTexts>(
    (): SiteSectionTexts => SITE_SECTION_DEFAULTS[this.section().key().value()],
  );

  /**
   * Property content
   * @readonly
   *
   * @description
   * Page of the administration that holds the content of the section.
   *
   * @type {Signal<string | null>}
   */
  protected readonly content: Signal<string | null> = computed<string | null>(
    (): string | null => SITE_SECTION_CONTENTS[this.section().key().value()],
  );

  /**
   * Property menuLabel
   * @readonly
   *
   * @description
   * Where the site writes the short name: the menu; the footer for the questions, which have no entry in the
   * menu; and only the menu of a phone for the contact, whose button stands in the header.
   *
   * @type {Signal<string>}
   */
  protected readonly menuLabel: Signal<string> = computed<string>((): string => {
    const key: SiteSectionKey = this.section().key().value();
    if (key === 'faq') return $localize`:@@admin.site.section.footer:Nom dans le pied de page`;
    return key === 'contact'
      ? $localize`:@@admin.site.section.mobileMenu:Nom dans le menu mobile`
      : $localize`:@@admin.site.section.menu:Nom dans le menu`;
  });

  /**
   * Property icons
   * @readonly
   *
   * @description
   * Arrow of the link.
   */
  protected readonly icons: { readonly open: typeof lucideArrowRight } = {
    open: lucideArrowRight,
  } as const;
  // #endregion
}
