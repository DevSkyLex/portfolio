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
composition. Individual pages, local sections and helpers remain private.

## Provider scope

The shell mounts the owner routes beneath its public route. The project page is lazy and reads the
prepared application-scoped public projection. Section composition does not create administration
stores or issue live content API queries.

## Invariants

- An unknown project falls through route matching to the shell's HTTP 404 page without a redirect or
  an empty detail view. Content-service failures propagate as temporary rendering failures.
- `/faq` matches only while a question is published in the locale.
- A home section without content does not render, under the condition that leaves it out of
  `SiteSectionsService`; « À propos » shows once the profile has a fact. Its drawing is optional: without a
  technology for each layer (`stackLayers`), the facts take its place.
- The title of the hero has one span per line: a new title or language needs its own breaks, and must hold
  beside the pad of `content-tech-stage` from 1000 px.
- The page and the home section share `content-faq-list`. On the home page it is inside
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
