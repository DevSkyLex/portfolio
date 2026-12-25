# Public content feature

## Purpose

`content-web-feature` owns the public hero and the home sections (projects, « Ce que je fais », « À propos »,
journey, first questions), the `/articles` list and its `/articles/:slug` detail workflow, and the `/faq`
page. It connects the public content projection to presentation and owns project navigation, metadata and
route validity.

## Public entry points

| Entry point                    | Consumers   |
| ------------------------------ | ----------- |
| `@vfortin/content-web-feature` | `web-shell` |

The root publishes `CONTENT_ROUTES`, `HeroSectionComponent` and `ContentSectionsComponent` for shell
composition, and `SiteTintService` for the guard that starts it and the icon of the site that follows it. Individual pages, local sections and helpers remain private.

## Provider scope

The shell mounts the owner routes beneath its public route. The project page is lazy and reads the
prepared application-scoped public projection. Section composition does not create administration
stores or issue live content API queries.

## Invariants

- An unknown project falls through route matching to the shell's HTTP 404 page without a redirect or
  an empty detail view. Content-service failures propagate as temporary rendering failures.
- `/faq` matches only while a question is published in the locale.
- The home page draws the sections that `SiteSectionsService` lists, in the order of the owner (D61); one without content or
  hidden is not among them. « À propos » shows once the profile has a fact. Its drawing is optional: without a
  technology for each layer (`stackLayers`), the facts take its place.
- The title of the hero has two messages, one per line, each cut in words that arrive one after the other (D60): a new title or language of the site needs its own breaks, and must hold
  beside the pad of `content-tech-stage` from 1000 px. A title of the owner is scaled to hold there (`titleScale`).
- `SiteTintService` holds the technology that gives the site its colour and writes its hues on the document root; only the
  `--brand*` tokens and the icon of the shell read them. The guard of the shell starts it (`start`) on every page, an error and the
  admin area included: the server draws one of the main technologies at random, and the browser takes it from the
  `data-tint` of the page that it received, so that both show the same; without the content, any technology that has a hue
  does. The hero then follows the key left down (`keep`) or, without one, those that the pad puts down (`lend`). It is
  application-scoped, so the colour lasts from page to page, and is not stored.
- The page and the home section share `content-faq-list`, each on a tile (`uiTile`) that it lays itself. On the home page it is inside
  `@defer (hydrate on viewport)`: the answers are in the prerendered HTML, the accordion code is not in the
  initial bundle.
- Pages orchestrate route inputs, metadata and navigation; children receive display models.
- French source copy has explicit localization IDs and English translations.
- Public content and administration retain separate entries even when both concern projects.
- Browser subscriptions and listeners are disposed with their owning component.

## Validation

Run `npx nx run-many -t lint typecheck test -p content-web-feature`, then
`npx nx run architecture:test` and `npx nx build web`. Route/component tests cover identity, missing
projects and section composition. Built-site tests cover localized navigation and direct requests.
See [boundaries](../../../../docs/architecture/boundaries.md), decisions D7, D10, D32 and D59.
