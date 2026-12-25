import {
  expect,
  test,
  type APIRequestContext,
  type APIResponse,
  type Locator,
  type Page,
} from '@playwright/test';
import { chooseFooterOption } from '@internal/web-e2e/support/site';

interface FlowchartAppearance {
  readonly cardGround: boolean;
  readonly pageNodes: boolean;
  readonly roundedNodes: boolean;
  readonly visibleBorders: boolean;
  readonly shadowless: boolean;
  readonly roundedConnectors: boolean;
  readonly compactArrowheads: boolean;
}

/** Measures the generated SVG's styles in the browser without changing the displayed image. */
function flowchartAppearance(diagram: Locator): Promise<FlowchartAppearance> {
  return diagram.evaluate((image: HTMLImageElement): FlowchartAppearance => {
    const markup: string = decodeURIComponent(image.src.slice(image.src.indexOf(',') + 1));
    const parsed: Document = new DOMParser().parseFromString(markup, 'image/svg+xml');
    const svg: Element = document.importNode(parsed.documentElement, true);
    const probe: HTMLDivElement = document.createElement('div');
    // SVG transforms need layout in Chromium and WebKit even when the probe is off-screen.
    probe.style.cssText =
      'position:fixed;left:-10000px;visibility:hidden;background:var(--surface-raised);color:var(--surface);border-color:var(--border-strong)';
    probe.append(svg);
    document.body.append(probe);
    try {
      const node: Element | null = svg.querySelector('.node rect.label-container');
      const edge: Element | null = svg.querySelector('.flowchart-link');
      const tip: Element | null = svg.querySelector('marker[id$="-pointEnd"] .arrowMarkerPath');
      const frame: HTMLElement | null = image.closest('[data-slot="diagram-frame"]');
      if (!node || !edge || !tip || !frame) throw new Error('Missing flowchart shape');
      const nodeStyle: CSSStyleDeclaration = getComputedStyle(node);
      const radius: string = getComputedStyle(document.documentElement)
        .getPropertyValue('--radius-xl')
        .trim();
      return {
        cardGround:
          getComputedStyle(frame).backgroundColor === getComputedStyle(probe).backgroundColor,
        pageNodes: nodeStyle.fill === getComputedStyle(probe).color,
        roundedNodes: nodeStyle.getPropertyValue('rx') === radius,
        visibleBorders: nodeStyle.stroke === getComputedStyle(probe).borderTopColor,
        shadowless:
          nodeStyle.filter === 'none' &&
          getComputedStyle(node.parentElement ?? node).filter === 'none' &&
          getComputedStyle(frame).boxShadow === 'none',
        roundedConnectors: getComputedStyle(edge).strokeLinecap === 'round',
        compactArrowheads: getComputedStyle(tip).transform !== 'none',
      };
    } finally {
      probe.remove();
    }
  });
}

const ORBITE_FLOWCHART: FlowchartAppearance = {
  cardGround: true,
  pageNodes: true,
  roundedNodes: true,
  visibleBorders: true,
  shadowless: true,
  roundedConnectors: true,
  compactArrowheads: true,
};

/** Width of the drawing of a figure or a dialog on the screen. */
function drawnWidth(owner: Locator): Promise<number> {
  return owner
    .getByRole('img')
    .evaluate((image: HTMLElement): number => image.getBoundingClientRect().width);
}

/** Drags a diagram towards its end and back with the mouse, which leaves the frame on the way. */
async function dragDiagram(viewport: Locator): Promise<void> {
  const page: Page = viewport.page();
  const offsets = (): Promise<number[]> =>
    viewport.evaluate((element: HTMLElement): number[] =>
      [element.scrollLeft, element.scrollTop].map(Math.round),
    );
  await viewport.scrollIntoViewIfNeeded();
  const box: { x: number; y: number; width: number; height: number } | null =
    await viewport.boundingBox();
  if (!box) throw new Error('Missing diagram frame');
  const x: number = Math.round(box.x + 20);
  const y: number = Math.round(box.y + box.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 40, y - 15, { steps: 4 });
  await expect.poll(offsets).toEqual([40, 15]);
  await page.mouse.move(x, y, { steps: 4 });
  await expect.poll(offsets).toEqual([0, 0]);
  await page.mouse.up();
  await page.mouse.move(x - 40, y - 15, { steps: 4 });
  expect(await offsets()).toEqual([0, 0]);
}

/**
 * Pans a diagram that exceeds its frame both ways: with the mouse that drags it, then its arrows, or on
 * touch, where a finger scrolls the drawing and the arrows are absent.
 */
async function panDiagram(viewport: Locator, controls: Locator, touch: boolean): Promise<void> {
  if (touch) {
    await expect(controls.getByRole('button')).toHaveCount(3);
    await viewport.evaluate((element: HTMLElement): void => element.scrollBy(100, 40));
    return;
  }
  const left: Locator = controls.getByRole('button', { name: 'Vers la gauche' });
  const right: Locator = controls.getByRole('button', { name: 'Vers la droite' });
  const up: Locator = controls.getByRole('button', { name: 'Vers le haut' });
  const down: Locator = controls.getByRole('button', { name: 'Vers le bas' });
  await expect(left).toBeDisabled();
  await expect(up).toBeDisabled();
  await expect(right).toBeEnabled();
  await expect(down).toBeEnabled();
  await dragDiagram(viewport);
  await expect(left).toBeDisabled();
  await expect(up).toBeDisabled();
  await right.press('Enter');
  await expect(left).toBeEnabled();
  await down.click();
  await expect(up).toBeEnabled();
}

/** Unfolds the filters of the list, which a narrow page keeps behind a button. */
async function openFilters(page: Page): Promise<void> {
  const toggle: Locator = page.getByRole('button', { name: /^Filtrer/ });
  if (await toggle.isVisible()) await toggle.click();
}

test('serves fresh collections and hydrates project diagrams without rebuilding', async ({
  request,
  page,
}: {
  request: APIRequestContext;
  page: Page;
}): Promise<void> => {
  test.skip(
    Boolean(process.env['BASE_URL']),
    'Mutable fixtures belong to the isolated SSR harness.',
  );
  await request.post('/__e2e/snapshot');
  try {
    const missing: APIResponse = await request.get('/fr/articles/runtime-publication');
    expect(missing.status()).toBe(404);
    expect(await (await request.get('/sitemap.xml')).text()).not.toContain(
      '/articles/runtime-publication',
    );
    await request.post('/__e2e/snapshot?changed=1');
    for (const locale of ['fr', 'en']) {
      const response: APIResponse = await request.get(`/${locale}/articles/runtime-publication`);
      expect(response.status()).toBe(200);
      const html: string = await response.text();
      expect(html).toContain('Runtime publication');
      expect(html).toContain('flowchart LR');
      expect(html).toMatch(/<title>[^<]+<\/title>/);
      expect(html).toContain(`https://valentin-fortin.pro/${locale}/articles/runtime-publication`);
      expect(html).toMatch(/rel="canonical"/);
      expect(html).toMatch(/hreflang="fr"/);
      expect(html).toMatch(/hreflang="en"/);
    }
    expect(await (await request.get('/sitemap.xml')).text()).toContain(
      '/fr/articles/runtime-publication',
    );
    const sitemap: string = await (await request.get('/sitemap.xml')).text();
    expect(sitemap).toContain('/fr/articles/sample-article-5');
    expect(sitemap).toContain('/en/articles/sample-article-5');
    expect((await request.get('/fr/articles/missing-article')).status()).toBe(404);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/fr/');
    await expect(page.locator('#projects article')).toHaveCount(4);
    await expect(page.locator('#articles')).toHaveCount(0);
    await page.getByRole('link', { name: 'Tous les projets', exact: true }).click();
    await expect(page).toHaveURL(/\/fr\/articles\?category=projects$/);
    await expect(page.locator('content-project-card')).toHaveCount(8);
    await expect(page.getByRole('link', { name: /Sample project 3/ })).toBeVisible();
    const categories: Locator = page.getByRole('group', { name: 'Catégorie' });
    const projects: Locator = categories.getByRole('checkbox', { name: /^Projets\b/ });
    await expect(projects).toBeChecked();
    await projects.uncheck();
    await expect(page).toHaveURL(/\/fr\/articles$/);
    await expect(page.locator('content-project-card')).toHaveCount(13);
    await expect(page.getByRole('link', { name: /Sample article 5/ })).toBeVisible();
    await openFilters(page);
    await categories.getByRole('checkbox', { name: /^Ingénierie\b/ }).check();
    await expect(page.locator('content-project-card')).toHaveCount(3);
    await categories.getByRole('checkbox', { name: /^Design\b/ }).check();
    await expect(page.locator('content-project-card')).toHaveCount(5);
    const tags: Locator = page.getByRole('group', { name: 'Technologies et sujets' });
    await tags.getByRole('checkbox', { name: /^Web\b/ }).press('Space');
    await expect(page.locator('content-project-card')).toHaveCount(3);
    await categories.getByRole('checkbox', { name: /^Design\b/ }).uncheck();
    await expect(page.locator('content-project-card')).toHaveCount(2);
    const search: Locator = page.getByRole('searchbox', { name: 'Rechercher des articles' });
    await search.fill('Sample article 3');
    await expect(page.locator('content-project-card')).toHaveCount(1);
    await expect
      .poll((): string | null => new URL(page.url()).searchParams.get('q'))
      .toBe('Sample article 3');
    expect(new URL(page.url()).searchParams.getAll('category')).toEqual(['engineering']);
    expect(new URL(page.url()).searchParams.getAll('tag')).toEqual(['web']);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    await expect(search).toHaveValue('Sample article 3');
    await expect(page.locator('content-project-card')).toHaveCount(1);
    await expect(categories.getByRole('checkbox', { name: /^Ingénierie\b/ })).toBeChecked();
    await expect(tags.getByRole('checkbox', { name: /^Web\b/ })).toBeChecked();
    await search.fill('missing-article-query');
    await expect(page.locator('content-project-card')).toHaveCount(0);
    const empty: Locator = page.locator('#article-results [data-slot="empty"]');
    await expect(empty.getByRole('heading', { name: 'Aucun résultat.' })).toBeVisible();
    await expect(empty.getByText('Modifiez la recherche ou retirez des filtres.')).toBeVisible();
    await page.getByRole('button', { name: 'Réinitialiser', exact: true }).click();
    await expect(search).toHaveValue('');
    await expect(page.locator('content-project-card')).toHaveCount(13);
    await expect(empty).toHaveCount(0);
    await page.getByRole('link', { name: /Sample article 3/ }).click();
    await expect(page).toHaveURL(/\/fr\/articles\/sample-article-3$/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://valentin-fortin.pro/fr/articles/sample-article-3',
    );

    const admin: string = await (await request.get('/fr/admin/login')).text();
    expect(admin).not.toContain('Runtime publication');

    await page.goto('/en/articles?category=projects');
    await expect(page.locator('content-project-card')).toHaveCount(8);
    await expect(
      page.getByRole('group', { name: 'Category' }).getByRole('checkbox', { name: /^Projects\b/ }),
    ).toBeChecked();
    await expect(page.getByRole('link', { name: /Sample article 1/ })).toHaveCount(0);

    await page.goto('/fr/articles?category=projects&tag=architecture');
    await expect(page.locator('#article-results content-project-card')).toHaveCount(1);
    const taggedProject: Locator = page
      .getByRole('article')
      .filter({ has: page.getByRole('link', { name: /Runtime publication/ }) });
    // A card names its technologies in words, beside their logo.
    await expect(taggedProject.getByText(/\bVue\.js\b/)).toBeVisible();

    await page.goto('/fr/articles?category=engineering&tag=vue');
    await expect(page.locator('#article-results content-project-card')).toHaveCount(3);
    // A choice stands in the list, past the first technologies too.
    await expect(tags.getByRole('checkbox', { name: 'Vue.js', exact: true })).toBeChecked();

    await page.setViewportSize({ width: 1440, height: 900 });
    // A picture of an article straightens as the reader scrolls to it.
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/fr/articles/runtime-publication');
    const picture: Locator = page
      .getByRole('article')
      .getByRole('img', { name: /^Capture d.exemple au format / });
    await expect(picture).toHaveCSS('transform', /^matrix3d/);
    // The diagrams above it take their height meanwhile and push it down.
    await expect
      .poll((): Promise<string> =>
        picture.evaluate((image: Element): string => {
          image.scrollIntoView({ behavior: 'instant' });
          const { transform, clipPath }: CSSStyleDeclaration = getComputedStyle(image);
          return `${transform} ${clipPath}`;
        }),
      )
      .toBe('none none');
    // Once: it does not twist again on the way back.
    await page.evaluate((): void => window.scrollTo({ top: 0, behavior: 'instant' }));
    await expect(picture).not.toBeInViewport();
    await expect(picture).toHaveCSS('transform', 'none');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript((): void => {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: (source: string): Promise<void> => {
            sessionStorage.setItem('test-mermaid-source', source);
            return Promise.resolve();
          },
        },
      });
    });
    await page.goto('/fr/articles/runtime-publication');
    const diagram: Locator = page.getByRole('img', {
      name: 'The browser sends a request to the API.',
    });
    await expect
      .poll((): Promise<boolean> =>
        diagram.evaluate(
          (image: HTMLImageElement): boolean => image.complete && image.naturalWidth > 0,
        ),
      )
      .toBe(true);
    await expect(diagram).toHaveAttribute('src', /%23111111/);
    expect(await flowchartAppearance(diagram)).toEqual(ORBITE_FLOWCHART);
    const smallFigure: Locator = page.getByRole('figure').filter({ has: diagram });
    expect(
      await smallFigure.evaluate((figure: HTMLElement): number =>
        Math.abs(
          figure.getBoundingClientRect().width - (figure.closest('article')?.clientWidth ?? 0),
        ),
      ),
    ).toBeLessThan(1);
    const smallControls: Locator = smallFigure.getByRole('group', { name: 'Commandes du schéma' });
    // The whole drawing fits its frame: zoom and reset, no arrow.
    await expect(smallControls.getByRole('button')).toHaveCount(3);
    await expect(smallControls.getByRole('button', { name: 'Vers la droite' })).toHaveCount(0);
    await expect(page.getByText('Invalid diagram source', { exact: true })).toBeVisible();
    await chooseFooterOption(page, 'Thème', 'Clair');
    await expect(diagram).toHaveAttribute('src', /%23f5f5f5/);
    expect(await flowchartAppearance(diagram)).toEqual(ORBITE_FLOWCHART);

    // An architecture diagram comes with the page: no library draws it.
    const served: APIResponse = await request.get('/fr/articles/runtime-publication');
    expect(await served.text()).toContain('Site vers API&nbsp;: HTTPS');
    const architecture: Locator = page
      .getByRole('figure')
      .filter({ hasText: 'The site calls its API.' });
    await expect(architecture.getByRole('listitem')).toHaveText([
      'Site',
      'API',
      'Site vers API : HTTPS',
    ]);

    const heading: string = 'Architecture and responsibilities of the published application';
    const toc: Locator = page.getByRole('navigation', { name: 'Sommaire' });
    const link: Locator = toc.getByRole('link', { name: heading });
    // A long title wraps in full: more than one 20 px line between the two 8 px paddings.
    expect(
      await link.evaluate((element: HTMLElement): { cut: boolean; wraps: boolean } => ({
        cut: element.scrollWidth > element.clientWidth,
        wraps: element.offsetHeight > 36,
      })),
    ).toEqual({ cut: false, wraps: true });
    await link.click();
    await expect(page).toHaveURL(
      /#architecture-and-responsibilities-of-the-published-application$/,
    );

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(toc).toBeHidden();
    await expect(diagram).toBeVisible();
    const largeViewport: Locator = page.getByRole('region', {
      name: 'A wide and tall validation pipeline.',
    });
    const largeFigure: Locator = page.getByRole('figure').filter({ has: largeViewport });
    const controls: Locator = largeFigure.getByRole('group', { name: 'Commandes du schéma' });
    await expect(largeViewport).toHaveAttribute('tabindex', '0');
    const touch: boolean = await page.evaluate(
      (): boolean => matchMedia('(pointer: coarse)').matches,
    );
    await panDiagram(largeViewport, controls, touch);
    expect(
      await largeViewport.evaluate(
        (viewport: HTMLElement): boolean => viewport.scrollLeft > 0 && viewport.scrollTop > 0,
      ),
    ).toBe(true);
    expect(
      await largeFigure.evaluate((figure: HTMLElement): boolean => {
        const article: HTMLElement | null = figure.closest('article');
        return !!article && figure.offsetWidth === article.clientWidth;
      }),
    ).toBe(true);

    // The controls stand in the card, under the drawing and never over it.
    expect(
      await controls.evaluate((group: HTMLElement): boolean => {
        const figure: HTMLElement | null = group.closest('figure');
        const viewport: Element | null | undefined = figure?.querySelector('[role="region"]');
        if (!figure || !viewport) return false;
        const row: DOMRect = group.getBoundingClientRect();
        return (
          row.top >= viewport.getBoundingClientRect().bottom &&
          row.bottom <= figure.getBoundingClientRect().bottom
        );
      }),
    ).toBe(true);

    const largeImage: Locator = largeViewport.getByRole('img');
    const originalWidth: number = await largeImage.evaluate(
      (image: HTMLImageElement): number => image.clientWidth,
    );
    await controls.getByRole('button', { name: 'Zoom avant' }).click();
    await expect
      .poll(() => largeImage.evaluate((image: HTMLImageElement): number => image.clientWidth))
      .toBeGreaterThan(originalWidth);
    await controls.getByRole('button', { name: 'Zoom arrière' }).click();
    await expect
      .poll(() => largeImage.evaluate((image: HTMLImageElement): number => image.clientWidth))
      .toBe(originalWidth);
    await controls.getByRole('button', { name: 'Zoom avant' }).click();
    await controls.getByRole('button', { name: 'Réinitialiser la vue' }).click();
    // Back to the size the diagram opened at.
    await expect
      .poll(() => largeImage.evaluate((image: HTMLImageElement): number => image.clientWidth))
      .toBe(originalWidth);
    await expect
      .poll(() =>
        largeViewport.evaluate(
          (viewport: HTMLElement): number => viewport.scrollLeft + viewport.scrollTop,
        ),
      )
      .toBe(0);

    await largeFigure.getByRole('button', { name: 'Copier le code Mermaid' }).click();
    await expect(largeFigure.getByRole('status')).toHaveText('Code copié');
    expect(await page.evaluate(() => sessionStorage.getItem('test-mermaid-source'))).toContain(
      'Start --> Queue --> Check',
    );
    const expand: Locator = largeFigure.getByRole('button', { name: 'Agrandir le schéma' });
    const widthInArticle: number = await drawnWidth(largeFigure);
    await expand.press('Enter');
    const dialog: Locator = page.getByRole('dialog', {
      name: 'A wide and tall validation pipeline.',
    });
    await expect(dialog).toBeVisible();
    expect(await drawnWidth(dialog)).toBeGreaterThan(widthInArticle);
    // It covers the window of a phone, beside the room that a scrollbar keeps in some engines.
    expect(
      await dialog.evaluate(
        (panel: HTMLElement): number =>
          (panel.offsetWidth * panel.offsetHeight) / (innerWidth * innerHeight),
      ),
    ).toBeGreaterThan(0.95);
    await expect(
      dialog.getByRole('group', { name: 'Commandes du schéma' }).getByRole('button'),
    ).toHaveCount(touch ? 3 : 7);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(expand).toBeFocused();

    await chooseFooterOption(page, 'Thème', 'Sombre');
    await expect(diagram).toHaveAttribute('src', /%23111111/);

    // A direct link opens before Mermaid expands the content above the destination. With default
    // motion: the browser glides to the fragment while the page corrects its position.
    const destination: Locator = page.getByRole('region', {
      name: 'Résultat de démonstration',
      exact: true,
    });
    const anchor: string = 'resultat-de-demonstration';
    await expect(destination).toHaveAttribute('id', anchor);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('about:blank');
    await page.goto(`/fr/articles/runtime-publication#${anchor}`);
    await expect(largeImage).toBeVisible();
    await expect
      .poll((): Promise<number> =>
        destination.evaluate((section: HTMLElement): number =>
          Math.abs(
            section.getBoundingClientRect().top -
              Number.parseFloat(getComputedStyle(section).scrollMarginTop),
          ),
        ),
      )
      .toBeLessThan(2);
  } finally {
    await request.post('/__e2e/snapshot');
  }
});
