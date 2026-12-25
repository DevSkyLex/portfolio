// Isolated SSR acceptance: published fixtures replace the real content service. Test controls exist
// only in this localhost harness, never in the production runtime.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { CV, ownerSettings } from './owner-settings.mjs';

const wideAndTallDiagram = [
  'flowchart LR',
  '  accDescr: A wide and tall validation pipeline.',
  '  Start --> Queue --> Check --> Review --> Package --> Release --> Finish',
  ...Array.from({ length: 12 }, (_, index) => `  Check --> Branch${index + 1}`),
].join('\n');

/**
 * Covers of two fixture projects, one landscape and one portrait: the committed snapshots carry none, so
 * without them the home page would only ever show tiles of words. The first project keeps none, since the
 * metadata specs read its cover from the committed snapshot.
 */
const COVERS = {
  'workshop-calendar': {
    id: '0b5c3f9e-1a2b-4c3d-8e9f-000000000001',
    width: 1759,
    height: 914,
    alt: { fr: 'Capture d’exemple au format paysage.', en: 'Sample landscape capture.' },
  },
  'neighborhood-atlas': {
    id: '0b5c3f9e-1a2b-4c3d-8e9f-000000000002',
    width: 1170,
    height: 2532,
    alt: { fr: 'Capture d’exemple au format portrait.', en: 'Sample portrait capture.' },
  },
};

/**
 * Technologies added to a fixture project: no committed one names a database, and the drawing of the about
 * section needs a project with a landscape cover, an interface, an API and a database.
 */
const ADDED_TECHS = { 'workshop-calendar': ['postgresql'] };

/**
 * Video that closes the article of one fixture project: a test pattern of twelve seconds with a sound track. The contract
 * names every video `.mp4`; this one is a WebM, which the browsers of the suite read without a licensed codec.
 */
const VIDEO = {
  slug: 'neighborhood-atlas',
  src: '/media/0b5c3f9e-1a2b-4c3d-8e9f-000000000003.mp4',
  file: new URL('sample-video.webm', import.meta.url),
  alt: { fr: 'Mire de démonstration.', en: 'Demonstration pattern.' },
  caption: { fr: 'Vidéo d’exemple.', en: 'Sample video.' },
};

/** Draws a plain screen (a rail, a bar and rows) as the WebP file the media directory would hold. */
function sampleScreen({ width, height }, renditionWidth) {
  const rows = Array.from(
    { length: 6 },
    (_, index) => `<rect x="24" y="${18 + index * 13}" width="70" height="7" rx="1"/>`,
  ).join('');
  const screen = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 100 100" preserveAspectRatio="none"><rect width="100" height="100" fill="#181a1d"/><g fill="#2d3137"><rect width="18" height="100"/><rect x="24" y="6" width="30" height="5" rx="1"/>${rows}</g></svg>`;
  return sharp(Buffer.from(screen)).resize({ width: renditionWidth }).webp().toBuffer();
}

/** Files served at `/media/`, keyed by path: each cover with its 960 px rendition (D40). */
async function coverFiles() {
  return new Map(
    await Promise.all(
      Object.values(COVERS).flatMap((cover) => [
        sampleScreen(cover, cover.width).then((file) => [`/media/${cover.id}.webp`, file]),
        sampleScreen(cover, 960).then((file) => [`/media/${cover.id}-960.webp`, file]),
      ]),
    ),
  );
}

/**
 * Starts a real built Angular handler against mutable, process-owned published fixtures. With `customised`, the owner of
 * the site changed all its settings (`owner-settings.mjs`).
 */
export async function startSsrPreview(directory, port, customised = false) {
  const snapshots = Object.fromEntries(
    await Promise.all(
      ['fr', 'en'].map(async (locale) => [
        locale,
        JSON.parse(
          await readFile(
            new URL(`../../../../apps/web/content-snapshot/${locale}.json`, import.meta.url),
            'utf8',
          ),
        ),
      ]),
    ),
  );
  // The committed snapshots carry no question: these publish the FAQ page and its footer link, one more
  // than the home page shows. On a phone each takes two lines, as the real ones do.
  snapshots.fr.faq = Array.from({ length: 4 }, (_, index) => ({
    id: `question-${index + 1}`,
    question: `Question d’exemple ${index + 1}, écrite sur deux lignes ?`,
    answer: `Réponse d’exemple ${index + 1}.`,
  }));
  snapshots.en.faq = Array.from({ length: 4 }, (_, index) => ({
    id: `question-${index + 1}`,
    question: `Sample question ${index + 1}, written on two lines?`,
    answer: `Sample answer ${index + 1}.`,
  }));
  // No fact in English only: one server shows the home page with and without its about section.
  snapshots.en.profile.facts = [];
  for (const locale of ['fr', 'en'])
    for (const project of snapshots[locale].projects) {
      const cover = COVERS[project.slug];
      if (cover)
        project.cover = {
          src: `/media/${cover.id}.webp`,
          small: `/media/${cover.id}-960.webp`,
          width: cover.width,
          height: cover.height,
          alt: cover.alt[locale],
        };
      project.techs.push(...(ADDED_TECHS[project.slug] ?? []));
      if (project.slug === VIDEO.slug)
        project.article.content.push({
          type: 'figure',
          attrs: {
            kind: 'video',
            src: VIDEO.src,
            small: null,
            width: 320,
            height: 180,
            alt: VIDEO.alt[locale],
            caption: VIDEO.caption[locale],
          },
        });
    }
  if (customised)
    for (const locale of ['fr', 'en']) {
      const { cover } = snapshots[locale].projects.find((project) => project.cover);
      snapshots[locale].site = ownerSettings(locale, cover);
    }
  const media = await coverFiles();
  const video = await readFile(VIDEO.file);
  const original = structuredClone(snapshots);
  const fixture = createServer((req, res) => {
    const locale =
      new URL(req.url ?? '/', 'http://localhost').searchParams.get('locale') === 'en' ? 'en' : 'fr';
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(snapshots[locale]));
  });
  await new Promise((done) => fixture.listen(0, '127.0.0.1', done));
  const address = fixture.address();
  if (!address || typeof address === 'string') throw new Error('No fixture address.');
  process.env.CONTENT_API_URL = `http://127.0.0.1:${address.port}`;
  const { reqHandler } = await import(pathToFileURL(resolve(directory, 'server/server.mjs')).href);
  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    if (url.pathname === '/__e2e/snapshot' && req.method === 'POST') {
      // A deterministic new published project proves routes and sitemap read fresh service content.
      for (const locale of ['fr', 'en']) {
        snapshots[locale] = structuredClone(original[locale]);
        if (url.searchParams.has('changed')) {
          snapshots[locale].revision++;
          const project = structuredClone(snapshots[locale].projects[0]);
          project.slug = 'runtime-publication';
          project.title = 'Runtime publication';
          project.taxonomy = {
            category: { key: 'projects', label: locale === 'fr' ? 'Projets' : 'Projects' },
            tags: [{ key: 'architecture', label: 'Architecture' }],
          };
          project.article.content.unshift(
            {
              type: 'heading',
              attrs: { level: 2 },
              content: [
                {
                  type: 'text',
                  text: 'Architecture and responsibilities of the published application',
                },
              ],
            },
            {
              type: 'codeBlock',
              attrs: { language: 'mermaid' },
              content: [
                {
                  type: 'text',
                  text: 'flowchart LR\n  accDescr: The browser sends a request to the API.\n  Browser --> API',
                },
              ],
            },
            {
              type: 'codeBlock',
              attrs: { language: 'mermaid' },
              content: [{ type: 'text', text: 'Invalid diagram source' }],
            },
            {
              type: 'codeBlock',
              attrs: { language: 'mermaid' },
              content: [{ type: 'text', text: wideAndTallDiagram }],
            },
            {
              type: 'architecture',
              source: 'web: Site {icon: browser}\napi: API\nweb -> api: HTTPS',
              description: 'The site calls its API.',
              width: 408,
              height: 60,
              groups: [],
              nodes: [
                {
                  label: 'Site',
                  note: null,
                  icon: 'browser',
                  shape: 'card',
                  x: 2,
                  y: 2,
                  width: 128,
                  height: 56,
                },
                {
                  label: 'API',
                  note: null,
                  icon: null,
                  shape: 'card',
                  x: 278,
                  y: 2,
                  width: 128,
                  height: 56,
                },
              ],
              links: [
                {
                  from: 'Site',
                  to: 'API',
                  ends: 'to',
                  style: 'solid',
                  label: { text: 'HTTPS', x: 180, y: 34, width: 48 },
                  points: [
                    [130, 30],
                    [278, 30],
                  ],
                },
              ],
            },
          );
          const { cover } = snapshots[locale].projects.find((entry) => entry.cover);
          project.article.content.push({
            type: 'figure',
            attrs: { kind: 'image', ...cover, caption: '' },
          });
          snapshots[locale].projects.push(project);
          const collectionEntry = snapshots[locale].projects[0];
          snapshots[locale].projects.push(
            ...Array.from({ length: 3 }, (_, index) => ({
              ...collectionEntry,
              featured: false,
              slug: `sample-project-${index + 1}`,
              title: `Sample project ${index + 1}`,
            })),
          );
          snapshots[locale].articles = Array.from({ length: 5 }, (_, index) => ({
            ...collectionEntry,
            featured: false,
            slug: `sample-article-${index + 1}`,
            title: `Sample article ${index + 1}`,
            taxonomy: {
              category:
                index < 3
                  ? { key: 'engineering', label: locale === 'fr' ? 'Ingénierie' : 'Engineering' }
                  : { key: 'design', label: 'Design' },
              tags: [
                index % 2 === 0
                  ? { key: 'web', label: 'Web' }
                  : { key: 'data', label: locale === 'fr' ? 'Données' : 'Data' },
              ],
            },
          }));
        }
      }
      res.writeHead(204);
      res.end();
      return;
    }
    if (url.pathname === '/api/content/snapshot') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(snapshots[url.searchParams.get('locale') === 'en' ? 'en' : 'fr']));
      return;
    }
    const picture = media.get(url.pathname);
    if (picture) {
      res.writeHead(200, { 'Content-Type': 'image/webp', 'Cache-Control': 'no-store' });
      res.end(picture);
      return;
    }
    if (url.pathname === CV.src) {
      res.writeHead(200, { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' });
      res.end(CV.file);
      return;
    }
    if (url.pathname === VIDEO.src) {
      // In parts, as Nginx does: a browser moves in a video only with them.
      const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '') ?? [];
      const start = Number(from ?? 0);
      const end = to ? Math.min(Number(to), video.length - 1) : video.length - 1;
      res.writeHead(from === undefined ? 200 : 206, {
        'Content-Type': 'video/webm',
        'Content-Length': end - start + 1,
        'Accept-Ranges': 'bytes',
        ...(from !== undefined && { 'Content-Range': `bytes ${start}-${end}/${video.length}` }),
      });
      res.end(video.subarray(start, end + 1));
      return;
    }
    if (url.pathname.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/problem+json' });
      res.end(JSON.stringify({ status: 404, code: 'http.404' }));
      return;
    }
    void reqHandler(req, res, () => {
      res.writeHead(404);
      res.end();
    });
  });
  await new Promise((done) => server.listen(port, '127.0.0.1', done));
  return { server, fixture };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { server, fixture } = await startSsrPreview(
    process.argv[2] ?? 'dist/apps/web-e2e-site',
    Number(process.argv[3] ?? 4200),
    process.argv[4] === 'customised',
  );
  console.log(`SSR acceptance served on http://localhost:${process.argv[3] ?? 4200}`);
  const close = () => {
    server.closeAllConnections();
    fixture.closeAllConnections();
    server.close();
    fixture.close();
  };
  process.once('SIGTERM', close);
  process.once('SIGINT', close);
}
