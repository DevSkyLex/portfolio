import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { endlessAnimations } from '@internal/web-e2e/support/site';

/** Storage key of the settings, shared with `public/theme.js`. */
const STORAGE_KEY: string = 'display';

/** Every setting that changes how a page is laid out or painted. */
const ALL: Readonly<Record<string, string>> = {
  text: '150',
  spacing: 'wide',
  font: 'legible',
  contrast: 'more',
  links: 'underlined',
  focus: 'strong',
  motion: 'less',
};

/** Saves settings before the first script of each page. */
async function save(page: Page, settings: Readonly<Record<string, string>>): Promise<void> {
  await page.addInitScript(
    ([key, value]: readonly [string, string]): void => localStorage.setItem(key, value),
    [STORAGE_KEY, JSON.stringify(settings)] as const,
  );
}

/** Opens the panel from the footer. */
async function openPanel(page: Page): Promise<Locator> {
  await page
    .getByRole('contentinfo')
    .getByRole('button', { name: 'Réglages d’accessibilité' })
    .click();
  const panel: Locator = page.getByRole('dialog', { name: 'Réglages d’accessibilité' });
  await expect(panel).toBeVisible();
  return panel;
}

test.describe('accessibility settings', (): void => {
  test('are the second stop of the keyboard, and stop every movement at once', async ({
    page,
    browserName,
  }: {
    page: Page;
    browserName: string;
  }): Promise<void> => {
    test.skip(browserName === 'webkit', 'Safari leaves the buttons out of the tab order.');
    await page.goto('/fr/');
    const html: Locator = page.locator('html');
    await expect(html).toHaveAttribute('data-app', '');
    // Once the key that is down at first goes back up, the pad presses the others by itself, where WebGL draws it. The
    // event leaves the focus alone.
    if (browserName === 'chromium') {
      const down: Locator = page.getByRole('main').getByRole('button', { pressed: true });
      await expect(down).toHaveCount(1, { timeout: 15_000 });
      const lent: string = (await html.getAttribute('data-tint')) ?? '';
      await down.dispatchEvent('click');
      await expect(html).not.toHaveAttribute('data-tint', lent, { timeout: 15_000 });
    }
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Aller au contenu' })).toBeFocused();
    await page.keyboard.press('Tab');
    const opener: Locator = page
      .getByRole('button', { name: 'Réglages d’accessibilité' })
      .and(page.locator(':focus'));
    // Whole, with room for its ring.
    const box: Awaited<ReturnType<Locator['boundingBox']>> = await opener.boundingBox();
    expect(Math.min(box?.x ?? 0, box?.y ?? 0)).toBeGreaterThanOrEqual(6);
    await page.keyboard.press('Enter');
    const motion: Locator = page.getByRole('switch', { name: 'Réduire les animations' });
    await expect(motion).toBeFocused();
    await expect(motion).not.toBeChecked();
    await page.keyboard.press('Space');
    await expect(motion).toBeChecked();
    await expect(html).toHaveAttribute('data-motion', 'less');
    expect(await endlessAnimations(page)).toEqual([]);
    // The keys of the pad stay as they are: none gives its colour to the site any more.
    const changes: Promise<number> = html.evaluate(
      (root: HTMLElement): Promise<number> =>
        new Promise<number>((resolve: (count: number) => void): void => {
          let count: number = 0;
          new MutationObserver((): number => count++).observe(root, {
            attributeFilter: ['data-tint'],
          });
          setTimeout((): void => resolve(count), 3500);
        }),
    );
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(opener).toBeFocused();
    expect(await changes).toBe(0);
  });

  test('apply at once, last for the next visit, and go back in one press', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/faq');
    const html: Locator = page.locator('html');
    const size = (): Promise<string> =>
      html.evaluate((root: HTMLElement): string => getComputedStyle(root).fontSize);
    const before: string = await size();
    let panel: Locator = await openPanel(page);
    await panel.getByRole('radio', { name: 'Très grande' }).click();
    await panel.getByRole('switch', { name: 'Renforcer les contrastes' }).click();
    await panel.getByText('Souligner les liens').click();
    expect(await size()).toBe(`${parseFloat(before) * 1.5}px`);
    await page.reload();

    // Applied before the first paint by public/theme.js, from localStorage.
    await expect(html).toHaveAttribute('data-text', '150');
    await expect(html).toHaveAttribute('data-contrast', 'more');
    await expect(html).toHaveAttribute('data-links', 'underlined');
    panel = await openPanel(page);
    await expect(panel.getByRole('radio', { name: 'Très grande' })).toBeChecked();
    await panel.getByRole('button', { name: 'Rétablir les réglages par défaut' }).click();
    await expect(panel.getByRole('status')).toHaveText('Réglages par défaut rétablis.');
    expect(await size()).toBe(before);
    await expect(html).not.toHaveAttribute('data-contrast');
    expect(
      await page.evaluate((key: string): string | null => localStorage.getItem(key), STORAGE_KEY),
    ).toBeNull();
  });

  test('open from the menu of a phone, and give the focus back to its button', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/fr/');
    const menu: Locator = page.getByRole('banner').getByRole('button', { name: /menu/i });
    await menu.click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Réglages d’accessibilité' })
      .click();
    const panel: Locator = page.getByRole('dialog', { name: 'Réglages d’accessibilité' });
    await expect(panel).toBeVisible();
    await panel.getByRole('button', { name: 'Fermer' }).last().click();
    await expect(panel).toHaveCount(0);
    await expect(menu).toBeFocused();
  });

  test('send the focus to the content when the button of the menu is gone', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    // A very large text folds the header of a wide window.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/fr/');
    let panel: Locator = await openPanel(page);
    await panel.getByRole('radio', { name: 'Très grande' }).click();
    await panel.getByRole('button', { name: 'Fermer' }).last().click();
    const menu: Locator = page.getByRole('banner').getByRole('button', { name: /menu/i });
    await menu.click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Réglages d’accessibilité' })
      .click();
    panel = page.getByRole('dialog', { name: 'Réglages d’accessibilité' });
    await panel.getByRole('radio', { name: 'Normale' }).click();
    await expect(page.locator('html')).not.toHaveAttribute('data-text');
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(menu).toBeHidden();
    await expect(page.getByRole('main')).toBeFocused();
  });

  test.describe('before the choice of the cookies', (): void => {
    test.use({ storageState: { cookies: [], origins: [] } });

    for (const [width, height] of [
      [1440, 900],
      [390, 844],
      [320, 568],
    ] as const) {
      test(`keep the answers of the banner in sight at ${width} px, in the room that the page leaves it`, async ({
        page,
      }: {
        page: Page;
      }): Promise<void> => {
        await page.setViewportSize({ width, height });
        await save(page, ALL);
        await page.goto('/fr/');
        const banner: Locator = page.getByRole('region', { name: 'Cookies' });
        for (const name of ['Personnaliser', 'Tout refuser', 'Tout accepter'])
          await expect(banner.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
        const room: number = await page
          .locator('body')
          .evaluate((body: HTMLElement): number =>
            parseFloat(getComputedStyle(body).paddingBottom),
          );
        expect((await banner.boundingBox())?.height).toBeLessThan(room);
        await banner.getByRole('button', { name: 'Tout refuser' }).click();
        await expect(banner).toHaveCount(0);
      });
    }
  });

  test('leave the reader at the same place of the page', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/fr/');
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    const title: Locator = page.locator('#journey').getByRole('heading', { level: 2 }).first();
    // Right under the header, which is 64 px high.
    const top = (): Promise<number> =>
      title.evaluate((element: HTMLElement): number => element.getBoundingClientRect().top);
    await title.evaluate((element: HTMLElement): void =>
      window.scrollBy({ top: element.getBoundingClientRect().top - 90, behavior: 'instant' }),
    );
    await page.getByRole('banner').getByRole('button', { name: /menu/i }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Réglages d’accessibilité' })
      .click();
    const panel: Locator = page.getByRole('dialog', { name: 'Réglages d’accessibilité' });
    await panel.getByRole('radio', { name: 'Très grande' }).click();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect.poll(top).toBeCloseTo(90, -2);
  });

  for (const width of [1440, 390, 320]) {
    test(`keep every page in the window at ${width} px, all of them on`, async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      await page.setViewportSize({ width, height: 844 });
      await save(page, ALL);
      for (const path of ['/fr/', '/fr/articles', '/fr/faq', '/en/privacy']) {
        await page.goto(path);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        // Safari answers its container queries one frame after the first layout.
        await expect
          .poll(
            (): Promise<number> =>
              page.evaluate(
                (): number =>
                  document.documentElement.scrollWidth - document.documentElement.clientWidth,
              ),
            { message: path },
          )
          .toBeLessThanOrEqual(0);
      }
      await page.getByRole('banner').getByRole('button', { name: /menu/i }).click();
      expect(
        await page
          .locator('#site-menu')
          .evaluate((menu: HTMLElement): number => menu.scrollWidth - menu.clientWidth),
      ).toBeLessThanOrEqual(0);
    });
  }

  for (const theme of ['dark', 'light']) {
    test(`pass axe in the ${theme} theme, all of them on`, async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      await page.addInitScript(
        (value: string): void => localStorage.setItem('theme', value),
        theme,
      );
      await save(page, ALL);
      await page.goto('/fr/');
      await openPanel(page);
      const results: Awaited<ReturnType<AxeBuilder['analyze']>> = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations.map(({ id }: { readonly id: string }): string => id)).toEqual([]);
    });
  }
});

test.describe('arrivals', (): void => {
  test('show each section once it comes in, and leave its text untouched', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/');
    const title: Locator = page
      .locator('#skills')
      .getByRole('heading', { name: 'Ce que je fais', exact: true });
    await expect(title).toHaveAttribute('data-waiting', '');
    const tile: Locator = page.locator('#skills').getByRole('listitem').first();
    await expect(tile).toHaveAttribute('data-waiting', '');
    await title.scrollIntoViewIfNeeded();
    await expect(title).not.toHaveAttribute('data-waiting');
    await expect(title).not.toHaveAttribute('data-rising');
    await expect(title).toHaveText('Ce que je fais');
    await tile.scrollIntoViewIfNeeded();
    await expect(tile).toHaveAttribute('data-in', '');
    await expect(tile).toHaveCSS('opacity', '1');
    // Once: the way back hides nothing.
    await page.evaluate((): void => scrollTo({ top: 0, behavior: 'instant' }));
    await expect(title).not.toHaveAttribute('data-waiting');
  });

  test('leave a shared link on its section once the application has started', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto('/fr/#contact');
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    await expect(
      page.locator('#contact').getByRole('heading', { level: 2 }).first(),
    ).toBeInViewport();
  });

  test.describe('without scripts', (): void => {
    // Firefox cannot fill the storage of a context without scripts.
    test.use({ javaScriptEnabled: false, storageState: { cookies: [], origins: [] } });

    test('hide nothing', async ({ page }: { page: Page }): Promise<void> => {
      await page.goto('/fr/');
      await expect(page.locator('[data-waiting]')).toHaveCount(0);
      for (const id of ['skills', 'contact']) {
        await expect(page.locator(`#${id}`).getByRole('heading').first()).toHaveCSS('opacity', '1');
      }
    });
  });
});
