import AxeBuilder from '@axe-core/playwright';
import {
  expect,
  test,
  type APIResponse,
  type Locator,
  type Page,
  type Route,
} from '@playwright/test';
import { CUSTOMISED_URL } from '@internal/web-e2e/support/site';

/**
 * Interface OwnerSection
 * @interface OwnerSection
 *
 * @description
 * Section of the home page under the texts of its owner, with the other texts that it must show.
 */
interface OwnerSection {
  readonly id: string;
  readonly title: string;
  readonly texts: readonly string[];
}

/**
 * Interface OwnerHome
 * @interface OwnerHome
 *
 * @description
 * Home page of `owner-settings.mjs` in one language, its sections in the order that the owner gave them.
 */
interface OwnerHome {
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly heading: string;
  readonly hero: readonly string[];
  readonly projects: string;
  readonly contact: string;
  readonly cv: RegExp;
  readonly sections: readonly OwnerSection[];
}

const FRENCH: OwnerHome = {
  path: '/fr/',
  title: 'Accueil choisi par l’administration',
  description: 'Description choisie de l’accueil.',
  heading: 'Conception d’interfaces, du papier à l’écran.',
  hero: [
    'Bonjour, voici un profil d’exemple.',
    'Un texte d’accueil choisi dans l’administration.',
    'Disponible dès maintenant',
  ],
  projects: 'Parcourir les projets',
  contact: 'Prendre contact',
  cv: /^Voir mon CV \(PDF, 1\sko\)$/,
  sections: [
    {
      id: 'journey',
      title: 'Parcours et formations',
      texts: ['Des ateliers, puis des projets.', 'En ce moment'],
    },
    {
      id: 'projects',
      title: 'Réalisations',
      texts: ['Chaque projet se lit avec son contexte, ses choix et ses limites.'],
    },
    { id: 'faq', title: 'Vos questions', texts: ['Lire toutes les réponses'] },
    { id: 'about', title: 'Qui je suis', texts: [] },
    {
      id: 'contact',
      title: 'Écrivez-moi',
      texts: ['Réponse sous deux jours.', 'Disponible dès maintenant'],
    },
  ],
};

/** The snapshot in English has no fact, therefore no section about the owner. */
const ENGLISH: OwnerHome = {
  path: '/en/',
  title: 'Home chosen by the administration',
  description: 'Chosen description of the home page.',
  heading: 'Interface design, from paper to screen.',
  hero: [
    'Hello, this is a sample profile.',
    'A welcome text chosen in the administration.',
    'Available right now',
  ],
  projects: 'Browse the projects',
  contact: 'Get in touch',
  cv: /^View my CV \(PDF, 1\skB\)$/,
  sections: [
    {
      id: 'journey',
      title: 'Path and training',
      texts: ['Workshops, then projects.', 'Right now'],
    },
    {
      id: 'projects',
      title: 'Work',
      texts: ['Each project comes with its context, its choices and its limits.'],
    },
    { id: 'faq', title: 'Your questions', texts: ['Read every answer'] },
    {
      id: 'contact',
      title: 'Write to me',
      texts: ['An answer within two days.', 'Available right now'],
    },
  ],
};

/** Title of the message once sent, as long as the administration allows. */
const SENT_TITLE: string = 'C’est parti, votre message arrive dans ma boîte de réception';

/** First six technologies of the settings: the words name them, and each has a key and a hue. */
const TECHNOLOGIES: readonly string[] = [
  'Figma',
  'Svelte',
  'TypeScript',
  'PostgreSQL',
  'Docker',
  'Git',
];

/**
 * Function expectOwnerHome
 *
 * @description
 * Expects every text of the owner in its place, and the sections in their order.
 *
 * @param {Page} page - Page that shows the home page.
 * @param {OwnerHome} home - Expected texts.
 */
async function expectOwnerHome(page: Page, home: OwnerHome): Promise<void> {
  await expect(page).toHaveTitle(home.title);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    home.description,
  );
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(home.heading);
  const main: Locator = page.getByRole('main');
  for (const text of home.hero)
    await expect(main.getByText(text, { exact: true }).first()).toBeVisible();
  await expect(main.getByRole('link', { name: home.projects, exact: true })).toHaveAttribute(
    'href',
    `${home.path}#projects`,
  );
  // After a navigation the contact comes with its own code.
  await expect
    .poll((): Promise<string[]> =>
      main
        .locator('section[id]')
        .evaluateAll((sections: Element[]): string[] =>
          sections.map((section: Element): string => section.id),
        ),
    )
    .toEqual(home.sections.map(({ id }: OwnerSection): string => id));
  for (const { id, title, texts } of home.sections) {
    const section: Locator = main.getByRole('region', { name: title, exact: true });
    await expect(section).toHaveAttribute('id', id);
    for (const text of texts) await expect(section.getByText(text, { exact: true })).toBeVisible();
  }
}

/**
 * Function linesOfTitle
 *
 * @description
 * Measures the two lines of the title of the first screen.
 *
 * @param {Page} page - Page that shows the home page.
 *
 * @returns {Promise<{ readonly rows: number; readonly out: boolean }[]>} For each, the rows that its words take and
 *   whether one leaves the window.
 */
function linesOfTitle(page: Page): Promise<{ readonly rows: number; readonly out: boolean }[]> {
  return page
    .getByRole('heading', { level: 1 })
    .evaluate((title: Element): { readonly rows: number; readonly out: boolean }[] =>
      [...title.children].map((line: Element): { readonly rows: number; readonly out: boolean } => {
        const words: DOMRect[] = [...line.children].map((word: Element): DOMRect =>
          word.getBoundingClientRect(),
        );
        return {
          rows: new Set(words.map(({ top }: DOMRect): number => Math.round(top))).size,
          out: words.some(
            ({ right }: DOMRect): boolean => right > document.documentElement.clientWidth,
          ),
        };
      }),
    );
}

/**
 * Function outOfWindow
 *
 * @description
 * Lists what runs past the right edge, alone or as the text of a block that stays inside. The page cuts it there, so
 * that its own width does not tell.
 *
 * @param {Page} page - Page that shows the home page.
 *
 * @returns {Promise<string[]>} Texts of these titles, paragraphs and controls.
 */
function outOfWindow(page: Page): Promise<string[]> {
  return page
    .getByRole('main')
    .or(page.getByRole('contentinfo'))
    .locator('h1, h2, h3, p, a, button, input, textarea')
    .evaluateAll((elements: Element[]): string[] =>
      elements
        .filter((element: Element): boolean => {
          const { left, width }: DOMRect = element.getBoundingClientRect();
          // A field scrolls its own text.
          const text: number = element.matches('input, textarea') ? 0 : element.scrollWidth;
          return (
            element.checkVisibility() &&
            left + Math.max(width, text) > document.documentElement.clientWidth + 1
          );
        })
        .map((element: Element): string => element.textContent.trim() || element.id),
    );
}

/**
 * Function enlargeLetters
 *
 * @description
 * Opens the next pages for a reader who chose the largest letters of the site, wider and legible (D60).
 *
 * @param {Page} page - Page to prepare.
 */
function enlargeLetters(page: Page): Promise<unknown> {
  return page.addInitScript((): void =>
    localStorage.setItem(
      'display',
      JSON.stringify({ text: '150', spacing: 'wide', font: 'legible' }),
    ),
  );
}

/**
 * Function startedForm
 *
 * @description
 * Opens the contact and writes a message. The section starts on approach: the counter of the letters answers from then on.
 *
 * @param {Page} page - Page of the site.
 *
 * @returns {Promise<Locator>} Form that answers the visitor.
 */
async function startedForm(page: Page): Promise<Locator> {
  await page.goto('/fr/#contact');
  const form: Locator = page.getByRole('form', { name: 'Formulaire de contact' });
  await expect(async (): Promise<void> => {
    await form.scrollIntoViewIfNeeded();
    await form.getByLabel('Message').fill('Un message d’essai, assez long pour partir.');
    await expect(form.getByText('43 / 2000')).toBeVisible({ timeout: 500 });
  }).toPass();
  return form;
}

test.describe('home page of a site whose owner wrote its texts and ordered its sections', (): void => {
  test.skip(CUSTOMISED_URL === null, 'A deployed preview has settings of its own.');
  test.use({ baseURL: CUSTOMISED_URL ?? undefined });

  test.describe('as the server sends it', (): void => {
    // Firefox cannot fill the storage of a context without scripts.
    test.use({ javaScriptEnabled: false, storageState: { cookies: [], origins: [] } });

    for (const home of [FRENCH, ENGLISH]) {
      test(`shows them on ${home.path}`, async ({ page }: { page: Page }): Promise<void> => {
        await page.goto(home.path);
        await expectOwnerHome(page, home);
      });
    }

    test('keeps a long word of a title whole, on a phone as in two columns', async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      await page.goto(FRENCH.path);
      const titles: Locator = page.getByRole('main').getByRole('heading', { level: 2 });
      // The settings have no such word: it takes the place of the titles that they show.
      await titles.evaluateAll((list: Element[]): void =>
        list.forEach((title: Element): void => {
          title.textContent = 'Questions/réponses';
        }),
      );
      for (const width of [1024, 360, 320]) {
        await page.setViewportSize({ width, height: 844 });
        await expect
          .poll(
            (): Promise<number[]> =>
              titles.evaluateAll((list: Element[]): number[] =>
                list.map((title: Element): number => {
                  const text: Range = document.createRange();
                  text.selectNodeContents(title);
                  return text.getClientRects().length;
                }),
              ),
            { message: `lines at ${width} px` },
          )
          .toEqual(FRENCH.sections.map((): number => 1));
      }
    });

    test('cuts the endless words of the owner on a small phone, under larger, wider and legible letters', async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      await page.setViewportSize({ width: 320, height: 844 });
      await page.goto(FRENCH.path);
      await page.locator('html').evaluate((root: HTMLElement): void => {
        Object.assign(root.dataset, { text: '150', spacing: 'wide', font: 'legible' });
      });
      // The settings have no such word either: it takes the place of each text that they hold.
      for (const text of new Set<string>([
        'Conception',
        ...FRENCH.hero,
        FRENCH.projects,
        FRENCH.contact,
        ...FRENCH.sections.flatMap(({ title, texts }: OwnerSection): string[] => [title, ...texts]),
        'Questions',
      ])) {
        const places: Locator = page.getByText(text, { exact: true });
        await expect(places).not.toHaveCount(0);
        await places.evaluateAll((elements: Element[]): void =>
          elements.forEach((element: Element): void => {
            element.textContent = 'MWMWMWMWMWMWMWMWMWMWMWMW';
          }),
        );
      }
      await expect.poll((): Promise<string[]> => outOfWindow(page)).toEqual([]);
    });
  });

  test('keeps them once the application has started', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    const errors: string[] = [];
    page.on('console', (message): void => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(FRENCH.path);
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    await expectOwnerHome(page, FRENCH);
    // Each page writes its own title: the one of the home page comes back with it.
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Articles', exact: true })
      .click();
    await expect(page).toHaveURL('/fr/articles');
    await expect(page).not.toHaveTitle(FRENCH.title);
    await page.goBack();
    await expect(page).toHaveURL('/fr/');
    await expectOwnerHome(page, FRENCH);
    expect(errors).toEqual([]);
  });

  test('names the technologies that the owner chose, one of which gives the site its colour', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto(FRENCH.path);
    const names: Locator = page.getByRole('group', {
      name: 'Donner au site la couleur d’une technologie',
    });
    await expect(names.getByRole('button')).toHaveText([...TECHNOLOGIES]);
    const tint: string | null = await page.locator('html').getAttribute('data-tint');
    expect(TECHNOLOGIES.map((name: string): string => name.toLowerCase())).toContain(tint);
  });

  for (const home of [FRENCH, ENGLISH]) {
    test(`offers the CV beside the journey and the contact of ${home.path}`, async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      await page.goto(home.path);
      for (const id of ['journey', 'contact']) {
        const link: Locator = page.locator(`#${id}`).getByRole('link', { name: home.cv });
        await expect(link).toBeVisible();
        // In the same tab, by the reader of the browser.
        expect(
          await link.evaluate((anchor: HTMLAnchorElement): string[] => [
            anchor.target,
            anchor.download,
          ]),
        ).toEqual(['', '']);
        const file: APIResponse = await page.request.get((await link.getAttribute('href')) ?? '');
        expect([file.status(), file.headers()['content-type']]).toEqual([200, 'application/pdf']);
      }
    });
  }

  test('orders and names the header, the scroll cue and the footer after the sections', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(FRENCH.path);
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    await expect(page.getByRole('link', { name: 'Voir la suite de la page' })).toHaveAttribute(
      'href',
      '/fr/#journey',
    );
    const banner: Locator = page.getByRole('banner');
    const entries: Locator = banner
      .getByRole('navigation', { name: 'Navigation principale' })
      .getByRole('link');
    await expect(entries).toHaveText(['Expérience', 'Réalisations', 'Profil', 'Articles']);
    for (const [entry, id] of [
      [entries.nth(0), 'journey'],
      [entries.nth(1), 'projects'],
      [entries.nth(2), 'about'],
      [banner.getByRole('link', { name: FRENCH.contact, exact: true }), 'contact'],
    ] as const) {
      await entry.click();
      await expect(page).toHaveURL(`/fr/#${id}`);
      await expect(page.locator(`#${id}`).getByRole('heading').first()).toBeInViewport();
      await expect(entry).toHaveAttribute('aria-current', 'true');
    }
    await page
      .getByRole('contentinfo')
      .getByRole('link', { name: 'Questions', exact: true })
      .click();
    await expect(page).toHaveURL('/fr/faq');
  });

  test('gives the menu of a phone the same order, the contact last', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(FRENCH.path);
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    await page.getByRole('banner').getByRole('button', { name: 'Menu' }).click();
    const entries: Locator = page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('navigation', { name: 'Navigation principale' })
      .getByRole('link');
    await expect(entries).toHaveText([
      'Expérience',
      'Réalisations',
      'Profil',
      'Articles',
      'Écrire',
    ]);
    await entries.last().click();
    await expect(page).toHaveURL('/fr/#contact');
    await expect(page.getByRole('heading', { name: 'Écrivez-moi' })).toBeInViewport();
  });

  test('keeps each line of a longer title whole, from a phone to a wide window', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.goto(FRENCH.path);
    await expect(page.locator('html')).toHaveAttribute('data-app', '');
    for (const width of [1920, 1440, 1280, 1024, 820, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      // Safari answers its container queries one frame after the layout.
      await expect
        .poll((): ReturnType<typeof linesOfTitle> => linesOfTitle(page), {
          message: `${width} px wide`,
        })
        .toEqual([
          { rows: 1, out: false },
          { rows: 1, out: false },
        ]);
    }
  });

  for (const width of [1440, 390, 320]) {
    test(`stays in the window at ${width} px under larger, wider and legible letters`, async ({
      page,
    }: {
      page: Page;
    }): Promise<void> => {
      await page.setViewportSize({ width, height: 844 });
      // A block that has not arrived yet is turned, and would count wider than it is.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await enlargeLetters(page);
      await page.goto(FRENCH.path);
      await expect(page.locator('html')).toHaveAttribute('data-app', '');
      await expect.poll((): Promise<string[]> => outOfWindow(page)).toEqual([]);
    });
  }

  test('lists the subjects of the owner whole on a small phone, under larger, wider and legible letters', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.setViewportSize({ width: 320, height: 640 });
    await enlargeLetters(page);
    const form: Locator = await startedForm(page);
    await form.getByRole('combobox', { name: 'Objet' }).click();
    const list: Locator = page.getByRole('listbox');
    await expect(list.getByRole('option')).toHaveCount(3);
    // Neither a word that ends in an ellipsis, nor a name over the next one.
    await expect
      .poll((): Promise<string[]> =>
        list
          .getByRole('option')
          .evaluateAll((options: Element[]): string[] =>
            options
              .filter((option: Element): boolean =>
                [option, ...option.querySelectorAll('span')].some(
                  (part: Element): boolean =>
                    part.scrollWidth > part.clientWidth + 1 ||
                    part.scrollHeight > part.clientHeight + 1,
                ),
              )
              .map((option: Element): string => option.textContent.trim()),
          ),
      )
      .toEqual([]);
    // The rest of a long list comes with a scroll, not behind the edge of the window.
    await expect(list).toBeInViewport({ ratio: 1 });
  });

  test('sends a message under a subject that the owner renamed, and thanks for it under the header', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await page.setViewportSize({ width: 360, height: 640 });
    // The blocks that the visitor passed over have not arrived: turned, they would count wider than they are.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const bodies: unknown[] = [];
    await page.route('**/api/contact/**', async (route: Route): Promise<void> => {
      bodies.push(route.request().postDataJSON());
      await route.fulfill({ status: 202, json: { id: '0b5c3f9e-1a2b-4c3d-8e9f-000000000009' } });
    });
    const form: Locator = await startedForm(page);
    await form.getByRole('combobox', { name: 'Objet' }).click();
    const subjects: Locator = page.getByRole('listbox').getByRole('option');
    await expect(subjects).toHaveText([
      'Un poste à pourvoir',
      'Une application à créer',
      'Une autre raison',
    ]);
    await subjects.nth(1).click();
    await form.getByLabel('Nom').fill('Camille Martin');
    await form.getByLabel('Adresse e-mail').fill('camille.martin@example.com');
    await form.getByRole('button', { name: 'Envoyer ce message' }).click();
    const thanks: Locator = page.getByRole('heading', { name: SENT_TITLE });
    await expect(thanks).toBeFocused();
    expect(bodies).toEqual([expect.objectContaining({ subject: 'project', locale: 'fr' })]);
    // Several lines on a small phone: the first one must not stop behind the header.
    const top = async (place: Locator): Promise<number> => (await place.boundingBox())?.y ?? 0;
    const header: number = (await page.getByRole('banner').boundingBox())?.height ?? 0;
    await expect.poll((): Promise<number> => top(thanks)).toBeGreaterThanOrEqual(header);
    // The settings have no such word: it takes the place of the title.
    await thanks.evaluate((title: Element): void => {
      title.textContent = 'MWMWMWMWMWMWMWMWMWMWMWMW';
    });
    await expect.poll((): Promise<string[]> => outOfWindow(page)).toEqual([]);
  });

  for (const theme of ['dark', 'light']) {
    test(`passes axe in the ${theme} theme`, async ({ page }: { page: Page }): Promise<void> => {
      // The blocks of a page fade in as they arrive: caught half-way, one would be read as too pale.
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.addInitScript(
        (value: string): void => localStorage.setItem('theme', value),
        theme,
      );
      await page.goto(FRENCH.path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const results: Awaited<ReturnType<AxeBuilder['analyze']>> = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(results.violations.map(({ id }: { readonly id: string }): string => id)).toEqual([]);
    });
  }
});

test.describe('contact on the first screen of a phone', (): void => {
  /** Expects the link that a visitor sees without scrolling: in the header, or in the hero when its label is too long for it. */
  async function expectContact(page: Page, name: string, inHeader: boolean): Promise<void> {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/fr/');
    const link = (role: 'banner' | 'main'): Locator =>
      page.getByRole(role).getByRole('link', { name, exact: true });
    await expect(link('banner')).toBeVisible({ visible: inHeader });
    await expect(link('main')).toBeVisible({ visible: !inHeader });
  }

  test('is in the header while the site names it', async ({
    page,
  }: {
    page: Page;
  }): Promise<void> => {
    await expectContact(page, 'Me contacter', true);
  });

  test.describe('under a longer name of the owner', (): void => {
    test.skip(CUSTOMISED_URL === null, 'A deployed preview has settings of its own.');
    test.use({ baseURL: CUSTOMISED_URL ?? undefined });

    test('is in the hero', async ({ page }: { page: Page }): Promise<void> => {
      await expectContact(page, FRENCH.contact, false);
    });
  });
});
