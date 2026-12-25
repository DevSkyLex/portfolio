import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page, type Request } from '@playwright/test';

/**
 * Interface ProjectTile
 * @interface ProjectTile
 *
 * @description
 * Rendered shape of the card of one project on the home page and of its tile (D59).
 */
interface ProjectTile {
  readonly picture: boolean;
  readonly card: number;
  readonly width: number;
  readonly ratio: number;
  readonly beside: boolean;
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
        const texts: DOMRect | undefined = tile.nextElementSibling?.getBoundingClientRect();
        const picture: boolean = tile.querySelector('img') !== null;
        const words: Element[] = picture ? [] : [...tile.querySelectorAll('*')];
        return {
          picture,
          card: Math.round(tile.closest('article')?.getBoundingClientRect().width ?? 0),
          width: Math.round(box.width),
          ratio: box.width / box.height,
          beside: (texts?.left ?? 0) > box.right,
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
    const layers: Element[] = [...section.querySelectorAll('[role="img"] svg > .sheet')];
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

  test('gives the projects of the home page 16:9 tiles, the first and the last beside their texts', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    test.skip(
      Boolean(process.env['BASE_URL']),
      'The covers of the fixture belong to the isolated SSR harness.',
    );
    // At rest from the start: a tile below the window waits closed.
    await page.emulateMedia({ reducedMotion: 'reduce' });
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
      const column: number = tiles[0]?.card ?? 0;
      const stacked: boolean = width < 768;
      for (const [index, tile] of tiles.entries()) {
        const wide: boolean = index === 0 || index === 3;
        const card: number = wide || stacked ? column : (column - 32) / 2;
        expect(Math.abs(tile.card - card), `${width} px`).toBeLessThanOrEqual(1);
        // A picture of the whole column would fill the window: it leaves a third of it to the texts.
        expect(tile.beside, `${width} px`).toBe(wide && !stacked);
        if (tile.beside) expect(tile.width / tile.card, `${width} px`).toBeCloseTo(0.6, 1);
        else expect(tile.width, `${width} px`).toBe(tile.card);
        expect(Math.abs((tile.ratio * 9) / 16 - 1), `${width} px`).toBeLessThan(0.01);
        expect(tile.cut, `${width} px`).toBe(false);
      }
    }
  });

  test('fills the window with the hero, its actions in sight', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    for (const [width, height] of [
      [1440, 900],
      [1920, 1080],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/fr/');
      const foot: number = await page
        .locator('content-hero-section')
        .evaluate((hero: HTMLElement): number => hero.getBoundingClientRect().bottom);
      // In the light theme the hero stops short of the foot of the window by its margin: 12 px, 8 px on a phone.
      expect(foot, `${width} x ${height}`).toBeLessThanOrEqual(height + 1);
      expect(foot, `${width} x ${height}`).toBeGreaterThanOrEqual(height - 13);
      await expect(page.getByRole('link', { name: 'Voir les projets' })).toBeInViewport({
        ratio: 1,
      });
      // The scroll indicator, on the axis of the hero. A phone has none: it would hide the logo of a key.
      const next: Locator = page.getByRole('link', { name: 'Voir la suite de la page' });
      if (width < 768) {
        await expect(next).toBeHidden();
        continue;
      }
      await expect(next).toBeInViewport({ ratio: 1 });
      const off: number = await next.evaluate((link: HTMLElement): number => {
        const middle = (box?: DOMRect): number => (box ? box.left + box.width / 2 : NaN);
        return (
          middle(link.getBoundingClientRect()) -
          middle(link.closest('content-hero-section')?.getBoundingClientRect())
        );
      });
      expect(Math.abs(off), `${width} x ${height}`).toBeLessThan(1);
    }
    // The pad goes on under a window shorter than the hero, and the indicator stays in sight.
    await page.setViewportSize({ width: 1024, height: 680 });
    await page.goto('/fr/');
    const last: Locator = page.getByRole('link', { name: 'Voir la suite de la page' });
    await expect(last).toBeInViewport({ ratio: 1 });
    await last.click();
    await expect(page).toHaveURL(/#projects$/);
    await expect(page.locator('#projects').getByRole('heading').first()).toBeInViewport();
  });

  test('opens with one key of the pad down, then lights them in turn once it is let go', async ({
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
    const names: Locator = stage.locator('content-tech-list');
    const pressed: Locator = names.getByRole('button', { pressed: true });
    await expect(pressed).toHaveCount(1, { timeout: 15_000 });
    await expect.poll(light, { timeout: 15_000 }).not.toBe('');
    // Any of them may be down: the reader takes another one.
    const named = async (button: Locator): Promise<Locator> =>
      names.getByRole('button', { name: (await button.innerText()).trim(), exact: true });
    const opening: Locator = await named(pressed);
    const other: Locator = await named(names.getByRole('button', { pressed: false }).first());
    const first: string = await light();
    // The pointer holds the key of a name; only a press gives the room its colour.
    await other.hover();
    expect(await light()).toBe(first);
    await other.click();
    await expect.poll(light).not.toBe(first);
    const second: string = await light();
    // The same press again lets the key go: the others light up by themselves, one after the other.
    await other.click();
    await expect(pressed).toHaveCount(0);
    await expect.poll(light).not.toBe(second);
    const third: string = await light();
    await expect.poll(light, { timeout: 10_000 }).not.toBe(third);
    // The site follows them, but a neutral one.
    const root: Locator = page.locator('html');
    const lent: string = (await root.getAttribute('data-tint')) ?? '';
    await expect(root).not.toHaveAttribute('data-tint', lent, { timeout: 15_000 });
    await opening.click();
    await expect(pressed).toHaveCount(1);
    await expect.poll(light).toBe(first);
  });

  test('gives the logo, the journey and the favicon the colour of the key that is down', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    const served: string = await (await page.request.get('/fr/')).text();
    // A search engine needs the address of a file.
    expect(served).toContain('href="favicon.svg"');
    expect(served).toMatch(/<html[^>]* data-tint="[a-z]+"/);
    // Each load draws a key; the browser keeps the one of the page that it received.
    const drawnIn = (html: string | undefined): string | undefined =>
      /<html[^>]* data-tint="([a-z]+)"/.exec(html ?? '')?.[1];
    const root: Locator = page.locator('html');
    const key: string | undefined = drawnIn(await (await page.goto('/fr/'))?.text());
    const names: Locator = page.getByRole('group', {
      name: 'Donner au site la couleur d’une technologie',
    });
    const pressed: Locator = names.getByRole('button', { pressed: true });
    /** Colours of the logo, then of the lines of the journey. */
    const colours = (): Promise<string[]> =>
      page.evaluate((): string[] => [
        ...[...document.querySelectorAll('header app-site-logo path')].map(
          (band: Element): string => getComputedStyle(band).fill,
        ),
        getComputedStyle(document.documentElement).getPropertyValue('--brand'),
      ]);
    // The page of the server has two of them, the browser keeps the first.
    const icon: Locator = page.locator('link[rel="icon"]').first();
    // The page draws its icon once it is hydrated.
    await expect(icon).toHaveAttribute('href', /^data:image\/svg\+xml,/);
    await expect(root).toHaveAttribute('data-tint', key ?? '');
    await expect(pressed).toHaveCount(1);
    const free: string = await names.getByRole('button', { pressed: false }).first().innerText();
    const second: Locator = names.getByRole('button', { name: free.trim(), exact: true });
    const opening: string[] = await colours();
    const drawn: string = (await icon.getAttribute('href')) ?? '';
    await second.press('Enter');
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    await expect(pressed).toHaveCount(1);
    await expect.poll(colours).not.toEqual(opening);
    await expect(icon).not.toHaveAttribute('href', drawn);
    // Let go, the site keeps a colour.
    await second.press('Enter');
    await expect(pressed).toHaveCount(0);
    await expect(root).toHaveAttribute('data-tint', /./);
    await expect(icon).toHaveAttribute('href', /^data:image\/svg\+xml,/);
    await second.press('Enter');
    await expect(second).toHaveAttribute('aria-pressed', 'true');
    // The colour follows the reader to another page, until the site is loaded again.
    await page.getByRole('link', { name: 'Articles' }).first().click();
    await expect(page).toHaveURL(/\/articles$/);
    await expect(icon).not.toHaveAttribute('href', drawn);
    expect((await colours()).slice(0, -1)).not.toEqual(opening.slice(0, -1));
    const again: string | undefined = drawnIn(await (await page.reload())?.text());
    await expect(icon).toHaveAttribute('href', /^data:image\/svg\+xml,/);
    await expect(root).toHaveAttribute('data-tint', again ?? '');
  });

  test('gives a colour to the pages that show no technology', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    for (const address of ['/fr/error/404', '/fr/unknown-page', '/fr/admin/login']) {
      await page.goto(address);
      await expect(page.locator('html')).toHaveAttribute('data-tint', /./);
      await expect(page.locator('app-site-logo path').first()).not.toHaveCSS(
        'fill',
        'rgb(255, 79, 174)',
      );
      // The icon of the tab goes with it.
      await expect(page.locator('link[rel="icon"]').first()).toHaveAttribute('href', /^data:/);
    }
    const served: string = await (await page.request.get('/fr/error/404')).text();
    expect(served).toMatch(/<html[^>]* data-tint="[a-z]+"/);
  });

  test('opens and bends a project tile the first time that it crosses the window only, unless less motion is asked for', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/');
    const tile: Locator = page.locator('#projects content-project-cover').last();
    const frame: Locator = tile.getByTestId('tile-frame');
    const outline: Locator = tile.getByTestId('tile-outline');
    const closed = async (): Promise<void> => {
      await expect(outline).toHaveCSS('clip-path', /^inset\(15%/);
      await expect(frame).not.toHaveCSS('rotate', '0deg');
    };
    const open = async (): Promise<void> => {
      await expect(outline).toHaveCSS('clip-path', /^inset\(0/);
      await expect(frame).toHaveCSS('rotate', '0deg');
      await expect(tile.getByTestId('tile-picture')).toHaveCSS('scale', '1');
    };
    /** Scrolls by 20 px a frame, and says whether the tile was bent on the way. */
    const bends = (): Promise<boolean> =>
      frame.evaluate(async (element: HTMLElement): Promise<boolean> => {
        let bent: boolean = false;
        for (let count: number = 0; count < 8; count++) {
          window.scrollBy({ top: 20, behavior: 'instant' });
          await new Promise(requestAnimationFrame);
          await new Promise(requestAnimationFrame);
          bent ||= getComputedStyle(element).transform.startsWith('matrix3d');
        }
        return bent;
      });
    await closed();
    await tile.scrollIntoViewIfNeeded();
    await open();
    expect(await bends()).toBe(true);
    await expect(frame).toHaveCSS('transform', 'none');
    // It has moved: neither the way back to it nor the way back to its page moves it again.
    await page.evaluate((): void => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(tile).not.toBeInViewport();
    await page.evaluate((): Promise<number> => new Promise(requestAnimationFrame));
    await open();
    await tile.scrollIntoViewIfNeeded();
    expect(await bends()).toBe(false);
    await page.getByRole('contentinfo').getByRole('link', { name: 'Mentions légales' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mentions légales');
    await page.goBack();
    await expect(tile).toHaveCSS('--tile-time', '0s');
    await open();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await open();
    await tile.scrollIntoViewIfNeeded();
    expect(await bends()).toBe(false);
  });

  test('starts a new page at its top at once, which keeps its arrivals for the way down', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/articles/library-trails');
    await page.getByRole('contentinfo').scrollIntoViewIfNeeded();
    await page.getByRole('banner').getByRole('link', { name: 'Valentin Fortin' }).click();
    const tile: Locator = page.locator('#projects content-project-cover').last();
    const outline: Locator = tile.getByTestId('tile-outline');
    await expect(outline).toHaveCSS('clip-path', /^inset\(15%/);
    expect(await page.evaluate((): number => window.scrollY)).toBe(0);
    await tile.scrollIntoViewIfNeeded();
    await expect(outline).toHaveCSS('clip-path', /^inset\(0/);
  });

  test('lights a project tile under the pointer, and its edge as the pointer comes near', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/');
    const card: Locator = page.locator('#projects content-project-card').first();
    const tile: Locator = card.locator('content-project-cover');
    const edge: Locator = tile.getByTestId('tile-edge');
    const place = (): Promise<string> =>
      tile.evaluate((host: HTMLElement): string => host.style.getPropertyValue('--rim-x'));
    const embers: Locator = tile.getByTestId('tile-embers');
    await expect(edge).toHaveCSS('opacity', '0');
    await expect(embers).toHaveCSS('display', 'none');
    test.skip(
      !(await page.evaluate((): boolean => matchMedia('(hover: hover)').matches)),
      'Nothing hovers a touch screen.',
    );
    // The card follows the pointer once the page is hydrated.
    await expect
      .poll(async (): Promise<string> => {
        await card.hover({ position: { x: 30, y: 30 } });
        return place();
      })
      .toBe('30px');
    await expect(edge).toHaveCSS('opacity', '1');
    await expect(embers).toHaveCSS('display', 'block');
    await card.hover({ position: { x: 90, y: 60 } });
    await expect.poll(place).toBe('90px');
    // Near the card, the edge alone stays lit.
    const box: Awaited<ReturnType<Locator['boundingBox']>> = await card.boundingBox();
    if (!box) throw new Error('The card has no box.');
    await page.mouse.move(box.x + 90, box.y - 48);
    await expect(edge).toHaveCSS('opacity', /^0\.(4|5)/);
    await expect(embers).toHaveCSS('display', 'none');
    await page.mouse.move(2, 2);
    await expect(edge).toHaveCSS('opacity', '0');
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
      about.getByRole('img', { name: /^Une application en trois couches\s: interface / }),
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

  test('lights the edge of the tiles of the sections under the pointer, the questions and the contact included', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/');
    test.skip(
      !(await page.evaluate((): boolean => matchMedia('(hover: hover)').matches)),
      'Nothing hovers a touch screen.',
    );
    const edge = (tile: Locator): Promise<string> =>
      tile.evaluate((host: Element): string => {
        const { display, opacity }: CSSStyleDeclaration = getComputedStyle(host, '::after');
        return display === 'none' ? display : opacity;
      });
    for (const [section, count] of [
      ['skills', 4],
      ['faq', 1],
      ['contact', 1],
    ] as const) {
      const tiles: Locator = page.locator(`#${section} [data-slot="tile"]`);
      await expect(tiles).toHaveCount(count);
      const tile: Locator = tiles.first();
      await tile.scrollIntoViewIfNeeded();
      expect(await edge(tile)).toBe('0');
      // The contact and the questions follow the pointer once they are hydrated, on approach.
      await expect
        .poll(async (): Promise<string> => {
          await tile.hover({ position: { x: 12, y: 40 } });
          await tile.hover({ position: { x: 14, y: 40 } });
          return edge(tile);
        })
        .toBe('1');
      await page.mouse.move(1, 1);
      await expect.poll((): Promise<string> => edge(tile)).toBe('0');
    }
  });

  test('lays the header of an article on a tile, its technologies after their logos', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/articles/library-trails');
    const header: Locator = page.locator('content-article-header');
    const tile: Locator = header.locator('[data-slot="tile"]');
    await expect(tile.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(header.locator('dd content-tech-icon svg').first()).toBeVisible();
    if (!(await page.evaluate((): boolean => matchMedia('(hover: hover)').matches))) return;
    const rim = (): Promise<string> =>
      tile.evaluate((host: HTMLElement): string => host.style.getPropertyValue('--rim'));
    await expect
      .poll(async (): Promise<string> => {
        await tile.hover({ position: { x: 12, y: 40 } });
        await tile.hover({ position: { x: 14, y: 40 } });
        return rim();
      })
      .toBe('1.00');
  });

  test('draws the code of an error on three keys, inside the page', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    for (const width of [1440, 820, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/fr/error/404');
      const keys: Locator = page.locator('app-error-keys');
      await expect(keys).toBeInViewport({ ratio: 1 });
      await expect(keys.locator('app-lit-key')).toHaveText(['4', '0', '4']);
      expect(
        await page.evaluate(
          (): number => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
        `${width} px`,
      ).toBeLessThanOrEqual(0);
    }
  });

  test('makes a link of the whole line of a technology, whose logo lights up under the pointer', async ({
    page,
    isMobile,
  }: {
    page: Page;
    isMobile: boolean;
  }): Promise<void> => {
    await page.goto('/');
    const line: Locator = page
      .locator('#skills content-tech-list li')
      .filter({ has: page.locator('content-tech-icon svg') })
      .filter({ has: page.getByRole('link') })
      .first();
    const target: string = (await line.getByRole('link').getAttribute('href')) ?? '';
    const width: number = (await line.boundingBox())?.width ?? 0;
    // Its right end, away from the name.
    const end: { x: number; y: number } = { x: width - 4, y: 8 };
    if (!isMobile) {
      // Whether the logo has the colour of the site.
      const lit: () => Promise<boolean> = (): Promise<boolean> =>
        line.locator('content-tech-icon').evaluate((icon: Element): boolean => {
          const brand: HTMLElement = document.createElement('i');
          brand.style.color = 'var(--brand)';
          icon.after(brand);
          const same: boolean = getComputedStyle(icon).color === getComputedStyle(brand).color;
          brand.remove();
          return same;
        });
      expect(await lit()).toBe(false);
      await line.hover({ position: end });
      await expect.poll(lit).toBe(true);
    }
    await line.click({ position: end });
    await expect(page).toHaveURL((url: URL): boolean => `${url.pathname}${url.search}` === target);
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
    await expect(page.getByRole('checkbox', { name: /^Projets\b/ })).toBeChecked();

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

  test('slides the bar of the contents to the section being read', async ({
    page,
    isMobile,
  }): Promise<void> => {
    test.skip(isMobile, 'The contents stand beside the article on a wide page only.');
    await page.goto('/fr/articles/library-trails');
    const contents: Locator = page.getByRole('navigation', { name: 'Sommaire' });
    const bar: Locator = contents.locator('[data-slot="contents-mark"]');
    /** How far the bar is from its place beside an entry, 6 px short of each end. */
    const gap = async (entry: Locator): Promise<number> => {
      const from: { y: number; height: number } | null = await bar.boundingBox();
      const to: { y: number; height: number } | null = await entry.boundingBox();
      return from && to
        ? Math.abs(from.y - 6 - to.y) + Math.abs(from.height + 12 - to.height)
        : Infinity;
    };
    const first: Locator = contents.getByRole('link').first();
    const last: Locator = contents.getByRole('link').last();
    await expect.poll((): Promise<number> => gap(first)).toBeLessThan(2);

    await bar.evaluate((element: HTMLElement): void => {
      element.addEventListener('transitionrun', (event: TransitionEvent): void => {
        element.dataset['ran'] = `${element.dataset['ran'] ?? ''} ${event.propertyName}`;
      });
    });
    await last.click();
    await expect(last).toHaveAttribute('aria-current', 'true');
    await expect(bar).toHaveAttribute('data-ran', /translate/);
    await expect.poll((): Promise<number> => gap(last)).toBeLessThan(2);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(bar).toHaveCSS('transition-property', 'none');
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
    await expect(page.getByText('Dernière mise à jour\u00a0: 15 janvier 2025')).toBeVisible();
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
    // The filters scroll with a page of this width; the column of a wider one stays in the window.
    await page.setViewportSize({ width: 900, height: 700 });
    await page.goto('/articles');
    const banner: Locator = page.getByRole('banner');
    const search: Locator = page.getByRole('searchbox', { name: 'Rechercher des articles' });
    for (const control of [search, page.getByRole('button', { name: 'Filtrer' })]) {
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

  test('folds the article filters of a phone, the choices left in sight', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/articles');
    const toggle: Locator = page.getByRole('button', { name: /^Filtrer/ });
    const technologies: Locator = page.getByRole('group', { name: /^Technologies/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(technologies).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const css: Locator = technologies.getByRole('checkbox', { name: /^CSS\b/ });
    await css.check();
    await expect(page).toHaveURL(/\?tag=css$/);
    expect(
      await page.evaluate(
        (): number => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(0);

    await toggle.click();
    await expect(page.getByRole('checkbox')).toHaveCount(1);
    await expect(toggle).toHaveAccessibleName(/1 valeur choisie/);
    await css.uncheck();
    // The choice leaves the page with its line: the number of articles takes the focus.
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await expect(page.getByRole('status').filter({ hasText: /articles?\s*$/ })).toBeFocused();
    await expect(page).toHaveURL(/\/articles$/);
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

  test('slides the bar of the navigation to the entry being read, and rolls the word under the pointer', async ({
    page,
    isMobile,
  }): Promise<void> => {
    test.skip(isMobile, 'The navigation of the header needs a wide page.');
    await page.goto('/fr/');
    const navigation: Locator = page.getByRole('navigation', {
      name: 'Navigation principale',
      exact: true,
    });
    const bar: Locator = navigation.locator('[data-slot="nav-mark"]');
    /** How far the bar is from both ends of an entry. */
    const gap = async (entry: Locator): Promise<number> => {
      const from: { x: number; width: number } | null = await bar.boundingBox();
      const to: { x: number; width: number } | null = await entry.boundingBox();
      return from && to ? Math.abs(from.x - to.x) + Math.abs(from.width - to.width) : Infinity;
    };
    // No entry is read on the first screen.
    await expect(navigation.locator('[aria-current]')).toHaveCount(0);
    await expect(bar).toHaveCount(0);

    const articles: Locator = navigation.getByRole('link', { name: 'Articles', exact: true });
    const projects: Locator = navigation.getByRole('link', { name: 'Projets', exact: true });
    await projects.click();
    await expect(projects).toHaveAttribute('aria-current', 'true');
    await expect.poll((): Promise<number> => gap(projects)).toBeLessThan(2);

    await articles.hover();
    const words: Locator = articles.locator('span > span:nth-child(2)');
    await expect(words).toHaveCSS('translate', '0px');
    await articles.click();
    await expect(page).toHaveURL(/\/articles$/);
    await expect(articles).toHaveAttribute('aria-current', 'true');
    await expect.poll((): Promise<number> => gap(articles)).toBeLessThan(2);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(bar).toHaveCSS('transition-property', 'none');
    await expect(words).toBeHidden();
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
      // The blocks of a page fade in as they arrive: caught half-way, one would be read as too pale.
      await page.emulateMedia({ reducedMotion: 'reduce' });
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
            `${v.id}: ${v.nodes.map((node: (typeof v.nodes)[number]): string => `${node.target.join(' ')} ${node.failureSummary ?? ''}`).join(' | ')}`,
        );
      expect(serious).toEqual([]);
    });
  }
});
