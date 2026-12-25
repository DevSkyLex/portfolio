# Web shell and application composition

## Purpose

`web-shell` composes the public site and protected administration. It owns root routing, layouts,
theme/locale navigation, error pages and application-wide browser/server providers. Business
workflows remain with their features even when their results appear in layouts or palettes. An error page
draws its code on three keys of the first screen (`app-error-keys`, D59), and the maintenance page the links of the
profile (`app-link-keys`, D56): both out of `app-lit-key`, an SVG that the server renders without the pad.

## Public entry points

| Entry point                 | Consumers |
| --------------------------- | --------- |
| `@vfortin/web-shell`        | `web`     |
| `@vfortin/web-shell/server` | `web`     |

The root publishes `provideWebShell` and its options. `/server` publishes `provideWebShellServer` with
rendering policy and request content validation; the browser entry must not re-export it. The server
entry also exposes the runtime sitemap used by the Node bootstrap.

## Provider scope

The app installs root shell providers. Public routes prepare snapshots before content consumers
activate; admin startup is independent of that dependency. Protected admin routes bind identity
session, content navigation and inbox summary capabilities supplied by the owning contexts. Layouts
inject these ports rather than concrete business stores, services or DTOs.

## Invariants

- French `/fr/` and English `/en/` serve public content and the administration (`/fr/admin`, `/en/admin`,
  CSR and noindex); « Langue », in the menu at the head of the admin sidebar, switches between the two builds (D18).
- Root initialization is reserved for requirements shared by the whole application.
- Public pages render per request with Angular's SSR engine; the admin remains CSR and noindex.
- Public content failure returns a temporary failure and does not prevent login.
- Owner route trees/pages are lazy; login does not load protected workflows.
- An unknown address under `/admin` stays in the layout of the owner (`AdminNotFoundPageComponent`, the last protected route).
- Failed count/search is unknown/failed, never a successful empty result.
- Inbox changes invalidate owner summary without waiting for unrelated navigation.
- Theme, router and browser listeners are cleaned up with their owner.
- `SiteIconService` gives the icon of the tab the hue of the logo, in the browser only: `SITE_MARK` holds the paths of both,
  and the page of the server keeps `favicon.svg` and `favicon.ico`.
- The cookie choice is read after hydration only; the consent banner is a deferred block absent from
  prerendered pages, and nothing of Google loads before consent or without a measurement id (D48).
- `AccessibilityService` holds the display settings of the reader (D60) and writes them on the document root;
  `apps/web/public/theme.js` applies the same list of values before the first paint: change both together. The panel is a deferred
  block, loaded by the first call of `open()` (second skip link, footer, menu of a phone).
- Server-only and heavy owner implementations remain outside narrow public entries.

## Validation

Run `npx nx run-many -t lint typecheck test -p web-shell`, `npx nx run architecture:test` and
`npx nx build web`. Tests cover provider composition, failed content loading, independent admin,
port-based layout behavior, routes and theme disposal. Built-site/stack browser tests qualify hydration,
routing, keyboard use and authenticated workflows.
See [boundaries](../../../docs/architecture/boundaries.md), [testing](../../../docs/workspace/testing.md)
and decisions D7, D10, D18, D25 and D32.
