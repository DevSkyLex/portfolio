import { Component, LOCALE_ID, signal, viewChild, type Signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { form, type FieldTree } from '@angular/forms/signals';
import {
  toSiteSettingsDraft,
  type SiteSettingsDraft,
} from '@vfortin/content-web-data-access/admin';
import { siteSettings } from '@internal/content-web-feature-admin/lib/testing/site-settings';
import { PageRowsComponent } from '@internal/content-web-feature-admin/lib/ui/forms/site-settings-form/components/page-rows/page-rows.component';
import { bilingualText } from '@internal/content-web-feature-admin/lib/utils/bilingual-text/bilingual-text.utils';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Form of the replaceable texts, whose search titles are written in both languages or in none.
 */
@Component({
  imports: [PageRowsComponent],
  template: `<content-page-rows [copy]="copy" />`,
})
class HostComponent {
  // #region Properties
  /**
   * Property copy
   * @readonly
   *
   * @description
   * Texts.
   *
   * @type {FieldTree<SiteSettingsDraft['copy'], string | number, 'writable'>}
   */
  public readonly copy: FieldTree<SiteSettingsDraft['copy'], string | number, 'writable'> = form(
    signal<SiteSettingsDraft['copy']>(toSiteSettingsDraft(siteSettings()).copy),
    (path): void =>
      bilingualText(path['seo.faq.title'], {
        limit: 70,
        required: false,
        serverError: (): null => null,
      }),
  );

  /**
   * Property rows
   * @readonly
   *
   * @description
   * The rows.
   *
   * @type {Signal<PageRowsComponent>}
   */
  public readonly rows: Signal<PageRowsComponent> =
    viewChild.required<PageRowsComponent>(PageRowsComponent);
  // #endregion
}

/**
 * Function setup
 *
 * @description
 * Renders the rows in the French administration.
 *
 * @returns {Promise<{ fixture: ComponentFixture<HostComponent>; root: HTMLElement }>} Handles.
 */
async function setup(): Promise<{ fixture: ComponentFixture<HostComponent>; root: HTMLElement }> {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'fr' }] });
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  await fixture.whenStable();
  return { fixture, root: fixture.nativeElement as HTMLElement };
}

/**
 * Function heads
 *
 * @description
 * What the closed rows say.
 *
 * @param {HTMLElement} root - Rows.
 *
 * @returns {(string | undefined)[]} Texts.
 */
const heads = (root: HTMLElement): (string | undefined)[] =>
  [...root.querySelectorAll('button[aria-expanded]')].map((row: Element): string | undefined =>
    row.textContent?.replace(/\s+/g, ' ').trim(),
  );

describe('PageRowsComponent', (): void => {
  it('lists the five pages with their address in the language of the administration', async (): Promise<void> => {
    const { root } = await setup();
    expect(heads(root)).toEqual([
      expect.stringMatching(/^Accueil \S+\/fr$/),
      expect.stringMatching(/^Articles \S+\/fr\/articles$/),
      expect.stringMatching(/^Questions fréquentes \S+\/fr\/faq$/),
      expect.stringMatching(/^Mentions légales \S+\/fr\/legal-notice$/),
      expect.stringMatching(/^Politique de confidentialité \S+\/fr\/privacy$/),
    ]);
  });

  it('previews what the site serves, then what the owner writes, a language at a time', async (): Promise<void> => {
    const { fixture, root } = await setup();
    const title = (locale: 'fr' | 'en'): string | undefined =>
      root
        .querySelector(`[aria-labelledby="edit-site-page-faq-result-${locale}"]`)
        ?.querySelector('[data-slot="search-result-title"]')
        ?.textContent?.trim();
    expect(title('fr')).toBe('Questions fréquentes — Valentin Fortin');
    expect(title('en')).toBe('Frequently asked questions — Valentin Fortin');
    fixture.componentInstance.copy['seo.faq.title'].fr().value.set('  Vos questions ');
    await fixture.whenStable();
    expect(title('fr')).toBe('Vos questions');
    expect(title('en')).toBe('Frequently asked questions — Valentin Fortin');
  });

  it('opens the pages in error, and only them', async (): Promise<void> => {
    const { fixture, root } = await setup();
    const { copy, rows } = fixture.componentInstance;
    copy['seo.faq.title'].fr().value.set('Vos questions');
    await fixture.whenStable();
    expect(rows().failed()).toBe(false);
    copy['seo.faq.title'].en().markAsTouched();
    await fixture.whenStable();
    expect(rows().failed()).toBe(true);
    expect(heads(root)[2]).toBe('Questions fréquentes À corriger');
    rows().reveal();
    await fixture.whenStable();
    expect(
      [...root.querySelectorAll('button[aria-expanded="true"]')].map(
        (row: Element): string => row.id,
      ),
    ).toEqual(['edit-site-page-faq-toggle']);
  });
});
