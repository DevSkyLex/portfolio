import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page, type Request } from '@playwright/test';

/**
 * Interface ProjectTile
 * @interface ProjectTile
 *
 * @description
 * Rendered shape of the tile of one project on the home page (D59).
 */
interface ProjectTile {
  readonly picture: boolean;
  readonly width: number;
  readonly ratio: number;
  readonly cut: boolean;
}

/**
 * Function projectTiles
 *
 * @description
 * Measures the tiles of the home page. The words of a tile without a picture must stay inside it, since
 * the tile clips what leaves it.
 *
 * @param {Page} page - Browser page showing the home page.
 * @returns {Promise<ProjectTile[]>} Tiles in page order.
 */
function projectTiles(page: Page): Promise<ProjectTile[]> {
  return page
    .locator('#projects content-project-cover')
    .evaluateAll((tiles: Element[]): ProjectTile[] =>
      tiles.map((tile: Element): ProjectTile => {
        const box: DOMRect = tile.getBoundingClientRect();
        const picture: boolean = tile.querySelector('img') !== null;
        const words: Element[] = picture ? [] : [...tile.querySelectorAll('*')];
        return {
          picture,
          width: Math.round(box.width),
          ratio: box.width / box.height,
          cut: words
            .map((element: Element): DOMRect => element.getBoundingClientRect())
            .filter((rect: DOMRect): boolean => rect.height > 0)
            .some(
              (rect: DOMRect): boolean =>
                rect.top < box.top - 1 ||
                rect.bottom > box.bottom + 1 ||
                rect.left < box.left - 1 ||
                rect.right > box.right + 1,
            ),
        };
      }),
    );
}

/**
 * Function drawingOverWords
 *
 * @description
 * Scrolls through the about section, whose drawing stays in view beside a longer text, and looks at its layers.
 *
 * @param {Locator} about - About section.
 * @returns {Promise<number[]>} Scroll positions where a layer covers the title, a text or the facts.
 */
function drawingOverWords(about: Locator): Promise<number[]> {
  return about.evaluate(async (section: Element): Promise<number[]> => {
    const layers: Element[] = [...section.querySelectorAll('[role="img"] svg > g')];
    if (layers.length !== 3) throw new Error('Missing drawing');
    const others: Element[] = [...section.querySelectorAll('h2, p, dl')];
    const area: DOMRect = section.getBoundingClientRect();
    const end: number = area.bottom + window.scrollY;
    const covering: number[] = [];
    for (let top: number = area.top + window.scrollY - window.innerHeight; top < end; top += 100) {
      window.scrollTo({ top, behavior: 'instant' });
      await new Promise<number>((done: (time: number) => void): number =>
        requestAnimationFrame(done),
      );
      const words: DOMRect[] = others.map((element: Element): DOMRect =>
        element.getBoundingClientRect(),
      );
      const covers: boolean = layers
        .map((layer: Element): DOMRect => layer.getBoundingClientRect())
        .some((box: DOMRect): boolean =>
          words.some(
            (rect: DOMRect): boolean =>
              box.left < rect.right - 1 &&
              box.right > rect.left + 1 &&
              box.top < rect.bottom - 1 &&
              box.bottom > rect.top + 1,
          ),
        );
      if (covers) covering.push(Math.round(window.scrollY));
    }
    return covering;
  });
}

/**
 * Function pictureLoaded
 *
 * @description
 * Whether the browser has loaded and decoded a picture.
 *
 * @param {Locator} picture - Image element.
 * @returns {Promise<boolean>} Whether the picture shows.
 */
function pictureLoaded(picture: Locator): Promise<boolean> {
  return picture.evaluate(
    (image: HTMLImageElement): boolean => image.complete && image.naturalWidth > 0,
  );
}

test.describe('public site', (): void => {
  test('the home page shows the name, the sections and the navigation', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/');
    await expect(page).toHaveTitle('Valentin Fortin — Développeur web fullstack');
    await expect(page.getByText('Hello, moi c’est Valentin.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Développeur web fullstack',
    );
    for (const id of ['projects', 'skills', 'about', 'journey', 'faq', 'contact']) {
      await expect(page.locator(`#${id}`)).toBeAttached();
    }
    expect(
      await page
        .locator('main section[id]')
        .evaluateAll((sections: Element[]): string[] =>
          sections.map((section: Element): string => section.id),
        ),
    ).toEqual(['projects', 'skills', 'about', 'journey', 'faq', 'contact']);
  });

  test('gives the projects of the home page 16:9 tiles, the first and the last on the whole column', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    test.skip(
      Boolean(process.env['BASE_URL']),
      'The covers of the fixture belong to the isolated SSR harness.',
    );
    await page.goto('/fr/');
    const picture: Locator = page.locator('#projects content-project-cover img').first();
    await picture.scrollIntoViewIfNeeded();
    await expect.poll((): Promise<boolean> => pictureLoaded(picture)).toBe(true);
    // The columns follow the width without the scrollbar: no measure at the step itself.
    for (const width of [1440, 1024, 900, 800, 700, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const tiles: ProjectTile[] = await projectTiles(page);
      expect(tiles, `${width} px`).toHaveLength(4);
      expect(new Set(tiles.map((tile: ProjectTile): boolean => tile.picture)).size).toBe(2);
      const column: number = tiles[0]?.width ?? 0;
      const half: number = width < 768 ? column : (column - 32) / 2;
      for (const [index, tile] of tiles.entries()) {
        const wide: boolean = index === 0 || index === 3;
        expect(Math.abs(tile.width - (wide ? column : half)), `${width} px`).toBeLessThanOrEqual(1);
        // Words alone on the whole column take a lower tile.
        const ratio: number = wide && !tile.picture && column >= 700 ? 30 / 11 : 16 / 9;
        expect(Math.abs(tile.ratio / ratio - 1), `${width} px`).toBeLessThan(0.01);
        expect(tile.cut, `${width} px`).toBe(false);
      }
    }
  });

  test('lights the technologies on the pad in turn, until the reader stops it', async ({
    page,
    browserName,
  }: {
    page: Page;
    browserName: string;
  }): Promise<void> => {
    test.skip(browserName !== 'chromium', 'Only Chromium draws WebGL without a graphics card.');
    await page.goto('/fr/');
    const stage: Locator = page.locator('content-tech-stage');
    const light = (): Promise<string> =>
      stage.evaluate((host: HTMLElement): string => host.style.getPropertyValue('--light'));
    const stop: Locator = stage.getByRole('button', { name: 'Mettre l’animation en pause' });
    await expect(stop).toBeVisible({ timeout: 15_000 });
    const first: string = await light();
    await expect.poll(light, { timeout: 10_000 }).not.toBe(first);
    await stop.click();
    await expect(stage.getByRole('button', { name: 'Lire l’animation' })).toBeVisible();
    // A name still holds its key once the sequence is stopped.
    const lit = (index: number): Promise<string> =>
      stage
        .locator('li content-tech-icon')
        .nth(index)
        .evaluate((logo: HTMLElement): string => logo.style.color);
    for (const index of [1, 2]) {
      await stage.locator('li').nth(index).hover();
      await expect.poll((): Promise<string> => lit(index)).not.toBe('');
    }
    expect(await lit(1)).toBe('');
  });

  test('shows the about section and its entry only once a fact is published', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    test.skip(
      Boolean(process.env['BASE_URL']),
      'The profile without a fact belongs to the isolated SSR harness.',
    );
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const banner: Locator = page.getByRole('banner');
    await page.goto('/en/');
    await expect(page.locator('#skills')).toBeAttached();
    await expect(page.locator('#about')).toHaveCount(0);
    await expect(banner.getByRole('link', { name: 'About', exact: true })).toHaveCount(0);

    await page.goto('/fr/');
    const about: Locator = page.getByRole('region', { name: 'À propos', exact: true });
    await expect(about.getByText('Ville-Exemple', { exact: true })).toBeVisible();
    await expect(
      about.getByRole('img', { name: /^Une application en trois couches : interface / }),
    ).toBeVisible();
    const entry: Locator = banner.getByRole('link', { name: 'À propos', exact: true });
    // The scroll spy follows once the page is hydrated.
    await expect(async (): Promise<void> => {
      await entry.click();
      await expect(entry).toHaveAttribute('aria-current', 'true', { timeout: 1_000 });
    }).toPass();
    await expect(page).toHaveURL(/\/fr\/#about$/);
  });

  test('keeps the drawing of the about section in its column, clear of the text and the facts', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    test.skip(
      Boolean(process.env['BASE_URL']),
      'The texts beside it belong to the isolated SSR harness.',
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/fr/');
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    const about: Locator = page.getByRole('region', { name: 'À propos', exact: true });
    for (const width of [1440, 1180, 1110, 1024, 912, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await drawingOverWords(about), `${width} px`).toEqual([]);
      expect(
        await page.evaluate(
          (): number => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
        `${width} px`,
      ).toBeLessThanOrEqual(0);
    }
  });

  test('opens every question from the first three of the home page', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/');
    const extract: Locator = page.getByRole('region', {
      name: 'Questions fréquentes',
      exact: true,
    });
    await expect(extract.getByRole('heading', { level: 3 })).toHaveCount(3);
    const more: Locator = extract.getByRole('link', { name: 'Toutes les questions', exact: true });
    await expect(more).toHaveAttribute('href', '/fr/faq');
    await more.click();
    await expect(page).toHaveURL(/\/fr\/faq$/);
    await expect(page.getByRole('main').getByRole('heading', { level: 2 })).toHaveCount(4);
  });

  test('lands on the contact from another page once the sections above it have loaded', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/fr/articles');
      // Followed by the router: a plain request would open the page with its sections complete.
      await page.locator('html[data-app]').waitFor({ state: 'attached' });
      await page
        .getByRole('banner')
        .getByRole('link', { name: 'Me contacter', exact: true })
        .click();
      await expect(page).toHaveURL(/\/fr\/#contact$/);
      await expect(page.locator('#faq h3')).toHaveCount(3);
      await expect(page.locator('#skills content-tech-icon svg').first()).toBeAttached();
      const contact: Locator = page.getByRole('region', { name: 'Contact' });
      const margin: number = await contact.evaluate((section: Element): number =>
        Number.parseFloat(getComputedStyle(section).scrollMarginTop),
      );
      await expect
        .poll(
          async (): Promise<number> =>
            Math.abs(((await contact.boundingBox())?.y ?? Infinity) - margin),
          { message: `${width} px` },
        )
        .toBeLessThanOrEqual(2);
    }
  });

  test('opens the published questions from the footer', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: 'FAQ', exact: true }).click();
    await expect(page).toHaveURL(/\/fr\/faq$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Questions fréquentes');
  });

  test('opens a project case study from the home page', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/');
    await page
      .getByRole('link', { name: /Carnet d’accessibilité/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/articles\/accessibility-notebook$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Carnet d’accessibilité');
  });

  test('reaches the projects from the home action, their category and the whole catalogue', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/');
    const action: Locator = page.getByRole('link', { name: 'Voir les projets', exact: true });
    await expect(action).toHaveAttribute('href', '/fr/#projects');
    await action.click();
    await expect(page).toHaveURL(/\/fr\/#projects$/);
    await expect(
      page.getByRole('heading', { level: 2, name: 'Projets', exact: true }),
    ).toBeInViewport();

    await page.goto('/fr/articles?category=projects');
    await expect(
      page.getByRole('button', { name: 'Retirer le filtre Catégorie : Projets', exact: true }),
    ).toBeVisible();

    await page.goto('/fr/');
    await page.setViewportSize({ width: 1280, height: 800 });
    // « Projets » is the home section; « Articles » opens the whole catalogue.
    const banner: Locator = page.getByRole('banner');
    await expect(banner.getByRole('link', { name: 'Projets', exact: true })).toHaveAttribute(
      'href',
      '/fr/#projects',
    );
    await banner.getByRole('link', { name: 'Articles', exact: true }).click();
    await expect(page).toHaveURL(/\/fr\/articles$/);
    await expect(banner.getByRole('link', { name: 'Articles', exact: true })).toHaveAttribute(
      'aria-current',
      'true',
    );
  });

  test('lists the level-2 headings of a case study in its contents and reaches them by fragment', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    // The contents column needs a 1024 px page; the mobile project would hide it.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/articles/library-trails');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Parcours de lecture');
    const sections: { id: string; title: string }[] = await page
      .locator('article > section')
      .evaluateAll((elements: Element[]): { id: string; title: string }[] =>
        elements.map((section: Element): { id: string; title: string } => ({
          id: section.id,
          title: section.querySelector(':scope > h2')?.textContent?.trim() ?? '',
        })),
      );
    expect(sections.length).toBeGreaterThan(1);
    const contents: Locator = page.getByRole('navigation', { name: 'Sommaire' }).getByRole('link');
    const entries: { href: string | null; label: string }[] = await contents.evaluateAll(
      (links: Element[]): { href: string | null; label: string }[] =>
        links.map((link: Element): { href: string | null; label: string } => ({
          href: link.getAttribute('href'),
          label: link.textContent?.trim() ?? '',
        })),
    );
    expect(entries).toEqual(
      sections.map(
        (section: { id: string; title: string }): { href: string | null; label: string } => ({
          href: `/fr/articles/library-trails#${section.id}`,
          label: section.title,
        }),
      ),
    );
    await expect(contents.first()).toHaveAttribute('aria-current', 'true');

    const first: { id: string; title: string } = sections[0] as { id: string; title: string };
    const last: { id: string; title: string } = sections.at(-1) as { id: string; title: string };
    const lastSection: Locator = page.getByRole('region', { name: last.title, exact: true });
    const banner: Locator = page.getByRole('banner');
    // The cards of the other projects are articles too: the case study holds the sections.
    const article: Locator = page.getByRole('article').filter({ has: lastSection });
    await expect(article).toHaveCSS('row-gap', '56px');
    // The link answers once the page is hydrated.
    await expect(async (): Promise<void> => {
      await contents.last().click();
      await expect(page).toHaveURL(new RegExp(`#${last.id}$`), { timeout: 1_000 });
    }).toPass();
    await expect(contents.last()).toHaveAttribute('aria-current', 'true');
    await expect(lastSection).toBeFocused();
    const headerBottom: number = await banner.evaluate(
      (element: HTMLElement): number => element.getBoundingClientRect().bottom,
    );
    await expect
      .poll((): Promise<number> =>
        lastSection.evaluate((element: HTMLElement): number => element.getBoundingClientRect().top),
      )
      .toBeGreaterThan(headerBottom);
    await expect(page.getByRole('heading', { level: 2, name: last.title })).toBeInViewport();

    await contents.first().press('Enter');
    await expect(page).toHaveURL(new RegExp(`#${first.id}$`));
    await expect(contents.first()).toHaveAttribute('aria-current', 'true');
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`#${last.id}$`));
    await expect(contents.last()).toHaveAttribute('aria-current', 'true');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('about:blank');
    await page.goto(`/fr/articles/library-trails#${first.id}`);
    await expect(article).toHaveCSS('row-gap', '40px');
    const mobileHeaderBottom: number = await banner.evaluate(
      (element: HTMLElement): number => element.getBoundingClientRect().bottom,
    );
    await expect
      .poll((): Promise<number> =>
        page
          .getByRole('region', { name: first.title, exact: true })
          .evaluate((element: HTMLElement): number => element.getBoundingClientRect().top),
      )
      .toBeGreaterThan(mobileHeaderBottom);
    await expect(page.getByRole('heading', { level: 2, name: first.title })).toBeInViewport();
  });

  test('serves the English version under /en/', async ({ page }: { page: Page }): Promise<void> => {
    await page.goto('/en/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page).toHaveTitle('Valentin Fortin — Full-stack web developer');
    await expect(page.getByRole('link', { name: 'See the projects' })).toBeVisible();
  });

  test('links the legal pages from the footer', async ({ page }: { page: Page }): Promise<void> => {
    await page.goto('/');
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Politique de confidentialité' })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Politique de confidentialité',
    );
    await expect(page.getByText('Dernière mise à jour : 15 janvier 2025')).toBeVisible();
    await page.goto('/legal-notice');
    await expect(page.getByRole('heading', { name: 'Hébergement' })).toBeVisible();
    // The documents are content (D44): each heading labels its section.
    await expect(page.getByRole('region', { name: 'Hébergement' })).toContainText(
      'Hébergement Démo',
    );
  });

  test('stops a focused control below the sticky header, which keeps its own links in place', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/articles');
    const banner: Locator = page.getByRole('banner');
    const search: Locator = page.getByRole('searchbox', { name: 'Rechercher des articles' });
    for (const control of [search, page.getByRole('button', { name: 'Catégorie', exact: true })]) {
      // Placed under the header, where Shift+Tab may meet it (WCAG 2.4.11).
      await expect(async (): Promise<void> => {
        await control.evaluate((element: HTMLElement): void => {
          (document.activeElement as HTMLElement | null)?.blur();
          window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - 10 });
        });
        expect((await control.boundingBox())?.y).toBeCloseTo(10, 0);
      }).toPass();
      await control.focus();
      await expect
        .poll(async (): Promise<number> => (await control.boundingBox())?.y ?? 0)
        .toBeGreaterThan((await banner.boundingBox())?.height ?? Infinity);
    }

    await page.evaluate((): void => window.scrollTo({ top: 400 }));
    const brand: Locator = banner.getByRole('link', { name: 'Valentin Fortin', exact: true });
    await brand.focus();
    await expect(brand).toBeFocused();
    expect(await page.evaluate((): number => window.scrollY)).toBe(400);
  });

  test('keeps the header on one line from the width that shows its entries', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    // A page of 1024 px, whatever the width of the browser's scrollbar.
    await page.setViewportSize({ width: 1041, height: 800 });
    for (const [path, first] of [
      ['/fr/', 'Projets'],
      ['/en/', 'Projects'],
    ] as const) {
      await page.goto(path);
      const banner: Locator = page.getByRole('banner');
      await expect(banner.getByRole('link', { name: first, exact: true })).toBeVisible();
      const row: { rights: number[]; lefts: number[]; middles: number[] } = await banner.evaluate(
        (header: HTMLElement): { rights: number[]; lefts: number[]; middles: number[] } => {
          const links: DOMRect[] = [...header.querySelectorAll('a')].map(
            (link: HTMLAnchorElement): DOMRect => link.getBoundingClientRect(),
          );
          return {
            rights: links.slice(0, -1).map((link: DOMRect): number => link.right),
            lefts: links.slice(1).map((link: DOMRect): number => link.left),
            middles: links.map((link: DOMRect): number => (link.top + link.bottom) / 2),
          };
        },
      );
      for (const [index, right] of row.rights.entries())
        expect(row.lefts[index], path).toBeGreaterThan(right);
      expect(Math.max(...row.middles) - Math.min(...row.middles), path).toBeLessThan(2);
      expect(
        await page.evaluate(
          (): number => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(0);
    }
  });

  test('fits a 320 px page, the contact link left to the menu', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.setViewportSize({ width: 320, height: 640 });
    for (const [path, contact] of [
      ['/fr/', 'Me contacter'],
      ['/en/', 'Contact me'],
    ] as const) {
      await page.goto(path);
      const banner: Locator = page.getByRole('banner');
      await expect(banner.getByRole('button', { name: 'Menu', exact: true })).toBeInViewport({
        ratio: 1,
      });
      await expect(banner.getByRole('link', { name: contact, exact: true })).toBeHidden();
      expect(
        await page.evaluate(
          (): number => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(0);
    }
    await expect(async (): Promise<void> => {
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(
        page
          .getByRole('dialog', { name: 'Menu', exact: true })
          .getByRole('link', { name: 'Contact', exact: true }),
      ).toBeVisible({ timeout: 1_000 });
    }).toPass();
  });

  test('shows a 404 page for an unknown address', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/this-page-does-not-exist');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Page introuvable');
  });

  test('the contact form flags the fields to fix without sending anything', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    const requests: string[] = [];
    page.on('request', (request: Request): void => {
      if (request.url().includes('/api/contact')) requests.push(request.url());
    });
    await page.goto('/#contact');
    const form: Locator = page.getByRole('form', { name: 'Formulaire de contact' });

    // Section hydrated on approach: the character counter reacts once the code has loaded.
    const message: Locator = form.getByLabel('Message');
    await expect(async (): Promise<void> => {
      await page.locator('#contact').scrollIntoViewIfNeeded();
      await form.scrollIntoViewIfNeeded();
      await message.fill('Bonjour');
      await expect(form.getByText('7 / 2000')).toBeVisible({ timeout: 500 });
    }).toPass();
    await message.fill('');
    await form.getByLabel('Adresse e-mail').fill('camille@');
    await form.getByRole('button', { name: 'Envoyer le message' }).click();
    // Invalid fields are summed up in a toast of the site layout, outside the form.
    await expect(page.getByText(/champs sont à corriger/)).toBeVisible();
    await expect(form.getByLabel('Nom')).toHaveAttribute('aria-invalid', 'true');
    await expect(form.getByLabel('Message')).toHaveAttribute('aria-invalid', 'true');
    // The subject comes first and none is chosen beforehand.
    await expect(form.getByRole('combobox', { name: 'Objet' })).toBeFocused();
    expect(requests).toEqual([]);
  });
});

test.describe('admin', (): void => {
  test('redirects to the login page without a session', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/admin/articles');
    await expect(page).toHaveURL(/\/admin\/login\?redirect=%2Fadmin%2Farticles$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Administration');
  });
});

test.describe('accessibility (axe)', (): void => {
  for (const path of ['/', '/articles/library-trails', '/faq', '/en/', '/privacy', '/error/404']) {
    test(`no serious violation on ${path}`, async ({ page }: { page: Page }): Promise<void> => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const results: Awaited<ReturnType<AxeBuilder['analyze']>> = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa'])
        .analyze();
      const serious: string[] = results.violations
        .filter(
          (v: (typeof results.violations)[number]): boolean =>
            v.impact === 'serious' || v.impact === 'critical',
        )
        .map(
          (v: (typeof results.violations)[number]): string =>
            `${v.id} (${v.nodes.length}): ${v.help}`,
        );
      expect(serious).toEqual([]);
    });
  }
});
