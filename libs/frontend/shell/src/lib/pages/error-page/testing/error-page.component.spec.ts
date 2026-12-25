import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SiteCopyService } from '@vfortin/content-web-data-access';
import { ErrorPageComponent } from '@internal/web-shell/lib/pages/error-page/error-page.component';

/** Texts of the owner by key. */
type Copy = ReturnType<SiteCopyService['settings']>['copy'];

/**
 * Function render
 *
 * @description
 * Renders the error page of a code on a site whose owner wrote only the given texts.
 *
 * @param {string} code - Code of the address.
 * @param {Copy} [copy] - Texts of the owner; none is a site whose content could not be read.
 *
 * @returns {Promise<{ title: string; text: string; tab: string; wraps: boolean }>} Heading as it is read, text, title of
 * the document and whether a long word can break in both.
 */
async function render(
  code: string,
  copy?: Copy,
): Promise<{ title: string; text: string; tab: string; wraps: boolean }> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  if (copy !== undefined) {
    const site: SiteCopyService = TestBed.inject<SiteCopyService>(SiteCopyService);
    site.publish({ ...site.settings(), copy });
  }
  const fixture: ComponentFixture<ErrorPageComponent> = TestBed.createComponent(ErrorPageComponent);
  fixture.componentRef.setInput('code', code);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  const title: HTMLElement | null = root.querySelector<HTMLElement>('h1');
  const text: HTMLElement | null = root.querySelector<HTMLElement>('p');
  return {
    title: title?.textContent.trim() ?? '',
    text: text?.textContent.trim() ?? '',
    tab: document.title,
    wraps:
      title?.classList.contains('wrap-break-word') === true &&
      text?.classList.contains('wrap-anywhere') === true,
  };
}

/** Page of an address that leads nowhere, as the site writes it. */
const SITE_404: Awaited<ReturnType<typeof render>> = {
  title: 'Erreur 404\u00a0: Page introuvable',
  text: 'Cette page n’existe pas, ou elle a changé d’adresse. Le reste du site est toujours là.',
  tab: 'Page introuvable — Valentin Fortin',
  wraps: false,
};

/** Both texts of the owner. */
const OWNER_404: Copy = {
  'notFound.title': 'Cette page n’existe plus',
  'notFound.text': 'Elle a été retirée.',
};

describe('ErrorPageComponent', (): void => {
  it('keeps the texts of the site without a snapshot and without a text of the owner', async (): Promise<void> => {
    expect(await render('404')).toEqual(SITE_404);
    TestBed.resetTestingModule();
    expect(await render('404', { 'maintenance.title': 'En travaux' })).toEqual(SITE_404);
  });

  it('shows the title and the text of the owner for an address that leads nowhere', async (): Promise<void> => {
    const expected: Awaited<ReturnType<typeof render>> = {
      title: 'Erreur 404\u00a0: Cette page n’existe plus',
      text: 'Elle a été retirée.',
      tab: 'Cette page n’existe plus — Valentin Fortin',
      wraps: true,
    };
    expect(await render('404', OWNER_404)).toEqual(expected);
    TestBed.resetTestingModule();
    // An unknown code is read as a 404.
    expect(await render('nothing', OWNER_404)).toEqual(expected);
  });

  it('keeps the marks of the owner with their word in the page, and as they are typed in the tab', async (): Promise<void> => {
    const page: Awaited<ReturnType<typeof render>> = await render('404', {
      'notFound.title': 'Perdu ?',
      'notFound.text': 'Deux chemins : l’accueil ou les articles.',
    });
    expect(page.title).toBe('Erreur 404\u00a0: Perdu\u00a0?');
    expect(page.text).toBe('Deux chemins\u00a0: l’accueil ou les articles.');
    expect(page.tab).toBe('Perdu ? — Valentin Fortin');
  });

  it('replaces only the text that the owner wrote', async (): Promise<void> => {
    expect(await render('404', { 'notFound.title': 'Perdu' })).toEqual({
      ...SITE_404,
      title: 'Erreur 404\u00a0: Perdu',
      tab: 'Perdu — Valentin Fortin',
      wraps: true,
    });
    TestBed.resetTestingModule();
    expect(await render('404', { 'notFound.text': 'Rien ici.' })).toEqual({
      ...SITE_404,
      text: 'Rien ici.',
      wraps: true,
    });
  });

  it.each<[string, string]>([
    ['403', 'Accès refusé'],
    ['500', 'Erreur du serveur'],
    ['503', 'Site en maintenance'],
  ])(
    'leaves the error %s as the site writes it',
    async (code: string, title: string): Promise<void> => {
      const page: Awaited<ReturnType<typeof render>> = await render(code, OWNER_404);
      expect(page.title).toBe(`Erreur ${code}\u00a0: ${title}`);
      expect(page.text).not.toBe('Elle a été retirée.');
      expect(page.tab).toBe(`${title} — Valentin Fortin`);
      expect(page.wraps).toBe(false);
    },
  );
});
