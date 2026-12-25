import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';
import { CUSTOMISED_URL, chooseFooterOption } from '@internal/web-e2e/support/site';

/**
 * Interface OwnerPage
 * @interface OwnerPage
 *
 * @description
 * Texts that the owner wrote for a fixed page in `owner-settings.mjs`, beside the heading that the page then shows.
 */
interface OwnerPage {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly heading: string;
}

/**
 * Constant ORIGIN
 *
 * @description
 * Public origin written in absolute addresses, whatever host serves the build.
 */
const ORIGIN: string = 'https://valentin-fortin.pro';

/**
 * Constant SOCIAL_IMAGE
 *
 * @description
 * Social image of the settings: the stored cover of `workshop-calendar`.
 */
const SOCIAL_IMAGE: string = `${ORIGIN}/media/0b5c3f9e-1a2b-4c3d-8e9f-000000000001.webp`;

/** One of the widest words that a title is likely to hold: nine times the size of its letters. */
const LONG_WORD: string = 'professionnellement';

/** Pages in French; the titles written in the legal documents stay as they are. */
const ARTICLES: OwnerPage = {
  path: '/fr/articles',
  title: 'Articles choisis par l’administration',
  description: 'Description choisie des articles.',
  heading: 'Tout ce que j’ai écrit',
};
const FAQ: OwnerPage = {
  path: '/fr/faq',
  title: 'Questions choisies par l’administration',
  description: 'Description choisie des questions.',
  heading: 'Vos questions',
};
const NOTICE: OwnerPage = {
  path: '/fr/legal-notice',
  title: 'Mentions choisies par l’administration',
  description: 'Description choisie des mentions.',
  heading: 'Mentions légales',
};
const PRIVACY: OwnerPage = {
  path: '/fr/privacy',
  title: 'Vie privée choisie par l’administration',
  description: 'Description choisie de la vie privée.',
  heading: 'Politique de confidentialité',
};

/** The same pages in English. */
const ENGLISH_PRIVACY: OwnerPage = {
  path: '/en/privacy',
  title: 'Privacy chosen by the administration',
  description: 'Chosen description of the privacy policy.',
  heading: 'Privacy policy',
};
const ENGLISH: readonly OwnerPage[] = [
  {
    path: '/en/articles',
    title: 'Articles chosen by the administration',
    description: 'Chosen description of the articles.',
    heading: 'Everything I wrote',
  },
  {
    path: '/en/faq',
    title: 'Questions chosen by the administration',
    description: 'Chosen description of the questions.',
    heading: 'Your questions',
  },
  {
    path: '/en/legal-notice',
    title: 'Notice chosen by the administration',
    description: 'Chosen description of the notice.',
    heading: 'Legal notice',
  },
  ENGLISH_PRIVACY,
];

/**
 * Function expectContents
 *
 * @description
 * Expects one meta tag, and only one, for each selector.
 *
 * @param {Page} page - Page to read.
 * @param {Readonly<Record<string, string>>} contents - Expected `content` by selector.
 */
async function expectContents(
  page: Page,
  contents: Readonly<Record<string, string>>,
): Promise<void> {
  for (const [selector, content] of Object.entries(contents))
    await expect(page.locator(`meta[${selector}]`)).toHaveAttribute('content', content);
}

/**
 * Function expectOwnerPage
 *
 * @description
 * Expects the heading, the title, the description and the social card that the owner chose for a fixed page.
 *
 * @param {Page} page - Page to read.
 * @param {OwnerPage} owner - Expected texts.
 */
async function expectOwnerPage(page: Page, owner: OwnerPage): Promise<void> {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(owner.heading);
  await expect(page).toHaveTitle(owner.title);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `${ORIGIN}${owner.path}`,
  );
  await expectContents(page, {
    'name="description"': owner.description,
    'property="og:title"': owner.title,
    'property="og:description"': owner.description,
    'property="og:url"': `${ORIGIN}${owner.path}`,
    'property="og:image"': SOCIAL_IMAGE,
    'property="og:image:width"': '1759',
    'property="og:image:height"': '914',
    'property="og:image:alt"': owner.title,
    'name="twitter:card"': 'summary_large_image',
  });
}

/**
 * Function linesOfWord
 *
 * @description
 * Writes one word in place of the text of a title, and counts the lines that it takes.
 *
 * @param {Locator} title - Heading, whose text is its last node.
 * @param {string} word - Word to write.
 *
 * @returns {Promise<number>} One line when the word is whole.
 */
function linesOfWord(title: Locator, word: string): Promise<number> {
  return title.evaluate((heading: HTMLElement, text: string): number => {
    const range: Range = document.createRange();
    const node: ChildNode | null = heading.lastChild;
    if (node === null) return 0;
    node.textContent = text;
    range.selectNodeContents(node);
    return new Set([...range.getClientRects()].map((line: DOMRect): number => line.top)).size;
  }, word);
}

test.describe('pages of a site whose owner wrote their texts', (): void => {
  test.skip(CUSTOMISED_URL === null, 'A deployed preview has settings of its own.');
  test.use({ baseURL: CUSTOMISED_URL ?? undefined });

  test.describe('as the server sends them', (): void => {
    // Firefox cannot fill the storage of a context without scripts.
    test.use({ javaScriptEnabled: false, storageState: { cookies: [], origins: [] } });

    for (const owner of [ARTICLES, FAQ, NOTICE, PRIVACY, ...ENGLISH]) {
      test(`describes ${owner.path} with them`, async ({ page }: { page: Page }): Promise<void> => {
        const reply: Response | null = await page.goto(owner.path);
        expect(reply?.status()).toBe(200);
        await expectOwnerPage(page, owner);
      });
    }

    test('gives the social image to an article without a cover, and leaves the others theirs', async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      await page.goto('/fr/articles/library-trails');
      await expectContents(page, {
        'property="og:type"': 'article',
        'property="og:image"': SOCIAL_IMAGE,
        'property="og:image:alt"': await page.title(),
        'name="twitter:card"': 'summary_large_image',
      });
      await page.goto('/fr/articles/neighborhood-atlas');
      await expectContents(page, {
        'property="og:image"': `${ORIGIN}/media/0b5c3f9e-1a2b-4c3d-8e9f-000000000002.webp`,
        'property="og:image:alt"': 'Capture d’exemple au format portrait.',
      });
    });

    test('answers 404 with the words of the owner, and the other errors with those of the site', async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      const reply: Response | null = await page.goto('/fr/nothing-here');
      expect(reply?.status()).toBe(404);
      const heading: Locator = page.getByRole('heading', { level: 1 });
      await expect(heading).toHaveText('Erreur 404 : Cette page n’existe plus');
      await expect(page.getByText('L’adresse a changé ou la page a été retirée.')).toBeVisible();
      await expect(page).toHaveTitle('Cette page n’existe plus — Valentin Fortin');
      await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);

      expect((await page.goto('/fr/error/500'))?.status()).toBe(500);
      await expect(heading).toHaveText('Erreur 500 : Erreur du serveur');
    });
  });

  test('keeps them when the site opens the page, after a reload and in the other language', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto(`${ARTICLES.path}?q=angular`);
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    await expectOwnerPage(page, ARTICLES);

    const documents: string[] = [];
    page.on('request', (request: Request): void => {
      if (request.isNavigationRequest()) documents.push(request.url());
    });
    const footer: Locator = page.getByRole('contentinfo');
    for (const [name, owner] of [
      ['Mentions légales', NOTICE],
      // The owner may have renamed the link too.
      [/^(FAQ|Questions)$/, FAQ],
      ['Articles', ARTICLES],
      ['Politique de confidentialité', PRIVACY],
    ] as const) {
      await footer.getByRole('link', { name }).click();
      await expect(page).toHaveURL(owner.path);
      await expectOwnerPage(page, owner);
    }
    // The router opened them all: no document was asked for.
    expect(documents).toEqual([]);

    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    await expectOwnerPage(page, PRIVACY);

    await chooseFooterOption(page, 'Langue', 'English');
    await expect(page).toHaveURL(ENGLISH_PRIVACY.path);
    await expectOwnerPage(page, ENGLISH_PRIVACY);
  });

  for (const path of [ARTICLES.path, FAQ.path, '/fr/nothing-here']) {
    test(`keeps a long word whole in the title of ${path}, on a phone as on a desktop`, async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-app', '');
      const title: Locator = page.getByRole('heading', { level: 1 });
      for (const width of [320, 390, 1024, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await expect
          .poll((): Promise<number> => linesOfWord(title, LONG_WORD), {
            message: `${width} px wide`,
          })
          .toBe(1);
      }
    });
  }
});

test('writes the title of each page of the site left as it is when the router opens it', async ({
  page,
}: {
  page: Page;
}): Promise<void> => {
  await page.goto('/fr/articles/neighborhood-atlas');
  await expect(page.locator('html')).toHaveAttribute('data-app', '');
  await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);

  const footer: Locator = page.getByRole('contentinfo');
  for (const [link, title] of [
    ['Articles', 'Articles — Valentin Fortin'],
    ['Mentions légales', 'Mentions légales — Valentin Fortin'],
    ['Politique de confidentialité', 'Politique de confidentialité — Valentin Fortin'],
    ['FAQ', 'Questions fréquentes — Valentin Fortin'],
  ] as const) {
    await footer.getByRole('link', { name: link, exact: true }).click();
    await expect(page).toHaveTitle(title);
    // The cover of the article went with it, and no other picture took its place.
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(0);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary');
  }
  await page.getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page).toHaveTitle('Valentin Fortin — Développeur web fullstack');
});
