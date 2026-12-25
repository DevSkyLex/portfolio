import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

/** Article of the preview that closes on a video of twelve seconds with a sound track. */
const ARTICLE: string = '/fr/articles/neighborhood-atlas';

/** Opens the article on its video, at rest. */
async function openVideo(page: Page): Promise<Locator> {
  await page.goto(ARTICLE);
  const player: Locator = page.getByRole('group', { name: 'Lecteur vidéo' });
  await player.scrollIntoViewIfNeeded();
  return player;
}

/** Time shown, in seconds. */
function time(player: Locator): Promise<number> {
  return player
    .getByRole('slider', { name: 'Position dans la vidéo' })
    .evaluate((line: HTMLInputElement): number => line.valueAsNumber);
}

test.describe('the video of an article', (): void => {
  test('straightens as the reader scrolls to it, once', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto(ARTICLE);
    const player: Locator = page.getByRole('group', { name: 'Lecteur vidéo' });
    /** Puts the top of the video at a part of the height of the window. */
    const place = (part: number): Promise<void> =>
      player.evaluate((host: HTMLElement, at: number): void => {
        const top: number = host.parentElement?.getBoundingClientRect().top ?? 0;
        window.scrollBy({ top: top - at * window.innerHeight, behavior: 'instant' });
      }, part);
    await expect(player).toHaveCSS('transform', /^matrix3d/);
    // The page may still grow above it.
    await expect(async (): Promise<void> => {
      await place(0.6);
      await expect(player).toHaveCSS('transform', /^matrix3d/, { timeout: 500 });
      await place(0.1);
      await expect(player).toHaveCSS('transform', 'none', { timeout: 500 });
    }).toPass();
    await place(0.8);
    await expect(player).toHaveCSS('transform', 'none');
    await place(1.5);
    await place(0.8);
    await expect(player).toHaveCSS('transform', 'none');
    await expect(player).toHaveCSS('clip-path', 'none');
  });

  test('plays on demand, and moves, speaks and stops with its keys', async ({
    page,
    browserName,
  }: {
    page: Page;
    browserName: string;
  }): Promise<void> => {
    test.skip(
      browserName === 'webkit',
      'The WebKit of Playwright does not read it on every system.',
    );
    const player: Locator = await openVideo(page);
    const video: Locator = player.locator('video');
    await expect(video).toHaveJSProperty('paused', true);
    await expect(video).toHaveJSProperty('controls', false);
    await player.getByRole('button', { name: 'Lire la vidéo' }).press('Enter');
    // The button goes away: its focus goes to the button that takes its place.
    const pause: Locator = player.getByRole('button', { name: 'Pause' });
    await expect(pause).toBeFocused();
    await expect(video).toHaveJSProperty('muted', true);
    // From the beginning, not from the frame at rest.
    expect(await time(player)).toBeLessThan(3);
    await page.keyboard.press('k');
    await expect(player.getByRole('button', { name: 'Lecture' })).toBeFocused();
    await expect(video).toHaveJSProperty('paused', true);
    const before: number = await time(player);
    await page.keyboard.press('ArrowRight');
    await expect.poll((): Promise<number> => time(player)).toBeCloseTo(before + 5, 0);
    await page.keyboard.press('ArrowLeft');
    await expect.poll((): Promise<number> => time(player)).toBeCloseTo(before, 0);
    await page.keyboard.press('m');
    await expect(player.getByRole('button', { name: 'Couper le son' })).toBeVisible();
    await expect(video).toHaveJSProperty('muted', false);
  });

  test('changes the volume with the keys and the pointer', async ({
    page,
    browserName,
  }: {
    page: Page;
    browserName: string;
  }): Promise<void> => {
    test.skip(
      browserName === 'webkit',
      'The WebKit of Playwright does not read it on every system.',
    );
    const player: Locator = await openVideo(page);
    const video: Locator = player.locator('video');
    await player.getByRole('button', { name: 'Lire la vidéo' }).click();
    const volume: Locator = player.getByRole('slider', { name: 'Volume' });
    await expect(volume).toHaveValue('0');
    const before: number = await time(player);
    await volume.focus();
    await page.keyboard.press('End');
    await expect(video).toHaveJSProperty('muted', false);
    await page.keyboard.press('ArrowLeft');
    await expect(video).toHaveJSProperty('volume', 0.95);
    // The arrows did not move the video.
    expect(await time(player)).toBeLessThan(before + 4);
    // The controls leave a video that plays without a pointer over it, and the page may still glide to it.
    await player.hover();
    await expect(player.getByTestId('video-controls')).toHaveCSS('pointer-events', 'auto');
    const box: { x: number; y: number; width: number; height: number } | null =
      await volume.boundingBox();
    if (!box) throw new Error('No slider');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(volume).toHaveValue('50');
    await player.getByRole('button', { name: 'Couper le son' }).click();
    await expect(volume).toHaveValue('0');
    await player.getByRole('button', { name: 'Activer le son' }).click();
    await expect(volume).toHaveValue('50');
    await expect(video).toHaveJSProperty('volume', 0.5);
  });

  test('leaves the picture alone while it plays, and comes back under the pointer', async ({
    page,
    browserName,
    isMobile,
  }: {
    page: Page;
    browserName: string;
    isMobile: boolean;
  }): Promise<void> => {
    test.skip(
      browserName === 'webkit',
      'The WebKit of Playwright does not read it on every system.',
    );
    test.skip(isMobile, 'A finger does not hover.');
    const player: Locator = await openVideo(page);
    await player.getByRole('button', { name: 'Lire la vidéo' }).click();
    const controls: Locator = player.getByTestId('video-controls');
    await player.hover({ position: { x: 40, y: 40 } });
    await expect(controls).toHaveCSS('opacity', '1');
    await expect(controls).toHaveCSS('opacity', '0', { timeout: 8000 });
    await player.hover({ position: { x: 60, y: 50 } });
    await expect(controls).toHaveCSS('opacity', '1');
    // A press on the picture stops it, and the controls stay.
    await player.click({ position: { x: 60, y: 50 } });
    await expect(player.locator('video')).toHaveJSProperty('paused', true);
    await expect(player.getByRole('button', { name: 'Lecture' })).toBeVisible();
  });

  test('brings its controls back at the first tap of a finger, and stops at the second', async ({
    page,
    isMobile,
    browserName,
  }: {
    page: Page;
    isMobile: boolean;
    browserName: string;
  }): Promise<void> => {
    test.skip(!isMobile || browserName === 'webkit', 'A mouse shows them with a move.');
    const player: Locator = await openVideo(page);
    const video: Locator = player.locator('video');
    const controls: Locator = player.getByTestId('video-controls');
    await player.getByRole('button', { name: 'Lire la vidéo' }).tap();
    await expect(controls).toHaveCSS('opacity', '0', { timeout: 8000 });
    await player.tap({ position: { x: 60, y: 50 } });
    await expect(controls).toHaveCSS('opacity', '1');
    await expect(video).toHaveJSProperty('paused', false);
    await player.tap({ position: { x: 60, y: 50 } });
    await expect(video).toHaveJSProperty('paused', true);
  });

  test('goes on with its sound when the scripts come after the reader', async ({
    page,
    browserName,
  }: {
    page: Page;
    browserName: string;
  }): Promise<void> => {
    test.skip(
      browserName === 'webkit',
      'The WebKit of Playwright does not read it on every system.',
    );
    let start: () => void = (): void => undefined;
    const started: Promise<void> = new Promise<void>((resolve: () => void): void => {
      start = resolve;
    });
    await page.route(/\/main-[^/]+\.js$/, async (route): Promise<void> => {
      await started;
      await route.continue();
    });
    await page.goto(ARTICLE, { waitUntil: 'commit' });
    const player: Locator = page.getByRole('group', { name: 'Lecteur vidéo' });
    const video: Locator = player.locator('video');
    await expect(video).toHaveAttribute('controls', '');
    await video.evaluate(async (media: HTMLVideoElement): Promise<void> => {
      await media.play();
      media.muted = false;
    });
    start();
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    await expect(player.getByRole('button', { name: 'Pause' })).toBeAttached();
    await expect(video).toHaveJSProperty('paused', false);
    await expect(video).toHaveJSProperty('muted', false);
  });

  test('fits the page and passes axe in both themes', async ({
    page,
    browserName,
  }: {
    page: Page;
    browserName: string;
  }): Promise<void> => {
    test.skip(
      browserName === 'webkit',
      'The WebKit of Playwright does not read it on every system.',
    );
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      const player: Locator = await openVideo(page);
      await player.getByRole('button', { name: 'Lire la vidéo' }).click();
      await player.getByRole('button', { name: 'Pause' }).click();
      const { violations } = await new AxeBuilder({ page })
        .include('content-article-video')
        .analyze();
      expect(violations).toEqual([]);
      expect(
        await player.evaluate((host: HTMLElement): boolean => host.scrollWidth <= host.clientWidth),
      ).toBe(true);
    }
  });

  test('gives the file when it does not load', async ({ page }: { page: Page }): Promise<void> => {
    await page.route('**/media/*.mp4', (route): Promise<void> => route.abort());
    const player: Locator = await openVideo(page);
    await expect(player.getByText('La vidéo ne se charge pas.')).toBeVisible();
    await expect(player.getByRole('link', { name: 'Ouvrir le fichier' })).toHaveAttribute(
      'href',
      /^\/media\/.+\.mp4$/,
    );
  });

  test.describe('without scripts', (): void => {
    // Firefox cannot fill the storage of a context without scripts.
    test.use({ javaScriptEnabled: false, storageState: { cookies: [], origins: [] } });

    test('keeps the controls of the browser', async ({ page }: { page: Page }): Promise<void> => {
      await page.goto(ARTICLE);
      const player: Locator = page.getByRole('group', { name: 'Lecteur vidéo' });
      await expect(player.locator('video')).toHaveAttribute('controls', '');
      await expect(player.getByRole('button', { name: 'Lire la vidéo' })).toHaveCount(0);
    });
  });
});
