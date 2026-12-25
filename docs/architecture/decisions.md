# Architecture decisions

Each decision states the need that justifies it. A decision that no longer has a need is removed.

## D1 — Three contexts, three services

`content` (projects, journey, skills, profile, media), `contact` (form, notification, retention) and `identity` (admin account, sessions, JWT) have distinct data, rules and deployment cycles. Each one owns its Postgres schema, its migrations and its container.

## D2 — No gateway

Nginx routes `/api/content`, `/api/contact` and `/api/auth`. No response composition is needed. A NestJS gateway would only be introduced if a response had to aggregate several services.

## D3 — No broker, no integration events

No business fact of one service is consumed by another. Contact messages and their notification tasks
are written in the same transaction, then delivered by a worker (local outbox). Public content changes
and their revision are committed together; request-time rendering reads them without a build event.

## D4 — No CQRS, event sourcing or saga

Low volume, a single editor, no distributed transaction.

## D5 — Shared Zod contracts rather than a generated OpenAPI client

In a monorepo, the frontend reads the contract schemas directly (`libs/contracts/<ctx>`). dentalstock generates an Orval client because its API lives in another repository.

## D6 — ESLint and Prettier rather than oxlint and oxfmt

`@nx/enforce-module-boundaries` and `nx format` rely on ESLint and Prettier. oxlint can be added later as a fast pre-lint.

## D7 — Public content rendered on each request

The public site uses Angular server-side rendering from the content service's public locale snapshot.
Content changes require no web build, workflow dispatch or manual publication group. The Node runtime
fetches the fixed, configured content-service endpoint with bounded requests and validates the result;
there is no fallback to a committed snapshot that could silently publish stale content.

Each render owns its snapshot and transfers only public data through Angular `TransferState`, which
the browser consumes for hydration. Administration remains client-rendered and does not fetch public
content. A content-service failure produces an unavailable response rather than an empty indexed page.
Code changes still require building and deploying the web runtime. D50 describes the retirement of the
former rebuild and manual-group mechanisms.

## D8 — Projects created on demand

An Nx project is only generated when it receives its first code. Ports exist for I/O and non-determinism (`Clock`, `IdGenerator`), not to wrap every class.

## D9 — NestJS 11 until Nx supports the next major

The services remain on NestJS 11. Installed `@nx/nest` 24.0.3 and the reviewed 24.0.4 release declare
`@nestjs/common` and `@nestjs/core` peer ranges of `>=10.0.0 <12.0.0`. NestJS 12 therefore prevents normal
dependency resolution for this workspace. Node.js 24 can synchronously load Nest's ESM entry points
from CommonJS, but runtime interoperability alone does not establish supported tooling.

Dependabot ignores Nest major updates until the installed Nx plugin supports the selected major.
When upgrading, align the workspace dependencies and every service's authored production manifest,
regenerate lockfiles without peer-resolution bypasses, and verify the service builds, pruned production
installations and isolated stack acceptance together.

## D10 — Contracts in `zod/mini`, validated on the server

The contracts use `zod/mini` (functional API, lighter). On the web side, the snapshot is validated during
server rendering (`provideContentSnapshotValidation`, secondary entry point
`@vfortin/content-web-data-access/server`): an invalid snapshot fails the request, and the browser
bundle does not contain Zod. Likewise, `@angular/ssr` is only provided by `@vfortin/web-shell/server`.

## D11 — `layer:ui` may read `layer:model`

A context's presentation components (`content/ui`) receive the context's models as `input()`. Copying them into local types would duplicate the model without isolating anything. `ui` still reads neither `data-access`, nor HTTP, nor a store.

## D12 — PGlite in development and tests

`CONTENT_DATABASE_URL=pglite:<directory>` (or `pglite:memory`) replaces Postgres without Docker for local development and integration tests; `postgres://…` in production. Same schema, same Drizzle migrations.

## D13 — Server-side `http` and `persistence` platform

The problem+json filter, the validation pipe and the Drizzle open/migrate logic (PGlite or Postgres) served the content context; the contact context needed them in turn. They live in `libs/backend/platform/{http,persistence}`. Each context provides its `PROBLEM_MAPPER` to translate its own errors (the filter knows no domain).

## D14 — Admin inbox deferred to step 5

Listing messages, marking them read or archiving them requires admin authentication (identity, `platform/auth`). These use cases and their screens arrive with it, so that no admin route is exposed without a guard. The `contact.messages` schema already carries `status` and `version`.

## D15 — Anti-spam without a captcha

Invisible honeypot field (`website`): when filled in, the request gets the same 202 response but nothing is stored. Rate limit in the database: 5 messages per hour per origin, the origin being an HMAC fingerprint of the IP address (never the plain IP), forgotten at the end of the window. No consent checkbox (absent from the mockup): a sentence under the button recalls the purpose and the retention period; the link to the privacy policy will come with step 6.

## D16 — Deferred contact section

The contact section (Signal Forms, HttpClient, NgRx Signals) is below the fold: `@defer (hydrate on viewport)` with `withIncrementalHydration()` (a regular `on viewport` trigger would replace the prerendered section with its placeholder). The HTML stays prerendered; the code is loaded as it approaches. Bundle figures: D31.

## D17 — Administrator authentication

A single account created from the command line (`identity-service`: `cli.js bootstrap-admin`), with no public sign-up. Password hashed with scrypt (Node, no native dependency; N = 2^15), 15-minute lockout after 5 failures. A locked account responds like bad credentials (401 `identity.invalid-credentials`) so as not to reveal that an address exists.

The one-time code (TOTP, RFC 6238, implemented with `node:crypto`, a code can only be used once) is optional and off at creation: the bootstrap creates a password-only account and prints no secret. The administrator enables it later from the admin "Sécurité" page, through bearer-authenticated routes (`@AdminOnly`, rate-limited like the login): `POST /api/auth/totp/setup` asks for the password again (a wrong one counts toward the lockout like a failed login) and returns a new pending secret with its `otpauth://` URI, the only answer that ever carries a secret; `POST /api/auth/totp/enable` activates it once a code generated from it is confirmed (same window and replay rules as the login); `POST /api/auth/totp/disable` needs the password and a current code (each mistake counts toward the lockout) and forgets every trusted device of the account; `GET /api/auth/totp` tells whether it is on. A wrong password or code answers 422 (`identity.password-mismatch`, `identity.totp-invalid`), a state conflict 409 (`identity.totp-state`), never 401, which would make the admin client drop its session; only a lock keeps the login's 401. Accepted risk: until the administrator enables it, the account is protected by its password alone (scrypt, lockout, per-address rate limit); existing accounts keep their secret and stay enabled.

Without the code, `POST /api/auth/login` opens the session as soon as the password is right (failures reset, same cookies and "remember me"). With it, login has two steps. `POST /api/auth/login` checks the password; on a browser trusted by that account (trusted-device cookie, 30 days from creation, not extended by use) the session opens at once, otherwise it returns an opaque single-use challenge (5 minutes, 5 wrong codes at most, stored hashed). `POST /api/auth/login/totp` (with the `x-csrf` header) exchanges the challenge and the code for a session, and can trust the browser. A right password alone does not reset the failure counter; every wrong code counts toward the lockout; an unusable challenge (including one opened before the code was turned off) answers 401 `identity.challenge-expired`.

5-minute EdDSA access JWT (`typ: at+jwt`, RFC 9068) carrying `sub`, `role`, `sid` (the session), `iss`, `aud`, `iat`, `nbf`, `exp`, `jti`. Opaque, rotating refresh token stored hashed: "remember me" gives 30-day tokens sliding on each rotation and a persistent cookie, otherwise 12-hour tokens and a browser-session cookie; no session outlives 90 days from its login. A replayed refresh token revokes its whole family; logout revokes the family but keeps the trusted device. Over HTTPS the cookies are `__Host-portfolio_refresh` and `__Host-portfolio_device` (`HttpOnly; Secure; SameSite=Strict; Path=/`, no `Domain`); in HTTP development they keep their plain names on `Path=/api/auth`. The other services verify tokens with the JWKS (`platform/auth`, `@AdminOnly`), requiring the type, the claims above, an age under 6 minutes and at most 30 seconds of clock skew.

## D18 — Admin rendered client-side, localized like the site

The `/admin` screens (login, projects, messages) are not translated (a single user) and are not prerendered (`RenderMode.Client`, `noindex`). They are loaded on demand; the authentication interceptor is a secondary entry point (`@vfortin/identity-web-data-access/http`) that loads the session store on the first admin call, so that the public site ships neither the store nor NgRx. The public contact details, which the shell read from `@vfortin/contact-web-data-access/links` without the contact stores, are content since D44: that entry is gone.

Revision (2026-11-04, owner decision): the administration is bilingual like the public site. Its copy (login, security, OAuth consent and connected applications, sidebar, palette and shortcuts help, projects, experience and education, information, legal, inbox, the admin-facing store and service messages) is `$localize`d French source with explicit `@@admin.<area>.<key>` ids and English targets in `apps/web/src/locale/messages.en.xlf`, like the public copy: each locale build carries its administration, French at `/admin` and English at `/en/admin`, client-rendered and `noindex` in both. Content data stays bilingual as before (the owner types the FR and EN texts of projects, timeline, profile and legal documents; the inbox shows messages as sent), and the content-language controls keep naming the content locale. A « Langue » menu beside « Thème » in the sidebar (flags from `@ng-icons/flag-icons`, endonyms « Français » / « English ») loads the same admin address from the other build (`/admin/…` ↔ `/en/admin/…`), as the public layout switches language; the session survives the full load because the refresh cookie is not tied to the locale path. Dates, plurals and keyboard caps follow `LOCALE_ID`. Nginx and the e2e preview serve `/en/admin/*` from `en/index.csr.html` with the same `no-store` / `noindex` headers (they used to redirect to `/admin/`) and revalidate `/en/admin.css` like `/admin.css` (D31). The OAuth consent route keeps its French-build address `/admin/oauth/authorize`, which the authorization server metadata announces (D45); `/en/admin/oauth/authorize` works the same way.

## D19 — Admin scope

Delivered: projects (FR/EN editing, creation, publication and optimistic lock `If-Match` → 412), the
project article as a rich document with uploaded images and a cover (D40), journey, profile and legal
editing, inbox (read, archived, erasure) and the optional one-time code ("Sécurité", D17). Public changes
are read by SSR without a site build. A media library beyond project images, project reordering and
password change remain outside this scope.

## D20 — Strict CSP set by Nginx

Angular's `autoCsp` is incompatible with prerendering. Critical CSS inlining (Beasties, the only inline script) is disabled: no page contains an inline script, so the fixed CSP `script-src 'self'` is enough. `style-src` keeps `'unsafe-inline'` (component styles and `style` attributes of the prerendered pages).

Revision (2026-11-06, D53): with hydration actually running, Angular's event replay (enabled by
`withIncrementalHydration()`, no opt-out) adds two inline scripts: the dispatch contract, inlined by the
build, and a `window.__jsaction_bootstrap(...)` call written at render time with the page's event types,
so its content varies and a hash cannot allow it. They are allowed by a nonce, Angular's documented
mechanism: `<app-root ngCspNonce="ng-csp-nonce-placeholder">` in `apps/web/src/index.html` makes the
build and the server render put that value on Angular's scripts; Nginx sends `'nonce-$request_id'`
(its random 128-bit request id) in `script-src` and the same value to SSR in `X-CSP-Nonce`
(`web-proxy.conf`, set by Nginx, never the client's); `apps/web/src/server.ts` replaces the placeholder in
each HTML response (`apps/web/src/server/csp-nonce`), with a random nonce when the header is missing.
`script-src 'self'` and the absence of any other inline script are unchanged.

## D21 — Self-hosted fonts

Geist (text) and Geist Mono (details) come from `@fontsource-variable/*`, served by the site; they replaced the mockup's Unbounded, Host Grotesk and Martian Mono, judged hard to read: no request to a third-party service (no IP address transfer to Google Fonts).
Headings revision: display headings used Bricolage Grotesque for a time; they are set in Geist like the text
since D59, and that package is no longer a dependency.

Revision (2026-11-03): `apps/web/src/fonts.css` declares the latin and latin-ext faces only (the copy is French and English; the packages' cyrillic, vietnamese and box-drawing faces cost about 2 kB of initial CSS under the D31 budget). The build writes the font files to `/assets/` (`outputPath.media`), because `/media/` belongs to uploaded images (D40) and Nginx answers 404 for any other name there.

## D22 — Contact section hydrated as it approaches

`@defer (hydrate on viewport)` alone: the prerendered HTML stays in place and the code is loaded when the section becomes visible. Adding a client trigger (`on viewport`) replaced the prerendered section with the placeholder. Known limitation: input typed before hydration finishes may be ignored.

## D23 — Postgres: one migration role and one application role per service

Each service has its schema, owned by `<ctx>_migrator` (DDL, used only by migrations and the initial seed); the service runs as `<ctx>_app` (data reads and writes). The migration role also has `CREATE` on the database: the Drizzle migrator runs `CREATE SCHEMA IF NOT EXISTS`.

## D24 — Ansible for the server, Compose for the containers

Ansible prepares portfolio files and secrets supplied by the GitHub production environment on an existing shared VPS; host provisioning, SSH access and Docker are managed separately. Deployment steps stay in `docker/scripts/*.sh`, run by Ansible, so they can be run by hand. The existing shared Traefik owns TLS (D33). No Swarm or Kubernetes for a single server.

## D25 — E2E on the built site

The Playwright tests exercise the built Angular SSR runtime with an isolated public content API
fixture. They check rendered HTML before JavaScript, hydration without a duplicate snapshot request,
locale routes, administration without public content, HTTP status codes and live content changes
without a rebuild. The standalone suite uses `dist/apps/web-e2e-site`, the production configuration
with a placeholder GA4 measurement id (`web:e2e-site`). TLS, proxy trust and rate limiting remain
Nginx/Compose concerns; the preview is not a complete edge simulator.

## D26 — A full UI catalogue, tree-shaken

`@vfortin/ui` holds a generic catalogue modelled on the Spartan UI / shadcn list (about 55 entries, built in-house on `@angular/cdk`), whether the site uses each piece or not. Its `package.json` declares `"sideEffects": false`: without it, esbuild keeps every compiled Angular class of a workspace library (their static `ɵɵdefine…` members count as side effects) and the initial bundle went from 493 kB to 903 kB. The Tailwind classes of the whole catalogue remain in `styles.css` (+52 kB raw, about +6 kB compressed), since `@source` scans the source folders, not the import graph. Revision (D31, 2026-11-04): the public `styles.css` scans only the catalogue folders the public pages reach, checked against the import graph; the whole catalogue is in the admin's `admin.css`.

## D27 — Serialized logins and session families

Two parallel logins with the same TOTP code, or parallel wrong attempts, raced on the account row: a code could be accepted twice and failures were lost (no lockout). A login now runs in one transaction that locks the account row (`SELECT … FOR UPDATE`) during the attempt. Each login opens a row in `identity.refresh_token_families`; refresh, replay detection and logout lock that row, and revoking it refuses every token of the session, including a descendant issued concurrently. Replay is checked before expiry, so an old stolen token still revokes a live session. Families whose most recent token expired are deleted at the next login.

## D28 — Notification outbox leases with a token

A notification claimed by a worker carries a lease token (`notification_jobs.claim_token`); the outcome
is only recorded with that token, so a worker whose lease expired cannot overwrite the work of the
worker that took over. Delivery stays at least once (a send can be repeated after a crash), and SMTP
timeouts are kept well below the lease. Public content needs no build dispatcher (D7).

## D29 — Published content read from one snapshot

`GetPublishedContent` reads the revision and the content in one read-only `REPEATABLE READ` transaction, so a snapshot never mixes a revision with the content of another one. The result is kept in memory while the revision does not change (every change visible on the site increments it, D3).

## D30 — Postgres-only behaviour tested against a real Postgres

PGlite has a single connection: row locks, `SKIP LOCKED` and isolation cannot compete there. The concurrency specs of the adapters (`*-concurrency.spec.ts`, `drizzle-identity.repositories.spec.ts`) run on PGlite and, when `TEST_DATABASE_URL` is set, again on that Postgres (each drops and recreates its own schema, so use a throwaway database). See `docs/workspace/generators.md`.

## D31 — Initial bundle budget: 850 kB warning, 1 MB error

The 500 kB budget was set before the site reproduced the mockup. The initial bundle is now 640.75 kB raw, 158 kB transferred: about 420 kB of Angular (core, router, common, platform-browser), 146 kB of CSS (D26) and about 75 kB of application code (shell, public sections, `@vfortin/ui` pieces in use, icons). The canvas scenes are lazy chunks (`planet-renderer`, `parallel-scene`) and the project editor sits behind `@vfortin/content-web-data-access/admin`. The warning stays close above the current size so that growth is noticed; reducing further would mean dropping mockup effects or hand-maintaining the Tailwind source list.

Revision (2026-11-04): the initial total had reached 701 kB (the global stylesheet 164.7 kB raw, 22.2 kB transferred), because Tailwind scanned all of `libs/frontend` and the public pages loaded every class of the client-rendered administration and of the whole catalogue (D26). The global styles are now two entries. `apps/web/src/styles.css` (initial) disables automatic detection (`source(none)`) and lists only the presentation sources the public import graph reaches: the public features, `content/ui`, the shell without `src/lib/admin`, and the catalogue folders the public pages use, one `@source` each. `npx nx run architecture:test` (`stylesheets.spec.ts`) follows the public imports name by name through the barrels, stops at the lazy admin area, and fails when a reached file is not scanned, a listed folder is no longer reached, or an admin-only source is scanned; the list is therefore maintained, but checked. `apps/web/src/admin.css` is a non-injected bundle (`inject: false`, written as `admin.css`, unhashed): Tailwind's theme and utilities layers without preflight, the tokens imported by `reference` (styles.css defines them; a theme value it does not emit is written as the `var()` fallback), the admin document rule, and every frontend source. With both loaded the utilities are those of the former single stylesheet, identical and in the same order, so the cascade is unchanged on every page. `AdminStylesheetService` appends the link when the `admin` route is first loaded (`/admin/login` included), in parallel with the admin chunk, and the route resolves after the stylesheet's `load` event: no admin screen renders unstyled, a failed stylesheet fails the navigation like a failed chunk, a loaded sheet without any rule (an `ng serve` started before the entry existed answers its SPA `index.html`; restart it after a change of the build styles) is reported by a console error, and the link stays for the session. Prerendered pages never reference it (e2e `startup.spec.ts`). Nginx and the preview serve `/admin.css` with `no-cache` (revalidated, never stale after a publication); public pages cannot link to the admin, which always starts from a no-store `index.csr.html`. Measured on the same sources: initial 701.11 kB → 641.21 kB raw (169.3 → 162.6 kB transferred), `styles-*.css` 164.71 → 104.81 kB (22.2 → 15.6 kB), `admin.css` 150.44 kB (19.0 kB), loaded by the admin only. The 700 kB warning keeps the headroom it had when set.

Revision (2026-12-22): with D59 the initial total is 810 kB raw, 208 kB transferred, below the 860 kB of the
version it replaces: the stylesheet is down to 98 kB and the canvas scenes are gone. `ui-profile-icon` carries its own
copy of the Malt mark: importing `@ng-icons/simple-icons` from the initial graph pulls in the logo of every
technology with it (400 kB), since the pack is a single module.

Revision (2026-12-24): D59 and D60 had brought the total to 953 kB. The article renderer, its video player and the dialog were in
the first files of every page, because `content/ui` re-exported its members by name (`export { X } from`), which esbuild
keeps alive. Its barrel now re-exports whole files and its `package.json` declares `"sideEffects": false`, like
`@vfortin/ui`; each one alone changes nothing. They load with the page of an article, and the total is 800 kB raw (647 kB of
scripts, 154 kB of styles), 234 kB compressed. The warning moves to 850 kB, so that it says something again; the error stays at 1 MB.

## D32 — Progressive enhancement of the animated content

Server-rendered content must stay readable when JavaScript fails or is blocked. The blocking
`apps/web/public/theme.js` sets `data-js` on `<html>`; what a script has to open (a section of an accordion, the
tile of a project) is only closed while it is set, and an arrival (`uiReveal`, `uiTextReveal`, D60) hides
nothing before its own script runs, and then only what is still under the window. Public content routes explicitly await
their locale snapshot. The server validates public data and serializes it in Angular `TransferState`;
hydration consumes and removes the active locale entry before any dynamic import, avoiding a second
network dependency. Administration and error pages do not require the public snapshot. Content load
failures produce the independently renderable 503 page with an unavailable HTTP status on the server.

The shell sets `data-app` only after successful navigation. Without that marker 4 s after the page has loaded, or 15 s after its start, the theme script removes `data-js` and reveals the static page when the main application bundle is unavailable. (Counted from the start alone, the 4 s ended before the scripts of a slow connection: the answers unfolded, then folded back.) A navigation error also removes the hiding markers. Browser tests assert actual readable text, rather than treating marker removal as sufficient proof: an earlier route-error design lost the prerendered DOM during hydration cleanup.

## D33 — Shared Traefik edge, private Nginx origin

The portfolio joins the existing `traefik_proxy` network used by Dentalstock and Fireguard. Traefik
owns public HTTP/HTTPS ports, redirects and certificate renewal (`web`, `websecure`, `letsencrypt`).
Only Nginx joins this shared network. Nginx proxies public requests to the private Angular SSR runtime,
preserves security and cache headers, and routes the same-origin APIs and media (D2). The web runtime,
services and Postgres stay on private networks.

Deployment uses the sibling applications' host, port, container, router, middleware, resource-limit and log variables. `TRUSTED_PROXIES` is an explicit reviewed Traefik address or narrow CIDR, never the entire shared application network: Nginx accepts only that peer and restores its forwarded client address before rate limiting and API forwarding. Three separately built service images retain `REGISTRY` and a common commit `TAG`. Local `compose.dev.yml` remains standalone and does not require the shared edge.

## D34 — Project-private source aliases

Each Nx project's source root has an `@internal/<project-name>/*` TypeScript alias for imports within that project. The web application alone also has `@internal/web-snapshot/*` for its generated content snapshots outside `src`. The `@vfortin/*` entry points remain the only public library imports; private aliases must not cross project boundaries, and a library must not import its own public barrel. The architecture tests resolve private aliases when checking boundaries and file cycles. Nx permits same-project aliases so those tests can enforce the narrower policy without relaxing the tag constraints.

## D35 — One scale for interactive states

The mockup's control borders (`--line`, 1.22:1 on the page) left outline buttons, selects and fields nearly invisible, and its hovers went different ways: the filled button dropped to `--star-muted`, ghost buttons and toggles darkened to `--void-sunk` (pure black in the dark theme), contact links dimmed while every other link brightened. `libs/frontend/design-tokens/src/theme.css` now derives every state from the ink and the strong line, so both themes follow: controls rest on `--line-field` (42 % of the strong line, about 1.5:1 dark and 1.7:1 light) and take `--line-hover` (68 %, about 2.2:1 and 2.4:1) under the pointer; transparent controls tint with the ink (`bg-star/5`, `/8` when pressed); raised surfaces take `--void-hover`; filled ink buttons soften to `--star-hover` (86 % ink, text stays above 13:1); links already in full ink show an underline instead of changing colour. Dividers, cards and panels keep `--line`. This deliberately departs from the mockup and from the Orbite design system artifact, which still holds the previous values.

## D36 — Admin screens in a dense product style

The administration (login, sidebar shell, project list and editor, inbox) follows a dense product-tool layout in the manner of Linear rather than the public site's editorial one: Geist at 13 to 15 px for the controls and lists, a 232 px bordered sidebar with 32 px entries, one sticky bar per page, tables from edge to edge, the properties beside the article editor, a two-pane inbox, and keyboard use: Ctrl/Cmd+K opens a command palette (pages, articles, actions), Ctrl/Cmd+S saves the open form, J/K, R and E move through, answer and archive messages (a message shown for one second is marked read, 2026-11-04). Destructive actions confirm in an alert dialog rather than `window.confirm`, and the sidebar displays the inbox owner's unread summary, refreshed on navigation and invalidated by message mutations. It keeps the Orbite tokens and the D35 state scale. The logo and the small marks (a checked box, the dot of a filter in use, of an unread message) take the hue of the site (`--brand`, D59), selection takes the ink and statuses the D37 families. The admin stays client-rendered and is localized like the site (D18 revision).

Hairline revision (2026-12-25, owner request: « remets des bordures pour la sidebar, évite les cards avec grain
pour rien, là où tu n'utilises pas de composant et tu réinventes la roue évite, corrige les marges trop grandes
sur le contenu du layout »). It replaces the cards revision of 2026-11-21 (a container centred at 96 rem) and the
tiles revision of 2026-12-24 (every block on a `uiTile`): the staging of the public site read as decoration in a
tool, and left 110 px of empty room on each side at 1920 px.

- **Shell**: one hairline runs between the sidebar and the page, one under the 56 px bar on both sides at the
  same height, one above the foot of the sidebar. Everything stands on `surface`; the current entry takes
  `surface-selected`, without a mark that slides.
- **Width**: the content takes the whole width of the page, with the 24 px of the `gutter` utility (16 px below
  640 px of container). Only what is read or typed keeps a measure: the fields of a section (84rem), a message, an
  article.
- **Blocks**: a page that is one list is that list, from edge to edge under the bar (`ui-data-table` with
  `[framed]="false"`). A page of settings or a form is a stack of sections apart by hairlines, without a box
  (`uiSettings`, `uiSettingsSection`). Reports of the dashboard, the sign-in and the consent are plain bordered cards
  (`uiCard variant="outline"`). Rows are `uiItem`, an alert is `uiAlert` on the page itself, and a box never sits
  inside another. `uiTile` belongs to the public site, and nothing arrives with an animation.
- **Catalogue**: the sidebar is made of the catalogue's own parts (`uiSidebarHeader`, `uiSidebarGroup`,
  `uiSidebarMenuButton`, `uiSidebarMenuBadge`…) in the resizable panel, and what a screen misses is added to
  `@vfortin/ui`, never written by hand in a page.

Redesign revision (2026-12-22, owner request). The administration read as heavy: a context bar above a title
band named every page twice, and frames, icons and badges competed with the content. Each screen now has one
hierarchy (the 16 px title of the page, 15 px semibold titles for the sections, 14 to 15 px text, 13 px for counters and the
headings of columns), one primary button, and no icon where the word is enough.

- **Page bar**: `ui-page-header` is the only bar of a page, sticky, 56 px high and 96 px with its row of tabs
  (contract in D43). The parent list is a link in it, not a second bar.
- **Navigation**: ten entries in one list gave the daily and the occasional pages the same weight. The sidebar
  has three groups: « Tableau de bord » and « Messages » without a title, « Contenu » (Articles, Ce que je fais,
  Expériences, Formations, FAQ) and « Réglages » (Site, Informations, Mails, Légal, Maintenance, Sécurité). Only
  the groups scroll. The mark and the name at the top open one menu: the theme, the language, the keyboard
  shortcuts and the logout (2026-12-25). The foot is « Voir le site ». The unread count is a plain figure at the end
  of its row. Below 1024 px the page has no second bar: the trigger of the page bar opens the same sidebar in a
  sheet on the left, which a navigation closes.
- **Tables**: the headings are quiet (13 px `fg-muted`, no icon) and the rows 52 px high, 72 px for the
  articles, which show a cover thumbnail and the summary under the title, and for the timeline. A title of
  these two lists or of the FAQ wraps on three lines at most and its row grows. A column of
  secondary interest starts hidden (`hiddenByDefault`) until the viewer picks the columns in « Colonnes ». A
  facet is a quiet pill at rest; once it filters it takes the selected surface, a dot in `--brand` and a count,
  so the active filters stand out. Columns leave as the container narrows, the title never does. A list that
  fits its smallest page shows its count without pagination.
- **Languages**: no form has FR/EN tabs any more. Each bilingual field carries its own toggle at the end of its
  label row (`ui-locale-switch` in `uiFieldLabelAside`), so that one text is compared and translated in
  place. Its dots mark a language with an error (red) or a missing translation (amber); an optional field empty
  in both languages shows none, since nothing is missing. « Site » and « Ce que je fais » (D61) show both languages
  side by side instead (`content-bilingual-field`), one under the other on a phone: their texts are short, and one left
  empty keeps the text of the site.
- **Save bar**: one `ui-save-bar` for every form, a floating pill shown only while there is something to save
  (unsaved changes, a creation, a save in progress, told by a spinner), then « Enregistré » for 2.5 s. It keeps
  its room in the page, so nothing moves when it comes or goes, its status region stays mounted for assistive
  technology, and the focus it held returns to the form. Ctrl/Cmd+S saves; « Abandonner » confirms first.
- **Inbox**: the list and the message are two panes apart by one hairline, which is the resize handle. A row is the sender, the subject, one line of the message and a
  date with its hour, unread told by a dot in `--brand` after the sender, a weight and a spoken « Non lu »; an arrow
  marks an answered message, « Brouillon » a text not sent. The open row rests on one `surface-selected` surface that
  slides to the next. The message reads at 16 px on lines of about 68 characters (54ch), with its status, language and
  deletion date in one quiet line under it, since « Message lu » below a reply would read as a receipt; the replies follow
  with their state. « Répondre », at the foot, opens the form in place (D63) and a menu keeps the `mailto:`. It is the
  primary action, « Archiver » and « Supprimer » are neutral (D37).
- **Article editor**: the tab row of the bar lists the sections of the form as plain links that scroll to
  a heading and focus it, without touching the address or the history. The properties are a panel beside
  the form, a sheet below 1180 px.

Admin audit 1 revision. Widths that carry content are in pixels, not in percent of the window: a resizable panel
takes `'<n>px'` sizes and bounds, converted with the group's length measured in the browser (a `ResizeObserver`;
before the first measure a pixel default is a fixed CSS basis), and keeps its pixel width when the window
changes. The sidebar opens at 232 px within 200 to 360 px, its width stored in pixels (a percentage stored
before falls back to 232 px); the article properties panel stays within 300 to 480 px (default 352) and the
inbox list within 320 to 560 px (default 380). The sidebar's separator lies inside its `aside`, along its edge,
so that every page passes the axe `region` rule. A skip link leads to the `main` landmark. Shortcuts name the
platform's modifier only (`ModifierKeyService`: « Ctrl K » on Windows and Linux, « ⌘ K » on Apple platforms,
`Ctrl` before the browser is known) in the sidebar, its tooltips (`tooltipShortcut`) and the shortcuts help. The
command palette is anchored 15vh below the top (`placement: 'top'`), its list up to `min(32rem, 60dvh)`, so that
filtering never moves the input. Data table rows are no tab stops: keyboard users reach the row's link (Enter
follows it) and its actions, while a click anywhere still activates the row; an empty result keeps the column
widths and offers one reset, the toolbar's. `ConfirmDialogService` returns the focus to `restoreFocus`, else to
the element focused at opening, else to the trigger of the menu that held it, else to `opener`. Short form
dialogs carry the « Échap » cap in their cancel button, hidden on touch; the palette and the shortcuts help keep
their richer hints. The login labels are 15 px and each field shows its own error, without a summary.

Admin audit 2 revision. The public site's `scrollbar-gutter: stable` made every `@container` 10 px
narrower than the viewport that `matchMedia` reads, so the inbox and the project editor switched their CSS
and JavaScript layouts 10 px apart (a hidden properties panel rendered next to its sheet, duplicate ids),
and the CDK overlay container was 10 px narrower than the viewport from which end-aligned menus are
placed. While mounted, the admin layouts (login and consent screens included) mark `<html>` with
`data-admin`: the admin stylesheet (`apps/web/src/admin.css`, D31) drops the stable gutter there and clips
sideways overflow, the layout spans `100vw` (its container width equals the `matchMedia` width whether or
not the document scrolls) and its page group gives the measured scrollbar width back as a right margin
(`--admin-scrollbar`). The public site keeps its gutter. The skip link is fixed and moved off-screen until
focused, so that showing it never moves the page; the sidebar's retry buttons are ghost `xs` buttons; the
unread count is read with a real plural. The shortcuts help lists the article editor's shortcuts and keeps
only « Échap » in its footer (no dialog repeats a cancel hint beside its button); the palette names its article group « Ouvrir un article » and hides its key
hints below 640 px. Shortcut caps and `aria-keyshortcuts` come from `ModifierKeyService.caps` and
`ariaKeys` (`Meta+…` on Apple platforms, `⌘ ⌥ ⇧` caps). The login has no decorative glow.

Admin audit 3 revision. The project table selects rows with catalogue checkboxes (the header one
selects the visible page, indeterminate when partly checked). The selection survives sorting and paging
but keeps only the rows the search and facets leave, in their latest loaded version, so that a bulk
action never reaches a hidden row or an old version. While a row is checked, `ui-selection-bar` rises at
the bottom centre of the list column (a named region, the count announced with a real plural, Escape and
a clear button empty it, the focus returns to where it came from): Publier, Dépublier, Mettre en avant,
Retirer de l'accueil, each disabled when no selected project is concerned. One confirmation precedes a
change of the public site (publication, unpublication in the danger tone, a feature change of a
published project); the requests run one after the other with `If-Match` on each project's latest
version, the feature through a revision of the project's own values (no new endpoint); one toast gives
the count, a partial failure as a warning that keeps the failed projects selected, and a conflict
reloads the list. The table's columns are resizable from a separator on each heading's end edge (drag,
arrows by 16 px, Home and End, double click to reset), under the fixed layout from the first render,
the widths kept per viewer in `localStorage`. The page size is the catalogue `ui-select`, not a native
select.

Sidebar collapse revision (2026-11-04). From 1024 px up the sidebar collapses to a 48 px icon rail rather
than hiding, as in a product tool: the sections stay one click away and the unread count stays visible.
The rail keeps the workspace mark, the search, the section icons and the link to the site (and the retry button
as an icon), each named by its visually hidden label and by a tooltip on its right on hover or focus; the group
titles leave, and the unread count becomes a dot on the inbox icon's corner. The 48 px are the 8 px inset around
a 32 px entry, so the icons do not move. The state
lives in the shell's `AdminSidebarStateService`, kept per viewer in `localStorage`
(`portfolio.admin.layout.sidebar-collapsed`, only `true` collapses; a missing, invalid or unreadable value
expands). Features may not import the shell (`docs/architecture/boundaries.md`), so the toggle is the
catalogue's `ui-sidebar-trigger`, which reads `SIDEBAR_CONTROL`, a token `uiSidebarProvider` provides with
`SidebarService` and the admin layout with its service, on the layout element that routed pages inherit,
in the manner of shadcn's `SidebarProvider` and `SidebarTrigger`. `ui-page-header` renders it first in the
bar, an icon button named « Réduire la barre latérale » or « Déployer la barre latérale », with
`aria-expanded`, `aria-controls` on the `aside` and a tooltip with its shortcut. The shortcut is `[`
outside fields and dialogs (listed in the shortcuts help): Ctrl/Cmd+B is the article editor's bold, and
Ctrl/Cmd+\ needs AltGr on a French keyboard, where AltGr itself reports Ctrl; `[` is matched on the
character produced, so AltGr+5 works. Collapsed, an important `flex: 0 0 49px` overrides the panel's flex,
the separator leaves (the rail draws its own 1 px `border` in the same place, so nothing shifts), and the group
keeps the stored width, which expanding restores. The
flex transitions with `--dur-roll` and `ease-orbit` only during a toggle (dragging and window resizes
follow at once) and never under reduced motion. Below 1024 px the trigger opens the side sheet instead; a
collapsed state waits for a wider window.

Column resizing revision (2026-11-04). The table fed the widths it measured back into its `colgroup`, the title
included, so no column took the free room: the browser spread it over every column, a drag started from the
rendered width but wrote a scaled one, and the edge left the pointer while every column moved. The `colgroup`
now holds the model only: the selection column (48 px framed, 52 px flush, its 24 px gutter included) and every
column with a `width` are fixed in pixels (the stored width, else the `width`), and the first column without
one, the title, fills the room left without a handle, down to its `minWidth` (200 px by default, 180 px for the
articles, 160 px for the timeline); past that the table takes the sum as its minimum width and the frame scrolls
sideways, then also vertically within the viewport so that the heading sticks to its top. Measured widths only
serve the empty state of tables without resizable columns. The fixed columns after the fill column are anchored
to the table's end, so each is resized from its start edge, the one facing the title: the dragged edge stays
under the pointer, the title absorbs the change and no other fixed column changes width (a column before the
fill column keeps its handle on its end edge). Pressing changes no width; the drag applies the pointer once per
animation frame, writes the `col` in the same frame, stops at the column's bounds and, in a frame that cannot
scroll, where the title would go below its minimum; a scrolling frame keeps its mode during the drag, the table
keeps the width it started with and the frame scrolls by the edge's drift, so the edge follows there too, the
table giving back the overflow it started with on release. During a drag the document takes the `col-resize`
cursor without text selection, a dashed `border-strong` line runs over the table height at the edge, and Escape
restores the width; the width is stored on release only. The handle is a 12 px target centred on the edge; its
bar is 16 px tall, a `border` hairline while the heading row is hovered, 2 px `border-strong` under the pointer
and 2 px `fg` while dragged or focused. Double click or Enter fits the column to its widest heading or visible
cell, Shift with either restores the default `width`; arrows move the edge by 16 px (64 with Shift), Home and
End go to the bounds, Escape leaves the handle. Stored widths only apply to existing fixed resizable columns,
within their bounds; the projects table stores them under a new key, the earlier values having been written by
the old model. The actions keep 64 px without a handle.

Settings layout (2026-11-04 for « Sécurité », shared since 2026-12-22). A narrow block of settings against the
sidebar left a wide empty area on the right. Each topic is its own section, apart from the next by a hairline:
title, description and, where useful, a short factual note in an 18rem column, its fields or rows beside it from
56rem of container width, stacked below (`uiSettings`, `uiSettingsSection`). Every section uses the same grid, so
titles and fields line up across sections. Every settings page and every form of a content entry shares it; the
article editor, which has a side panel, stacks them (`layout="stacked"`). The rows of « Sécurité » are `uiItem`: a
title with its state beside it (D37), a description and one action at the end.

Empty state revision (2026-11-04). Empty states had grown one by one: the table's empty cell (« Aucune donnée. », a 96 px row),
list blocks with ad-hoc paddings (`py-10`, `py-16`), a round mark from the public mockup,
display-size titles overridden in each consumer, a one-line palette message and a dashed cover box. They are now
one catalogue composition, `uiEmpty` (shadcn « Empty »): an optional icon of the section in a bordered square
(`uiEmptyMedia variant="icon"`), a 16 px medium title, a 15 px muted description of at most 60ch
and a row of actions (the primary one first, `sm` buttons), left-aligned like every text of the admin (D37). Its
height follows its position, through `layout`:

- `fill`: nothing follows it in its page column (the list pages without rows, the inbox tab without
  messages). It takes the remaining height (`flex-1`, at least 18rem) with the page gutters, and its
  content rests on the top third of the free room (spacers 1:2, the top one capped at 6rem) instead of
  its middle, which left it floating far below the header on a tall window.
- `inline` (the default): something follows it (pagination, another section, more options in the
  command palette). 32 px of block padding, no stretching.
- `panel`: it is the only content of a bounded pane, sheet or frame (a 16:9 picture of the article editor
  that does not load). It fills the box with a 16 px inset, on the box's top third, without making it
  scroll.

`ui-data-table` takes the rule through `emptyLayout`: its empty and no-result states move from a
spanning cell to below the heading row (a cell cannot grow into the column), a `fill` table grows
into its flex column, and a projected `ng-template[uiDataTableEmpty]` receives the layout as its
context. The no-result state gains a description and « Réinitialiser les filtres » as its action,
beside the filter bar's own reset, which shows only with an active facet: the search field clears itself. The state is
announced politely. Every empty state says what is empty and what to do: « Nouvelle expérience » / « Nouvelle
formation » on an empty timeline, « Voir tous les messages » on an empty inbox status tab (a failed
load shows its alert alone). An empty picture slot is not an empty state but a dashed button that opens the
file picker, the accepted formats under it. The security page's
trusted-device row stays a settings row: it describes a setting's state, not an empty collection.

Empty state centring (2026-11-04). The owner asked for centred empty states (« J'aimerais centrer les empty
states »), an explicit exception to the left-aligned text of D37. `uiEmpty` centres its icon, title, description
(still 60ch at most, `mx-auto`) and actions horizontally in every layout; `fill` and `panel` also centre the
content vertically (`justify-center`) instead of the top-third spacers, `fill` keeping its 18rem minimum, while
`inline` stays compact. Only the catalogue's empty-state files may centre text (`design.spec.ts` allow-list);
consumers inherit the alignment and never set it themselves.

Timeline selection revision (2026-11-04). The « Expériences » and « Formations » tables select rows
like the projects (catalogue checkboxes, `ui-selection-bar` with a real feminine plural, Escape and
the clear button empty it). Its one action is « Supprimer », after one danger confirmation, deleting
the entries one after the other with each entry's version in `If-Match` (every deletion answers the
remaining list and its new version). One toast gives the count (« 2 expériences supprimées »), a
partial failure as a warning that keeps the failed entries selected; a conflict reloads the list.

The public timeline places the entries on its year axis by their dates, so a manual order barely
showed (« Je ne vois pas l'intérêt de monter et descendre »): the admin no longer offers one. The row
menu keeps « Modifier » and « Supprimer » (no « Monter » / « Descendre », no Alt+↑ / Alt+↓, no « Monter
en tête » / « Descendre en fin », no page-header sentence about the order), and `AdminTimelineStore`
keeps the list most recent first: by start month, then, on the same start, an ongoing entry first and
the later end first, entries of the same period in the API order. The reorder endpoint
(`PUT :kind/order`) and the stored positions stay as they are, without a migration; the browser no
longer calls the endpoint. The snapshot follows the dates too: `TimelineEntry.compare` orders each
kind by period (start, then end, an ongoing entry last, then identifier) instead of position, so that
two entries of the same start year keep their chronological order on the public tracks.

Site texts revision (2026-11-04, forms revised 2026-12-22). Two pages hold the texts about the owner:
« Informations » (`/admin/information`) and « Légal » (`/admin/legal`); « Site » and « Ce que je fais » hold the others (D61). « Informations » has three sections: « Présentation »
(« À propos » statement and lead, with counters), « Repères » (up to 8 label/value facts, which decide whether
the home page shows « À propos », D59) and « Liens » (up to 8 rows: a kind select, the address, an optional
label; an e-mail is typed without `mailto:`). Both lists read as tables, their headings written once, and
reorder by dragging a grip or with its arrow keys. « Légal » puts the document tabs (« Mentions légales »,
« Confidentialité ») in its header, with the shown document's « Dernière mise à jour » (Paris time) and version as
meta; each document is one full-width section that holds the article editor without image, its text as wide as the
public page (760 px), both panels staying mounted so that switching keeps the edits. Server field errors stay on
their field until it changes, a 412 is an inline alert reloading that document only, and leaving with changes
asks first. Every text is required in both languages, since these pages are public as soon as they are saved.

The keys of the site (`ui-key`) stay on the site (2026-12-25): here an icon or the logo of an employer sits in a
bordered square, and the current page of the sidebar takes the selected surface. The hue of the site marks what is checked, unread or measured, never a text; it is drawn when the
administration is opened first, and follows the key left down on the site otherwise.

The parts of a form that both contexts use are in the catalogue (`@vfortin/ui`, `form-editor`): the save bar,
the language switch, the alerts of a loading that failed or of a conflict and the move of the focus to the first
error; the grid of a section is `settings`. The contact context writes its mails with the same ones as the content.

A dialog of the administration looks like the one of the cookies on the site: no line between its title, its body
and its actions, a semibold 18 px title, a 14 px description under it, 36 px buttons (40 px on a touch
screen). The footer of a dialog that can scroll sticks to its lower edge, and the body fades out over the 20 px above it. The
confirm dialog is 512 px wide, and its two actions fill the width of a phone, one above the other. Only the command
palette keeps a line above its keyboard hints, because its list scrolls between two fixed rows.

## D37 — Status colours, left alignment and feature folders

The palette had no status colours: `--danger` was orange, success borrowed the cyan `--signal`, unread items the aurora violet, and `--void-sunk`, the scrim and the float shadow were neutral black against a violet-tinted night. `theme.css` now defines four status families, each with a fill, an `-ink` for text (at least 4.5:1 on void, raised and an 8 % tint of itself) and an `on-` colour: **success** green (`--success`: published, saved, read, confirmed), **warning** amber (`--warning`: to complete, pending, needs attention), **danger** red (`--danger`: errors, refusals, deletions), **info** the aurora blue (`--info`: information, unread). `--signal` stays the brand accent (focus, selection, the planet lens) and is never a status; the aurora hues stay decorative. The night is tinted everywhere (`--void-sunk` `#020207`) and the ink slightly softened (`#eeedfb` dark, `#121222` light) to take the glare off 18:1 text.

Statuses go through the catalogue rather than hand-made markup: `uiAlert` (`info`, `success`, `warning`, `danger`), `uiBadge` (same variants, `dot` for a status dot), `uiBtn variant="danger"` for a destructive confirmation, the toaster's `success` / `warning` / `info` / `error`, and `ConfirmDialogService` instead of `window.confirm`. Icons take the ink of their meaning (a check in success, a trash in danger); a destructive entry of a menu or of the selection bar keeps neutral text with a danger icon, and a destructive button of a page is a neutral ghost or secondary button: the danger fill is kept for the confirmation, the step that destroys. A disabled filled button rests on the control surface (`line-field`, `star-faint` text) instead of half-transparent ink, which read as a neutral grey; a single-choice filter is a `uiToggleGroup` with `required`, which never releases its pressed option. `tools/architecture/src/design.spec.ts` enforces the rules on every frontend source: colour utilities name tokens only (no Tailwind palette, neutral greys included), no raw colour in a class or a stylesheet, and `text-center` only in the calendar, the data-table column alignment and the catalogue empty state (D36 empty state centring). ng-icons styles its host in `@layer ng-icon`, declared first in `apps/web/src/styles.css` so that `text-*` utilities colour icons.

Text reads left-aligned: headings, forms and dialogs start on the left; centring is kept for single figures (the error page code), the mockup's centred compositions of the public site and, by the owner's decision, the empty states (`uiEmpty`, D36 empty state centring).

Frontend features follow the dentalstock folder template (`ARCHITECTURE.md` §8.3, §9.2, §10): pages orchestrate stores and navigation; forms live in `ui/forms/<name>-form/` with their local values in `models/`, own their Signal Form and emit `submitted`; lists and cards use `ui/dataviews/<name>/`, other compositions use `ui/components/<name>/`, and home sections use `ui/sections/<name>-section/`. Each component keeps its template and optional `components/<child>/`, `models/`, `constants/`, `options/`, `utils/<helper>/` and `testing/` beneath its unit folder. Feature-level models group related declarations in `models/<concept>/`; constants and options stay flat within their owner. Services and stores have named concern/slice folders, as do HTTP units and utilities. Production role-suffixed units are checked by `unitFolderViolations`; matching catalogue entry roots and route/bootstrap/composition/public entries remain valid. This is a source layout convention within existing Nx owners, not a new project split. One declaration per file remains the feature rule, with no interface or constant beside a component class. The portfolio keeps its own `Component` class suffix and `<prefix>-` selectors (rule `components.md`).

Badge revision (admin audit 3). Tinted status badges coloured their whole label, which made dense lists
loud. A status badge is now neutral by default (`appearance="outline"`): no fill, the `border`
hairline and the `fg-muted` label (7.2:1 or more on every surface in both themes), with only the dot or
the leading icon in the status ink (4:1 or more in the light theme, 7.9:1 in the dark one, above the
3:1 of WCAG 1.4.11). A leading dot or icon takes a 6 px start padding against the 8 px after the label,
which balances the glyph's own inset. `uiBadge` also offers `ghost` (no hairline), `soft` (the former
look, an 8 % tint with ink text, 4.8:1 or more) and `solid` (the fill with `on-fill` text, 4.7:1 or
more), an `accent` family (its text on its tint stays under 4.5:1 in the light theme, so a soft accent
badge keeps the `fg` label), a `pill` shape and an `md` 24 px size.

Status revision (2026-12-22, owner request). Hairline badges in every row still made a grid of small
boxes. In a list, a table or a meta line a status is a dot in its ink and a word, without a frame
(`appearance="ghost"`); the hairline badge stays for a status beside a label or a name. « À compléter » is
written in the warning ink, because it asks for something, and its tooltip lists the missing fields. A
count is a plain tabular figure.

## D38 — Owner contracts and administration ports

Every frontend library's README owns its purpose, public entry points and approved Nx consumers,
provider lifetime, invariants and validation. Only the exact `Public entry points` table grants access;
prose and fenced examples do not. Architecture tests require these sections, validate grants against
configured aliases and real projects, and reject imports from consumers the target owner did not
authorize. This supplements the layer/tag constraints rather than widening them.

Administration layouts consume narrow owner-provided capabilities: identity's
`@vfortin/identity-web-data-access/session`, content's
`@vfortin/content-web-data-access/navigation` and contact's
`@vfortin/contact-web-data-access/summary`. Their providers bind concrete stores/services behind port
contracts; the shell does not query APIs or inject business stores. The inbox owner invalidates its
summary after mutations, and summary/query failure remains explicit instead of appearing as zero
results. Layout import fixtures enforce this boundary.

The deliberately light content data-access root, contact links and identity HTTP entries are also
checked for eager runtime reachability. Static re-exports cannot pull in Zod, NgRx, Angular SSR or
their explicitly separated admin/state implementation files. Type-only references and dynamic imports
remain distinct. This source gate does not replace emitted-bundle measurement, nor does it model
Angular's template-level deferred component rewriting.

## D39 — Semantic compilation of frontend test fixtures

Each frontend library with a `tsconfig.spec.json` has a `typecheck-spec` command that compiles that
configuration with TypeScript and `--noEmit`; its normal `typecheck` depends on this command. The
existing production check remains separate. Architecture fixtures reject missing, detached or
production-only substitutes, so Vitest's successful runtime transpilation cannot stand in for semantic
checking of test hosts, fixtures and setup files. Type-only libraries without a spec configuration do
not receive an empty test target.

## D40 — Rich article documents and uploaded media

A project article was seven fixed sections of aligned FR/EN paragraphs, with tinted placeholders instead of
figures and covers. It is now one document per language (`article: { fr, en? }`, French required), the
ProseMirror JSON produced by a TipTap 3 editor (`@tiptap/*` pinned to `3.32.0`). TipTap is imported only by
`content-web-feature-admin`, so the public bundle never contains ProseMirror; the editor is its own preview,
styled by the same `ARTICLE_TYPOGRAPHY` classes as the public page.

The contract `article-document.contract.ts` (`zod/mini`, D10) accepts a closed subset: paragraphs, headings
of level 2 and 3, bullet and ordered lists (three levels), blockquotes, code blocks, horizontal rules and
top-level figures `{ media, alt, caption }`; inline text with bold, italic, code and links restricted to
`https://` and `mailto:`, plus hard breaks. Unknown attributes are stripped and a root check bounds size,
node count, depth and figures. The public snapshot carries the same document with figures resolved to
`{ src, small, width, height, alt, caption }`. Angular templates render it node by node (a recursive
`@switch`), never through `innerHTML` or `bypassSecurityTrust*`; the level-2 headings form the table of
contents and the scroll-spy sections. Completeness: an empty document, a figure without alt text or a cover
without alt text in a locale is reported in `missing` and blocks publication.

Images are uploaded by the administrator only (`POST /api/content/admin/media`, multipart, 10 MiB; JPEG, PNG,
WebP, AVIF or GIF, SVG refused). sharp decodes them with a pixel limit, applies the EXIF orientation, strips
metadata and re-encodes to WebP at most 2400 px wide, plus a 960 px rendition (`-960`, only for wider
images) for cards and small screens.
Files take a random uuid name in the media directory (`CONTENT_MEDIA_DIR`, written then renamed) and are
served by Nginx at `/media/<uuid>.webp` from that fixed pattern, immutable, with `nosniff`; content-service
serves them itself only without Nginx (`CONTENT_MEDIA_SERVE`, development and acceptance). Same origin, so
the CSP stays `img-src 'self' data:` (D20). A project may have a cover `{ media, alt, phone? }`, shown at the
top of the article and on the home cards; `phone` is an optional phone capture `{ media, alt }` (D59), its
alternative text required like the cover's. Without a cover the tile shows words. Revising a project checks
that referenced media exist, marks the images it no longer references as unlinked and clears that mark on
the ones referenced again; a scheduled purge removes images unlinked for more than 7 days and referenced
nowhere. A timeline entry may have one optional logo: a media id, an image, without alternative text since the place
names it. Creating, revising and deleting an entry link or unlink it the same way, the purge counts it as a
reference, and the snapshot leaves the key out for an entry without one. The media directory is backed up with the database dump (same encryption and retention).

Existing rows are converted by a SQL migration: each old section becomes a level-2 heading followed by its
paragraphs, the work list becomes a bullet list, captions are dropped, and a partial English draft is
completed from the French text. The seed is written in the new format.

Code block revision (2026-11-04). A code block keeps its language in `codeBlock.attrs.language`: a key of
the closed `CODE_BLOCK_LANGUAGES` list of the contract (TypeScript, JavaScript, HTML, XML, CSS, SCSS, JSON,
Bash, Python, PHP, SQL, YAML, Markdown, Java, C#, Go, Rust, Dockerfile, Nginx), each with its highlight.js
grammar, or `null` for plain text; the domain mirrors the list (`CODE_LANGUAGES`) and refuses any other
value. The administrator schema normalizes rather than refuses: a highlight.js alias or a VS Code mode id
(`ts`, `shellscript`, `yml`) gives its language, any other name gives plain text, so a block pasted with
an unlisted language never fails a whole revision; a missing attribute, and a block stored before the
language existed, read as plain text. Highlighting happens when the snapshot is built: content-service
tokenizes each code block with `lowlight` (only the listed grammars registered) into flat runs
`{ text, kind }`, the highlight.js scopes folded into fourteen kinds (`CODE_TOKEN_KINDS`), the innermost
scope deciding and an interpolation resetting to plain text. The public block carries `attrs.language`,
its text nodes and `tokens`, all optional so an older snapshot still parses; the contract checks that the
runs spell the text. The page renders the runs as `<span>`s coloured with text tokens of 4.5:1 or more
(`ARTICLE_TYPOGRAPHY.codeTokens`), without `innerHTML`, under a header holding the language name, a polite
status and a copy button that writes the text with the Clipboard API, in the browser only. The browser
loads no highlighter.

Mermaid uses the same code block with `attrs.language: "mermaid"` and carries its source without
highlight tokens. On project pages, the browser loads the renderer (2.4 MB) only when the reader is within one window of a
diagram, or has passed it, and then draws all of them, on the next pages too. A page printed before that shows their source.
It resolves the active Orbite palette, renders in Mermaid's strict mode, and presents the SVG as an
image with the diagram's accessible description. The ground is `surface-raised`, the nodes rest on `surface`
with a `border-control` stroke, and an edge label takes the colour of the ground, so that it cuts its line
cleanly. An SVG inside an `<img>` never sees the web fonts of the page, so each drawing carries a copy of Geist (about
40 kB, a file that the page already has) and its labels are measured with that same file; the font that a reader chose
(D60) replaces it. Diagrams, images and code blocks share one frame, the `border` hairline and `rounded-xl`. A drawing that exceeds its frame follows the mouse that
drags it (owner review, 2026-12-24); the arrows and the keyboard still move it. The server sends the source, which remains the
fallback when rendering fails. The legal pages display the source as code. The article editor draws each diagram under
its code, with the components of the site; the drawing is never stored.

Mermaid look revision (2026-12-24): the nodes take a `border-strong` outline, since `border-control` was lost on a
phone, their names the weight 500, the groups a 16 px radius and a trace of ink, the edge labels `fg-muted`. Mermaid
derives the colours it is not given, and most came out black or white: `mermaidTheme` sets them for every type,
neutral cards for what is told apart by its place and the chart colours for what is counted. An author
singles a node out with `accent`, `muted`, `success` or `danger`, which follow the theme. In a sequence, the line of a
participant stops around the labels it meets, and the colour that an author gives to a `rect` or a `box` becomes a
tint, so that its labels can be read in both themes.

Architecture revision (2026-12-24): Mermaid's own architecture type is crude, so services and their links have a
language of their own, a code block with `attrs.language: "architecture"` in the manner of D2: nodes, groups, links,
an `icon`, a `note` and a `shape`. The domain parses it, the presenter lays it out with ELK (`elkjs`), and the public
document carries an `architecture` block with the geometry in place of the code. A draft may hold a broken
diagram; a publication needs a valid one with its `description`. The administrator API lays out a source for the
editor (`POST /admin/diagrams/architecture`) and answers its errors by line and code. The page draws the block
with HTML cards over one decorative SVG, rendered by the server, without a library. The cards rest on `surface` in
the `surface-raised` frame of the other diagrams with a `border-control` outline, no shadow and no colour at rest; the
card under the pointer and its links take `brand`. Both kinds share one viewer, which now takes a size and any
content; its stylesheet computes the same fit as its script, so the drawing does not move when the script
arrives. The drawing is measured in `em`, so it follows the zoom and the text size of the reader (D60) with sharp
text. Its description is the visible caption, and its links are also a hidden list of sentences. Legal pages
keep the source as code.

## D41 — Semantic colour roles

The colour tokens had grown by accretion: surfaces, text and borders kept the mockup's metaphors (`void`,
`star`, `line`, `signal`) while the states mixed three mechanisms (a faint ink `bg-star/5` written in 22
places, `--void-hover`, then a violet `--tint-*` for the admin), seven `on-*` tokens repeated the old page
colour, the scrim, shadow and glow repeated literal values, and `--focus`, `--signal-ink` and `--on-signal`
were unused. Moving the surfaces to near-neutral values left the lavender text out of step.

The tokens are now named by role in `libs/frontend/design-tokens/src/theme.css`: `surface`,
`surface-raised`, `surface-sunk`, `surface-glass`; `fg`, `fg-muted`, `fg-faint`; `border`, `border-strong`,
`border-field`, `border-hover`; `fill`, `fill-hover` and one `on-fill` for the text on any fill (ink, aurora
or status); the aurora palette and `accent` (the aurora cyan, focus and selection); the status families of
D37. Surfaces and text are near-neutral; the aurora is the only hue besides the statuses. Every hover,
pressed and current state uses `surface-hover` or `surface-selected`, translucent ink that reads the same on
any surface; `design.spec.ts` refuses a faint ink background (`bg-fg/12` or less), palette and raw colours.
The scrim, shadows and glow derive from the roles. This replaces the "transparent controls tint with the
ink" rule of D35 and the "no neutral grey" rule of D37: surfaces are deliberately near-neutral, while text
keeps 4.5:1 or more on every surface in both themes.

Admin audit 2 revision: checkboxes, radios, switches and the active OTP slot showed focus as a 1 px
accent border plus a faint halo, hard to see on a 16 px box; they now take the 2 px `outline-accent/55`
ring of links and sidebar entries, an invalid control keeping its danger border under it. Input groups
rest on `surface-raised` like `uiInput`, so that a toolbar's fields read alike.

Admin audit 1 revision: a dimmer ink under the pointer read as a disabled button, so `fill-hover` moves
away from the disabled look (white in the dark theme, a single step lighter than the ink in the light
one), and a disabled filled button rests on `fill-disabled` (the field border in the dark theme, a pale
control surface in the light one, where the field border read as a strong grey). Buttons keep weight
500 whatever text size a caller sets. Unchecked checkboxes and radios take `border-strong`, 3:1 or more
on every surface (WCAG 1.4.11), and `fg-faint` under the pointer.

Light fields revision: in the light theme a field rested on the grey `surface-raised` with a dark grey
rim and read heavy; text fields now rest on `surface-field` (raised in the dark theme, white in the light
one) and `border-field` drops to a 32 % mix of `border-strong` in the light theme, which every control at
rest shares (buttons, toggles, OTP slots). Floating bars, menus, listboxes, popovers, pickers and
tooltips rest on `surface-float`, white in the light theme too (menus and the command list had a local
`light:bg-surface`). The field rim is decoration beside its label, not the only cue (WCAG 1.4.11);
checkboxes and radios keep `border-strong`.

Admin audit 3 revision: status badges become neutral (no fill, `border` hairline, `fg-muted` label),
the status hue moving to their dot or icon (D37 badge revision); text keeps 4.5:1 and the coloured glyph
3:1 or more on every surface in both themes.

Brand surface revision: the surfaces take the background of the logo and brand assets
(`branding/generate.py`) instead of near-neutral greys, at the owner's request: dark `surface` `#05050b`,
`surface-raised` `#0e0e19`, `surface-sunk` `#020207`; light `surface-raised` `#f6f6fa` and `surface-sunk`
`#eeeef4`, `surface` staying white. `fg-faint` keeps 5.0:1 or more on every surface, `fg-muted` 7.4:1.
Borders and the light fills take the same cast at equal lightness so no grey reads apart from the
surfaces: dark `border` `#212130`, `border-strong` `#606072` (3.1:1 or more on every surface); light
`border` `#e4e4ec`, `border-strong` `#7a7a8c`, `fill-hover` `#2c2c3a`, `fill-disabled` `#e6e6ee`. The text
inks follow at equal contrast: dark `fg` `#ececf2`, `fg-muted` `#a0a0b0`, `fg-faint` `#808092`; light `fg`
`#13131a`, `fg-muted` `#4a4a58`, `fg-faint` `#636374` (4.95:1 or more on every surface). The hover and selected
states mix a blue `--ink` (`#b4b4ff` dark at 6 % and 8 %, `#2a2a8a` light at 5 % and 8 %) instead of `fg`, which
read as neutral grey.

Neutral revision (2026-12-22): D59 returns to neutral greys at the owner's request. Dark `surface` `#090909`,
`surface-raised` `#111111`, `fg` `#f8f8f8`, `fg-muted` `#a1a1a1`; light `surface` `#ffffff`, `surface-raised` `#f5f5f5`,
`fg` `#0a0a0a`, `fg-muted` `#5c5c5c`. `--ink` is white or black, `accent` a grey blue kept for focus and selection, and
`border-control` is the rim of buttons, pills and toggles, lighter than the one of fields.

Same day, owner review of the footer: the secondary text of the dark theme (`#9a9fa8`, `#82878f`) read blue, up to
14 levels away from grey, while the light theme had none. Every surface, text, border and fill is now a pure
grey in both themes (`design.spec.ts` checks it), at the same luminance, and `fg-faint` (`#8e8e8e`) is light enough
for 4.5:1 on a selected row too.

Focus revision (2026-12-23, owner review): `accent` and `info` lose their hue too, see the palette of D59.

## D42 — Project SEO

Public pages carried a title and one site-wide description only. Each case study now writes its own
search and sharing metadata, from the snapshot alone (D7), so the prerendered HTML is what crawlers read.

- **Texts**: the administrator may write a search title (70 characters at most) and description (170) per
  language (`ProjectSeoDto`); the snapshot carries them in its locale as `seo: { title, description }`,
  `null` when empty, an empty English text never borrowing the French one. The page then falls back on
  `<project title> — Valentin Fortin` and on the summary cut at a word boundary near 160 characters with an
  ellipsis; custom texts are written verbatim.
- **Tags**: `PageSeoService` (`@vfortin/content-web-data-access`) writes them through `Title`, `Meta`,
  `DOCUMENT` and a `Renderer2`, with no browser API, so prerendering and client navigation behave alike:
  meta description, `link rel=canonical` in the page locale, `rel=alternate` `fr` / `en` / `x-default`
  (French), Open Graph (`og:type` `article` or `website`, title, description, url, site name,
  `og:locale` `fr_FR` / `en_GB` with the other as `og:locale:alternate`, the absolute cover with its size
  and alternative text), the Twitter card (`summary_large_image` with a cover or with the social image of the
  site, D61, which a page without a cover takes; `summary` otherwise) and a
  schema.org `CreativeWork` (headline, description, url, `inLanguage`, image, author). The snapshot has no
  dates, so no `datePublished` is written. The JSON-LD is a `script type="application/ld+json"` data block
  filled through a text node with every `<` written `<`; it is never executed, so the CSP
  `script-src 'self'` (D20) is unchanged. Links and the data block carry `data-page-seo` and are replaced on
  every page, prerendered copies included; leaving a case study removes them and restores the site
  description. The home page writes its canonical, alternates and `website` Open Graph tags the same way.
- **Keywords**: the administrator may also write up to 10 keywords per language (2 to 40 characters
  each once trimmed, unique regardless of case; `seo.keywords: { fr: string[], en?: string[] }`, stored
  in their own `seo_keywords` column, migration `0005_project_seo_keywords`). The snapshot carries the
  locale's list as `seo.keywords`, empty when none was written, again without borrowing the French one.
  The page writes them, comma-joined, to `<meta name="keywords">` and to the JSON-LD `keywords`; with an
  empty list it writes the project's technology keys instead (`flutter, supabase`), and neither tag when
  the project has no technology either. Every other tag is derived (Open Graph, Twitter, canonical,
  alternates), so it is not editable.
- **Editor**: the « Référencement » section edits the keywords with `ui-tags-input`
  (« Reprendre les tags » appends the tags of the article), and shows the search result, a neutral link
  card (cover at 1.91:1 or a placeholder, domain, title, description) and a collapsible
  « Balises générées » list. They are computed by the public functions themselves (`projectPageSeo`,
  `pageSeoMetaTags`, exported by the `admin` entry of `@vfortin/content-web-data-access`), fed with the
  form values, so the editor shows exactly what the public page will emit, the social image of the site aside.
- **Origin**: one `SITE_ORIGIN` token, provided by the web shell through `provideSiteOrigin()`, default
  `https://valentin-fortin.pro`.
- **Runtime SEO endpoints**: the SSR server serves `sitemap.xml` (home,
  legal pages and every project, one `<url>` per language with `xhtml:link` alternates and `x-default`; no
  `lastmod`) and `robots.txt` (everything allowed except the administration and API paths, sitemap announced)
  from current public snapshots, using the configured `SITE_ORIGIN`. Publishing or removing a project
  therefore updates discovery without generating files during a build. Upstream failures return an
  unavailable response rather than a successful empty sitemap.
- **Legal pages**: the legal context reads no content library, so it declares a `PAGE_METADATA` port that the shell binds with
  `provideLegalMetadata()` to `PageSeoService` and to the texts of the owner (the D44 pattern, D61).

## D43 — Radius scale and page headers

The radii had grown by accretion: three tokens (`--radius-field` 10 px, `--radius-option` 6 px,
`--radius-card` 16 px) plus a `--radius-sm` 4 px, Tailwind's default steps and a dozen ad-hoc values
(`rounded-[6px]`, `[8px]`, `[10px]`, `[12px]`, `[999px]`). Every control took 10 px whatever its height,
cards 16 px, and nested elements ignored their container (menu options sat 5 px inside a 10 px panel, the
article toolbar's 10 px buttons inside 6 px of padding).

`libs/frontend/design-tokens/src/theme.css` now clears Tailwind's radii (`--radius-*: initial`) and defines one
scale by element size: `2xs` 2 px (hairline details, an item nested in an `xs` chip), `xs` 4 px (kbd, badges,
checkboxes, inline code), `sm` 6 px (h-7/h-8 controls, menu options, sidebar entries, tab triggers), `md` 8 px
(fields from h-9 to h-11, select triggers, input groups), `lg` 10 px (menus, select lists, popovers, h-14
controls) and `xl` 12 px (cards, dialogs, toasts, alerts, large previews, the article editor with its toolbar).
Edge-attached sheets stay square. Buttons gain an `xs` size (h-7); a caller shrinking a field or a select to h-8
adds `rounded-sm`.

Nesting rule: an element hugging a rounded container with a gap of 8 px or less, measured edge to edge with the
border, takes the container radius minus that gap. Menu panels, select lists, the command list and the menubar
pad 3 px inside a 1 px border, so `lg` (10) = `sm` (6) + 4; an input group's h-8 button keeps 6 px in an h-9
group, its h-7 button 4 px; the sidebar workspace entry (`md`, 4 px inset) holds a 28 px `xs` mark. With a
generous padding (dialogs, popovers, cards: 16 px or more) the size scale wins and each element keeps its own
step. Dialog header and footer bars stay flush: the panel's `overflow-y-auto` clips them to its corners.

Menus share one compact density: options are 32 px high with 8 px of side padding and 13 px text (labels 12 px),
whether in a dropdown, context or column menu or the command palette (the options of a facet, which are checked
one after the other, are 36 px high in 14 px); selects and comboboxes keep the size of their trigger. A static
`class` on an overlay `ng-template` never reached its `class` input (Angular forwards static classes on elements
only), which left the facet filter at the 16 px popover padding: such templates bind `[class]`.

A page of the administration has one bar, `ui-page-header` (2026-12-22; a 48 px context bar and a title band
used to repeat the name of the page). It sticks to the top on the page surface, above one hairline, and is 56 px
high, or 96 px with its row of tabs. It renders the sidebar trigger itself, then the link to the parent list
(`uiPageHeaderBack`), the `h1` (`uiPageHeaderTitle`, 16 px semibold on one line), one muted meta line
(`uiPageHeaderMeta`) beside it while both fit there whole, else under it in the same height (2026-12-25: beside a
long title, a date used to be cut down to a few letters), the actions at the end (`uiPageHeaderActions`) and the tabs
(`uiPageHeaderTabs`, a 40 px row that scrolls sideways instead of widening the page). Content without a slot is
not rendered, so a page cannot grow a second band. Below 640 px the parent link is an arrow whose text stays its
accessible name, and the meta goes under the title. Each page renders its own header, since features cannot
import the shell; a tab set has its triggers in the header and its panels in the page. The height being fixed,
what sticks below it is offset by it: table headings by 56 px, the article toolbar by 96 px. This departs from
the mockup's 16 px cards and from the Orbite design system artifact.

Pill revision (2026-12-22, D59): text and icon buttons are pills at every size, on the site and in the
administration. The tools of a toolbar, options and sidebar entries keep the size scale; the save bar, the FR /
EN toggle, the filters in use and the tags are pills too (2026-12-24). 20 px (`rounded-2xl`) goes to the tiles,
the selection bar and the consent banner.

Admin audit 1 revision: menu group labels (dropdown and column-menu labels, select labels, command group
headings) are Geist sans at 12 px, the mono staying for shortcut hints. A dialog or alert-dialog footer
bar sticks at `-bottom-(--dialog-inset)`: browsers resolve a sticky offset against the scroll container's
padding edge, so `bottom-0` stopped the bar one inset above the panel edge, over the last lines of the
body.

Admin audit 2 revision: buttons gain square icon sizes on the small-control step (`icon-xs` 28 px,
`icon-sm` 32 px), and the data table's h-8 page-size select takes `rounded-sm`. Dialog widths drifted
(420, 448, 512 px): dialogs and alert dialogs now take a `size` option, `sm` 420 px (the alert-dialog
default), `md` 512 px (the dialog default) or `lg` 576 px (the confirm dialog, whose footer pairs a key
hint with two long labels). Badges have one 20 px size. `ui-field size="sm"` sets 13 px labels and 12 px
hints and errors, and the field marks its projected controls `aria-invalid` while it shows an error, so
that their danger border appears without a binding in each form. The data table freezes its column widths
in a `colgroup` when a search leaves no row, counts the checked values on the facet button and names them
once, in removable chips of 24 px targets, and hides the column menu below 640 px.

## D44 — Profile links and legal documents as content

The public links (e-mail, GitHub, LinkedIn) were constants of the contact data access, read by the
contact section and the footer, and the legal notice and the privacy policy were static templates with
35 `@@legal.*` messages. Both are now content of the content context, edited in the administration
(D36 site texts revision) and published in the snapshot (D7).

- **Links**: `profile.links` (a jsonb column of the singleton profile row, migration 0008, which also
  gives the row the `version` its `If-Match` quotes) lists up to 8 `{ kind, url, label }`. The kind is
  a closed set — `email`, `github`, `linkedin`, `malt`, `website` — so that each has an icon from the
  ng-icons packs already used by the site (`website` covers any other page, named by its label). An
  e-mail targets `mailto:`, every other kind `https://`; addresses are at most 300 characters, labels 40,
  and a kind other than `website` appears once. The snapshot field defaults to an empty list, so a
  snapshot written before it still builds. Migration 0009 writes the former constants into an existing
  row.
- **Legal documents**: `content.legal_documents` holds one row per kind (`notice`, `privacy`): an
  article document per language (D40, the same contract with figures refused, so the media purge never
  reads it), the time of the last save and a version. A save requires both languages and dates the
  document; the snapshot carries `legal.{notice,privacy}` as `{ updatedOn, document }`, the date in
  Paris time. This field is required: a site build from a service older than it fails at prerender and
  leaves the previous release online, rather than publishing an empty legal page. Migration 0009 creates
  both documents from the static pages' text (dated 2 November 2026, the host's definition list becoming
  bold-labelled paragraphs and the internal privacy link an absolute address) and queues one site rebuild
  on a database that already has content, so the site follows the deployment.
- **Boundaries**: the contact and legal contexts read no content library (`scope:legal` reads only
  itself and the platform). The shell composes them, as for the D38 ports: it passes the snapshot links
  to the contact section as an input, binds the legal feature's `LEGAL_DOCUMENTS` port to
  `SiteContentService` on the guarded public routes (the legal pages now wait for the snapshot), and the
  site layout reads the links from `SiteLinksService` (content data access), which `SiteContentService`
  fills once it has read the snapshot, so an error page rendered without the snapshot shows no link
  instead of loading it. The legal feature renders its view model with its own node-by-node renderer
  (never `innerHTML`), structurally the content article model without figures. No dependency
  constraint changed; `@vfortin/contact-web-data-access/links` is removed.

## D45 — MCP access: OAuth 2.1 authorization server

The owner wants AI clients (Claude, ChatGPT, Cursor…) to act on the content administration through a
remote MCP server, after an explicit consent, rather than through personal tokens. The MCP endpoint
is `https://<host>/api/content/mcp` in content-service (D49); identity-service is its OAuth 2.1
authorization server, following the MCP authorization specification of 2026-07-28 (the draft is
identical on these points). WebMCP comes later.

- **Discovery**: the issuer is `IDENTITY_ISSUER` (`https://valentin-fortin.pro/api/auth`, the issuer
  of the administrator tokens). identity-service serves its RFC 8414 metadata at
  `/api/auth/.well-known/oauth-authorization-server`; Nginx maps the path-insertion URL MCP clients try
  first, `/.well-known/oauth-authorization-server/api/auth`, onto it. It is not an OpenID provider: the
  `openid-configuration` URLs answer 404. The document names the consent page as authorization
  endpoint (`/admin/oauth/authorize`), the token, registration and revocation endpoints under
  `/api/auth/oauth/`, the identity JWKS, `code_challenge_methods_supported: ["S256"]`,
  `token_endpoint_auth_methods_supported: ["none"]`, `authorization_response_iss_parameter_supported`
  and `client_id_metadata_document_supported`. The resource's RFC 9728 document is served by
  content-service at `/api/content/mcp/.well-known/oauth-protected-resource`, behind the Nginx route of
  `/.well-known/oauth-protected-resource/api/content/mcp`, built with `protectedResourceMetadata`.
- **Clients**: public clients only, authenticated by PKCE. A Client ID Metadata Document client uses an
  `https` URL as `client_id` (canonical form, a path, no fragment or credentials, port 443, 512
  characters at most). Its document is fetched only when a signed-in administrator reviews a request,
  through `HttpsClientMetadataFetcher`: `https` on 443, every resolved address outside the RFC 6890
  special-purpose ranges, checked in the socket's own lookup so that DNS rebinding cannot swap it, IP
  literals checked the same way, no redirect, 5 kB and 5 seconds at most. The document's `client_id`
  must equal its URL; it needs `client_name` and one to ten redirect URIs and may hold no secret. The
  copy is reused per its `Cache-Control`, within one minute and one day (an hour without header). The
  logo is fetched once per validated copy, kept only when its magic bytes say PNG, JPEG, GIF or WebP
  (64 kB at most), and stored as a `data:` URL, which the admin CSP already allows. Claude and
  Claude Code publish no `logo_uri` (`claude.ai/oauth/mcp-oauth-client-metadata`,
  `claude.ai/oauth/claude-code-client-metadata`, checked 2026-11-06): without a fetched logo, the
  consent screen and « Applications connectées » draw the brand logo from `@ng-icons/simple-icons`
  for a metadata-document client of a known host (`knownClientLogo`, `claude.ai` only), never for a
  dynamic registration, which may claim any name. Dynamic
  registration (RFC 7591, deprecated by MCP, kept for older clients) is unauthenticated: the same
  metadata rules, 60 registrations per hour for all addresses plus an Nginx budget per address,
  and registrations never consented to are deleted after a day; the consent screen and the list flag
  them « Non vérifiée ». Redirect URIs are `https` or HTTP to the loopback interface, nothing else
  (private-use schemes such as `cursor://` are refused), compared exactly except the port of a
  loopback URI (RFC 8252 §7.3).
- **Authorization endpoint**: `/admin/oauth/authorize` is a client-rendered admin page outside the
  layout, behind `adminGuard`, so the normal login applies (password, one-time code, trusted devices).
  It forwards its query to `POST /api/auth/admin/oauth/authorizations` (bearer). Without a single
  `client_id`, for an unknown client or a missing or unregistered redirect URI, it answers a 400
  problem that the page explains, never a redirect. Every later failure goes back to the client with
  `state` and `iss` (RFC 9207): repeated parameters, `response_type` other than `code`, PKCE missing or
  not `S256`, `resource` missing or another one (`invalid_target`, RFC 8707), an unknown scope. A valid
  request waits ten minutes for the decision, bound to the account and the session (`sid`) that
  reviewed it, and is always shown: an earlier consent never authorizes silently. « Autoriser » and
  « Refuser » post to `…/:id/approve` and `…/:id/deny`, whose JSON redirect the page follows with
  `location.assign` once it checked it is `https` or loopback (no form post, so `form-action 'self'`
  stays). The code is 32 random bytes stored as a SHA-256 hash, valid 60 seconds, single use, bound to
  the client, the redirect URI, the challenge, the scopes, the resource and the grant. The page is never
  framed (`frame-ancestors 'none'` and `X-Frame-Options: DENY` on `/admin/`); the decision routes are
  bearer-authenticated, hence not forgeable cross-site, and session-bound.
- **Tokens**: the token endpoint takes form fields; the code grant needs `code`, `code_verifier` (43 to
  128 characters), `client_id` and the same `redirect_uri`, and checks `resource` when sent; the refresh
  grant may narrow `scope` and cannot change the resource. A failed check does not consume the code; a
  second redemption is refused and revokes the family the first one opened. The access token is an
  EdDSA `at+jwt` signed with the identity keys (same JWKS and rotation, D17): `iss`, `sub`, `aud` the
  resource, `client_id`, `scope`, `iat`, `nbf`, `exp` five minutes later, `jti`, and neither `role` nor
  `sid`. Refresh tokens are 32 random bytes stored hashed, in the D27 family design on their own tables
  (`oauth_token_families`, `oauth_refresh_tokens`): rotation under the family lock, 30 days sliding
  within 90, and a replayed token, even expired, revokes its family. `offline_access` is accepted and
  ignored, since every exchange returns a refresh token. Revocation (RFC 7009) revokes the family of a
  refresh token and answers 200 for any unknown token, access tokens included. Token answers are
  `no-store`; the protocol endpoints set no cookie and read none, so they answer any origin
  (`Access-Control-Allow-Origin: *`, with a preflight) and fail in the RFC 6749 JSON format.
- **Scopes**: `content:read`, `content:write`, `content:publish` and `content:delete`, a separate scope
  because deletion cannot be undone; the three last imply reading. No scope reaches the contact
  messages and an unknown scope is refused. A request without scope gets `content:read`. A grant keeps
  the union of the scopes approved for its client; the consent screen marks the new ones.
- **Separation**: `AdminGuard` requires the `portfolio-admin` audience and now also refuses any token
  carrying `client_id` or `scope`; `McpTokenGuard` requires the resource as the only audience, the
  issuer, the type, the RFC 9068 claims, an age under six minutes within 30 seconds of skew and known
  scopes, and refuses `sid` and `role`. Tests prove both directions. The MCP server never forwards the
  token it receives.
- **Resource-server library** (`@vfortin/backend-auth`): `McpAuthModule.forRoot({ issuer, resource,
jwksUrl })`, `@McpScope(...)` and `mcpPrincipalOf(request)`, `hasScopes` with the hierarchy,
  `protectedResourceMetadata`, `protectedResourceMetadataUrl` and `bearerChallenge`. Without a usable
  token the guard answers 401 with `WWW-Authenticate: Bearer scope="…", resource_metadata="…"` (and
  `error="invalid_token"` when one was sent); a missing scope answers 403 `insufficient_scope` naming
  every scope the operation needs.
- **Management**: Sécurité › « Applications connectées » lists the active grants (logo, name, host,
  scopes, consent and last use); « Révoquer », confirmed in an alert dialog, revokes the grant and its
  families, and an access token already issued expires within five minutes. Locks follow one order: a
  request or a code, then its grant, then the grant's families; a refresh holds its family and reads the
  grant without a lock, and the last use is stored on the families, so a refresh never waits on a
  revocation.
- **Persistence and edge**: identity migration `0004_oauth_authorization_server` adds the clients,
  grants (one active grant per account and client, a partial unique index), pending requests, codes,
  families and refresh tokens, with their audit instants and revocation reasons. Nginx limits the
  token and revocation endpoints to 30 requests per minute per address (`oauth` zone), registration to
  the login budget, the metadata to the API budget, and protocol bodies to 8 kB. Revision (2026-11-06,
  owner request: agents hit 429s): token and revocation 60 per minute with 30 at once, registration on
  its own zone (`oauth_register`, 10 per minute, 10 at once) so that it never uses up the login steps of
  the consent, the service's hourly registration cap 60, the metadata on the MCP budget (D49).
- **Accepted limits**: clients authenticated by `private_key_jwt` and private-use redirect schemes are
  refused; the consent is all or nothing (the client may ask for fewer scopes); access tokens are not
  introspected, so a revocation takes up to five minutes to reach the resource; a dynamically
  registered client's name is unverified, hence the warning.

## D46 — Structured project period

A project's period was a free text per language (`periodLabel`), typed twice and free to drift between
French and English. The owner chose « Période structurée »: one value, from which the service writes
both labels.

- **Value**: `period: { start: { year, month }, end: { year, month } | null }` in the admin contract,
  required. Years run from 1990 to 2100, as for the timeline; `month` is 1 to 12 or `null` for the
  whole year, and the two bounds may differ in precision; `end: null` means ongoing. The end may not
  precede the start: by year, then by month when both bounds have one. The domain value is
  `ProjectPeriod` (`values/project-period`), distinct from the timeline `Period`, which requires
  months. A period has no text, so `missingFor` no longer reports it and it never blocks a publication.
- **Label**: the snapshot keeps `periodLabel` (one text per locale), so the public site and the
  snapshot contract do not change. The content presenter writes it with `projectPeriodLabel`
  (adapters-in, presentation): « 2023 – 2026 » or « 2023 » for whole years, « Mars – avril 2023 » /
  « March – April 2023 » for months of one year, « Septembre 2023 – juin 2026 » across years,
  « Mars 2023 » for one month, « Depuis juillet 2026 » / « Since July 2026 » and « Depuis 2023 » while
  ongoing; an en dash between spaces, the typographic mark of a range (2026-12-22), the first letter
  capitalized, French months in lower case. In one year, a whole-year bound beside a month reads as January
  or December.
- **Migration**: 0010 adds a nullable `period` jsonb column, 0011 (custom) writes it from the French
  label, 0012 makes it required and drops `period_label`. The conversion reads the label case- and
  accent-insensitively, splits it on a dash, and takes from each side its first four-digit year and
  French month name; a start without a year borrows the end's (the year before when its month comes
  later), a label without an end is a single month or year, « Depuis » or an end reading
  « aujourd'hui », « présent » or « en cours » makes it ongoing, years are clamped to the range and
  reversed bounds swapped. A label without any year becomes ongoing from the current year, its month
  kept: its public label then changes, so such a project needs a look after the migration. 0011 only
  writes rows without a period and does nothing once the label column is gone, so it can be replayed.
  It queues no site rebuild: the labels it can parse keep their meaning.
- **Editor**: « Période » leaves the localized fields for the properties panel's « Réglages », a
  required `ui-period-picker` with `precision="flexible"` (months or years), bounded from January 1990
  to December five years ahead; the API's `period.*` errors show under the picker.

## D47 — SEO dashboard

The owner wants one administration page to follow the site's search presence: Google Search Console,
Google Analytics 4, the Core Web Vitals and an internal audit of the content. This decision covers the
API; D51 covers the page, whose overview tab is built from the same response, without another endpoint or
another request to Google.

- **Endpoint**: `GET /api/content/admin/seo/dashboard?range=7d|28d|90d|365d` (`@AdminOnly`, `no-store`,
  `28d` by default, `SeoDashboardDtoSchema`) answers the range, the refresh state and four sections. Each
  Google section has a `status`: `not-configured` with the environment variables still to set
  (`missing`), `pending` before its first refresh, `ok` with `fetchedAt` and its report, or `error` with
  the failure of the last attempt (`attemptedAt`, a stable `code` and an English message that never
  carries a token or a key) and the report fetched before it, if any. A read never calls Google.
- **Sources**: ports in the content application, adapters in `adapters-out/src/lib/seo`. Search Console
  `searchAnalytics.query` (web search, final data): totals of the window and of the period before, a
  daily series with zeros for days without data, the top 20 queries and pages by clicks and the figures
  per device. GA4 Data API `runReport`: active users, sessions, views, engagement rate and engagement
  time per active user for both periods, a daily series, the top 20 pages, sessions by default channel
  group and the top 10 countries. PageSpeed Insights v5 `runPagespeed` (performance category) for each
  key URL on mobile and desktop: CrUX field LCP, INP and CLS (75th percentile and category, `url` or
  `origin` scope, `null` without data) and the Lighthouse score with lab LCP, CLS and TBT. Windows end
  three days back for Search Console (its final figures arrive two to three days late) and one day back
  for GA4. The adapters use plain `fetch` (30 s per request, 90 s per PageSpeed run);
  `google-auth-library` (pinned 11.3.1) only signs the service account assertion and caches the access
  token (`webmasters.readonly`, `analytics.readonly`); the large `googleapis` package is not used. A
  reader sends the six requests of a window concurrently and the ranges one after the other, within
  GA4's ten concurrent requests per property.
- **Configuration** (content-service, every source optional): `SEO_GOOGLE_CREDENTIALS_PATH`, a Docker
  secret file read by the token adapter on the first refresh only, never at startup, so a missing or
  empty file only fails the Google sections; `SEO_SEARCH_CONSOLE_PROPERTY` (`sc-domain:…` or a URL
  prefix); `SEO_GA4_PROPERTY_ID` (numeric); `SEO_PAGESPEED_API_KEY` (from the secret
  `SEO_PAGESPEED_API_KEY_FILE`); `SEO_WEB_VITALS_URLS` (comma-separated `https` URLs, by default the
  French and English home pages and the first published project, featured ones first) and
  `SEO_SITE_ORIGIN`.
- **Cache**: migration `0013_seo_dashboard` adds `content.seo_reports`, one row per source and range
  (`all` for the Web Vitals) with the last report as jsonb, its time, the last failure and the time of
  the last attempt, and the singleton `content.seo_refresh` (start and end of the last refresh). A
  failure keeps the report fetched before it. A refresh is claimed by one conditional upsert that only
  succeeds when no refresh started in the last 10 minutes, which serializes the daily job and the manual
  requests, several instances included.
- **Refresh**: `SeoDashboardJobs` runs daily at 05:30 server time. `POST
/api/content/admin/seo/dashboard/refresh` (`@AdminOnly`) answers 202 `{ startedAt, nextAllowedAt }`
  and runs in the background, since Google takes longer than the edge's 30-second proxy timeout; the
  page polls the dashboard until `refresh.running` is false. Within 10 minutes of the previous start it
  answers 429 `content.seo-refresh-too-soon` with `Retry-After` (an HTTP date) and the same time in
  `details[0]`. A failed source is stored, logged by code only, and never stops the others.
- **Audit** (domain `auditArticleSeo`, computed on every read): for each published project and locale,
  the search title and description the page emits (custom, or the D42 fallbacks) measured against 30 to
  70 and 70 to 170 characters (`search-title-*`, `search-description-*`: `missing` is info, `too-short`
  and `too-long` warnings), the keywords (`keywords-missing`: info when the technologies stand in, a
  warning without any), the cover (`cover-missing` warning, `cover-alt-missing` error), figures without
  alternative text (`image-alt-missing` error, with their count) and untranslated English fields
  (`translation-missing` error); then the sitemap the next build writes (static pages and published
  projects, one `<url>` per locale, as `generate-seo-files.mjs`) and the totals per severity.
- **Edge and privacy**: nothing public changes in Nginx (the API is under `/api/content/admin/`);
  content-service reaches Google over HTTPS through the `proxy` network. The cache holds aggregated
  reports only, no personal data.

## D48 — Audience measurement and consent

GA4 now measures the public site, so the site asks for consent first (GDPR, CNIL guidelines and
recommendation of September 2020).

- **Setting**: the measurement id is a public build-time value,
  `apps/web/src/environments/audience-measurement.ts`, passed to `provideWebShell`. Empty or not a
  `G-…` id, the site shows no banner and no « Gérer les cookies », and no Google code runs.
- **Placement**: the consent service, the GA4 loader and the banner live in the web shell
  (`src/lib/consent`, `src/lib/google-analytics`, `layout/site-layout/components/consent-banner`): like
  the theme, they are site-wide chrome and browser infrastructure that belong to no context and are
  mounted by the public layout; a new library would need its own scope for a single purpose. The legal
  feature, which renders the privacy policy, declares a `COOKIE_PREFERENCES` port that the shell binds to
  the consent service on the legal routes (the D44 pattern): the privacy page offers « Gérer les
  cookies » without reading the shell.
- **Choice**: the first-party `localStorage` key `cookie-consent` holds `{ version: 1, analytics,
decidedAt }` and is never sent to a server. A record six calendar months old (or of another version) is
  removed and asked again, and the `_ga*` cookies an expired acceptance left are deleted. It is read
  after hydration only, so every visitor gets the same prerendered HTML. Without a choice nothing is
  measured, and the banner stays.
- **Banner**: an `@defer (when consent.active())` block of the site layout, without placeholder and
  placed first after the skip link: it renders nothing on the server and is only loaded (a lazy chunk of
  about 8 kB, plus the catalogue dialog and switch) when a choice is needed or « Gérer les cookies » is
  used. A fixed, non-modal region labelled « Cookies » (no layout shift): a short text, the privacy policy
  link, « Tout refuser » and « Tout accepter » with the same variant and size, and « Personnaliser »,
  which opens a modal `ui` dialog (focus trapped, then restored) with one purpose, « Mesure d'audience
  (Google Analytics) », off unless accepted. Above it, « Cookies essentiels » (owner request, 2026-12-24) is a switch that is on and
  disabled: it names everything that the public site keeps in the browser of a visitor (`theme`, `display`, `cookie-consent`, and
  `place` for the time of the tab), none of which needs a consent nor leaves the device. A new entry is added to that list. When a choice removes the control that had focus, focus
  moves to `main#content` (`tabindex="-1"`). The banner is opaque and enters by its position only, sliding up
  from the bottom edge: a fade left its muted text at 1.3 to 3.2:1 while it ran, below the 4.5:1 of AA.
  Reduced motion shows it in place. Withdrawal: « Gérer les cookies » in the footer, in the
  error pages' band and on the privacy page.
- **GA4**: nothing of Google exists before consent. On acceptance the bundle queues the Consent Mode v2
  defaults (`ad_storage`, `ad_user_data`, `ad_personalization` and `analytics_storage` denied), grants
  `analytics_storage` alone, configures the property (`send_page_view: false`, `cookie_expires` 13 months
  of 30 days, `cookie_update: false` so that visits do not extend it, no Google signals or ad
  personalization) and appends `https://www.googletagmanager.com/gtag/js?id=…` as a script element: no
  inline script. Page views follow router navigations, after the render that writes the title, with the
  browser location (the `/en` prefix included), once per path and query (an anchor is not a view), never
  under the administration, in either language, where a loaded tag is silenced (`ga-disable-<id>`): a visitor who had
  accepted, then opened the admin from the site, was counted there. On withdrawal: `analytics_storage` denied, `ga-disable-<id>` set, `_ga*` cookies expired
  on the host and its parent domains. The web stream's enhanced measurement « Page changes based on
  browser history events » must be off, or SPA views count twice.
- **CSP** (both Nginx copies, D20): `script-src` gains `https://www.googletagmanager.com`; `img-src` and
  `connect-src` gain `https://*.google-analytics.com https://*.analytics.google.com
https://*.googletagmanager.com`. Nothing else, and still no `'unsafe-inline'` script.
- **Privacy policy**: the seed's policy has a « Cookies et mesure d'audience » section (purpose,
  consent, 13-month cookies, 14-month retention, transfer to Google LLC under the EU–US Data Privacy
  Framework, withdrawal). The live document is owner content, updated from the « Légal » page: no data
  migration overrides it.
- **Browser tests** (D25 revision): the standalone suite runs on `web:build:e2e` (target
  `web:e2e-site`, written to `dist/apps/web-e2e-site`), the production configuration with
  `audience-measurement.e2e.ts` (placeholder id `G-E2ETEST000`), so the banner and the loader are
  exercised whatever the committed id; Playwright answers every Google host itself. Every spec starts
  with a stored refusal (`storageState`, `playwright.config.mts`); `consent.spec.ts` starts empty. The
  production build is still built and budget-checked by `web:build`.
- **Budget** (D31): with the consent service and the loader in the initial bundle and the banner lazy,
  the initial total measured on 2026-11-04 is 670.99 kB raw (169.19 kB transferred), under the 700 kB
  warning.

## D49 — Content MCP resource

content-service serves `/api/content/mcp` through the official TypeScript MCP SDK v1 Streamable HTTP
transport in stateless JSON response mode. Each request has its own server and transport; there is no
shared authenticated session, SSE stream, background subscription or token forwarding. The optional
`ContentModule.register({ mcp })` configuration installs the resource, and the service app supplies its
issuer and JWKS from `AUTH_ISSUER` and `AUTH_JWKS_URL`. Its resource is that issuer's origin followed by
`/api/content/mcp`, matching identity-service's default resource (D45).

- **Discovery and authorization**: the public RFC 9728 document names that resource and the D45
  authorization server. Every transport request verifies a resource token. Initial authentication
  requires `content:read`; write, publish and delete scopes imply reading. Each tool call checks its
  own required scopes before execution, with HTTP 403 and the OAuth `insufficient_scope` challenge
  for a missing permission. Invalid origins are refused against the configured resource origin.
- **Tools**: `list_articles`, `get_article`, `create_article`, `revise_article`, `publish_article`, `unpublish_article`,
  `list_timeline`, `get_timeline_entry`, `create_timeline_entry`, `revise_timeline_entry`,
  `reorder_timeline`, `delete_timeline_entry`, `get_profile`, `revise_profile`, `get_legal_document`
  and `revise_legal_document`. Queries need reading; article creation needs writing only, since a new article is a draft whose
  slug derives from its French title. Revisions need writing and, when the article is already published,
  publishing as well. They preserve its publication state and become visible to SSR. Publication and
  unpublication need publishing. Timeline, profile and legal
  edits need both writing and publishing, since those existing use cases immediately change public content. Timeline deletion
  needs both deleting and publishing. No contact inbox, SEO provider or arbitrary network/file
  access is exposed; images are added through `upload_media` only (revision below).
- **Revision (2026-12-24, D61)**: `get_site_settings` and `get_skills` need reading; `revise_site_settings`
  and `revise_skills` need both writing and publishing, as the profile does.
- **Revision (2026-12-24, D62)**: `reorder_articles` needs writing and publishing, `duplicate_article` writing only and
  `delete_article` deleting and publishing, as their FAQ and timeline counterparts.
- **Revision (2026-11-06, D54)**: rich documents are read and written as Markdown and images are uploaded
  through `upload_media`; see D54.
- **Consistency**: tool inputs reuse the existing content contracts, presenters and application use
  cases. Revisions, publication, unpublication, deletion and reordering require `expectedVersion`;
  stale versions fail without overwriting newer changes. Existing transactional outbox behavior stays
  responsible for site rebuild requests. Draft-only write permission is bound to the exact version
  observed during authorization, so guessing a future version cannot bypass publication consent during
  a concurrent publication. Tool descriptions identify immediately public mutations.
- **Errors and edge**: protocol errors remain JSON-RPC; known application failures become safe tool
  errors and unexpected failures are redacted. Nginx gives the exact MCP endpoint the same 1100 kB
  ceiling as rich project/legal administration, above the service's 1 MB JSON ceiling. Stateless JSON
  responses use the ordinary proxy configuration. Revision (2026-11-06, owner request: agents hit 429s
  during bulk work): the endpoint and its discovery documents have their own budget per address (`mcp`
  zone, 30 requests per second, 300 at once; `mcp_conn`, 64 in flight) instead of the admin API's 20 per
  second, 20 at once and 20 in flight, through `proxy-base.conf` (forwarding without the API's
  concurrency limit). Every call still needs a valid token; the 1 MB body is parsed before the token is
  checked, so the wider budget also widens what an unauthenticated address can make the service parse. The service's authored production manifest includes
  the SDK. Its prune target finalizes the generated lockfile with npm, preserving a valid nested
  dependency layout for the SDK's Express version before the image's strict `npm ci` installation.
- **Client access**: clients register and obtain consent through D45. The owner can revoke them from
  Security / Connected applications; refreshes stop immediately and issued access tokens expire in
  five minutes. MCP availability does not grant permission for an assistant to publish content.

## D50 — Content publication without rebuilds or manual groups

Public content edits remain independent, versioned writes. Their revision changes in the same
transaction, and the next SSR request reads the published data. No content mutation dispatches a GitHub
workflow or creates a site rebuild request. Project drafts retain their explicit project-level
publication action; the extra workflow for starting and publishing a group is removed.

Any frozen batch left by the former workflow is released automatically before serving content, with a
fresh grace period for retained media. No manual action is required to recover those edits. Historical
tables can remain for a compatible database upgrade, but they do not drive a background build worker.

## D51 — Dashboard overview, source tabs and chart forms

The « Tableau de bord » opens on an overview, then gives one tab to each source (Search Console, Audience,
Core Web Vitals, Audit SEO). The triggers are in the page header and the tab is kept in `?onglet=` (the
overview without a parameter, the history entry replaced). The window toggle and « Actualiser » are in the
header too, the collection date in its meta line, and a source whose collection failed marks its tab with
a dot. There is no side panel nor details sheet: it repeated what the header and the tabs already say.

- **Overview** (2026-12-22, owner request): five reports side by side answered no question first. Four figures
  (visitors, page views, clicks, average position) stand in one row of cards above the single chart, which the pressed
  one chooses. Then « À traiter » lists at most five things to act on, errors before warnings (a source that failed
  or waits for its configuration, and the audit, one row per article and problem, without its information
  notes), each a link to the place that fixes it, followed by the most viewed pages, the Google searches, the
  buttons that add to the site and the state of each source.
- **Readable names**: a page is listed by its name on the site instead of its path, the addresses of one
  page in one language merged, the English one marked « (anglais) »; an unknown path stays as it is. A
  missing value is said in words, and so is a change of position (« 1,3 place gagnée »): a smaller
  position is better, which an arrow would show the wrong way round.
- **Source tabs**: each report is a bordered card (D36), 16 px apart; the figures of the tab come first, one card each,
  then its main chart if it has one; the tables have no frame of their own. A source to configure, or waiting for
  its first collection, fills its tab. Search Console keeps 16 months, so the previous year the one-year window
  compares with is only partly covered.

The chart form follows the data: daily clicks as columns in their tab, the chosen count of the overview and a
continuous measure as an area or a line, three counts of one unit on one line chart, the average position as an
inverted line, queries placed by position and CTR as a scatter, category shares and per-article severities as
stacked bars, two scores of one scale as dumbbells, sessions by weekday and week as a heatmap, ranked shares and
the split by device as bar lists. Never two y scales on one chart.

Series colours are the tokens `chart-1` to `chart-3` (ink, cyan, pink; `chart-1` was violet until D59 took the
hue away from what has nothing to tell apart, and is 2:1 or more away from the two others in luminance),
assigned in that fixed order and following the entity (a device keeps its tone). A single series over time and a
scatter take `brand`, the hue of the site, while ranked bars stay neutral; status colours only where the mark is
a verdict, always with a legend. The bars of a ranked list are quiet: a neutral fill behind the text, since the
name and the figure carry the reading. The heat ramp is four steps of `chart-1` over the surface (46, 60, 75, 90
%), spread between the smallest and the largest value shown, the faintest still 2:1 against it. Every chart
keeps a visually hidden table view and a keyboard or printed reading of each value.

## D52 — Demonstration SEO data in development

Without a Google account, the local dashboard would only show « non configuré ». With
`SEO_DEMO_DATA=true` (development only: `docker/compose.dev.yml`, `.env.example`), the composition gives
each unconfigured source a stand-in reader of `@vfortin/content-adapters-out` (`DemoSearchConsoleReader`,
`DemoAnalyticsReader`, `DemoWebVitalsReader`). They implement the same ports and go through the same
refresh, cache and presenter as Google's, so every chart and table renders; their figures are
deterministic per window (seeded by its dates), follow the weekday and stay internally consistent
(totals equal the days, shares add up, categories follow Google's thresholds).

The setup marks such a source `demo` and the dashboard DTO carries `demo: true`; the dashboard shows the
figures like real ones, without a notice (the owner asked for none). A configured source always keeps
its Google adapter; production never sets the flag.

Superseded by D55 (2026-11-06): the stand-in readers no longer serve the dashboard live; the same
generators run once as fixtures that store their reports in the cache.

## D53 — Technology catalogue and deferred logos

The technology tags of projects, the timeline and the skills come from a catalogue of 280 canonical keys
(`libs/frontend/content/ui/src/lib/tech/constants/techs.constants.ts`, labels only), 99 aliases mapped
to them (`tech-aliases.constants.ts`: `postgres`, `node.js`, `c#`, `k8s`…) and a drawing for each key
(`tech-logos.constants.ts`) from the `@ng-icons` packs only (owner's rule): Simple Icons, Bootstrap
Icons for the brands Simple Icons removed (AWS, Azure, OpenAI, Slack, Windows), Material File Icons for
Playwright, PHPUnit and Twig, and a Lucide symbol where no pack draws the brand (SQL, OAuth, API Platform,
Riverpod, BLoC, CI/CD: `TECHS_WITHOUT_LOGO`, which gives the first five no key on the pad).
`techKey` canonicalizes a typed name; the admin project and timeline forms store the canonical key, and
the display resolves aliases for keys already stored. Unknown keys keep their text; in the columns of
« Ce que je fais » a plain symbol stands before them, so that no row has a hole (revision of 2026-12-24).

- **Bundle**: the logos weigh about 415 kB, 160 kB gzip, more than the initial budget allows (D31).
  They are imported only by `TechLogoComponent`, rendered inside `@defer (on immediate; hydrate never)`
  of `TechIconComponent`. Bundlers split by module, not by export: since Simple Icons is one module,
  any eager import of it would pull every used logo into the initial chunks: only deferred code imports
  `@ng-icons/simple-icons`. The icons of the profile links are few and on every page, so `ui-profile-icon`
  takes them from `@ng-icons/bootstrap-icons` in the first files and draws the Malt mark itself (D31,
  revision of 2026-12-22).
- **Loading**: server-rendered pages keep the drawings from the HTML and never load the chunk
  (`hydrate never`: static, decorative); a view rendered in the browser (client navigation) loads it
  once (`on immediate`; `on idle` never fired on a page whose canvas animates continuously).
- **Hydration**: this only holds because hydration runs. Without `withI18nSupport()`, Angular skipped
  hydration of every component holding an i18n block, the site layout included, so every page was
  re-rendered in the browser and incremental hydration (D16, D22) applied to nothing.
  `provideClientHydration(withEventReplay(), withIncrementalHydration(), withI18nSupport())` restores
  it; the inline event replay scripts it brings are allowed by the D20 nonce revision.

## D54 — MCP rich documents in Markdown, images by URL or bytes

The owner wants the AI to understand and use the whole article editor through MCP, images included
(2026-11-06). The editor JSON Schema the tools exposed (88 kB for `revise_project`, inlined three
times, without semantics) cost tokens and invited invalid documents.

- **Markdown**: in the MCP tools, `article.fr/en` of projects and `body.fr/en` of legal documents are
  written as Markdown, a CommonMark subset (`markdown-it` 15.0.3, without HTML, tables, strikethrough
  or linkify) that names every editor construct: `##`/`###` headings, bold, italic, inline code, https
  and mailto links, hard breaks, bullet and ordered lists (any start, three levels), blockquotes,
  fenced code with the D40 languages, rules, and figures `![alt](media:<id> "caption")`
  (`libs/backend/content/adapters-in/src/lib/mcp/article-markdown`). Its description
  (`ARTICLE_MARKDOWN_GUIDE`) is in the tool schemas and the server instructions; `revise_project`'s
  schema fell under 20 kB. Constructs the editor cannot hold are refused with their line (other
  heading levels, external image URLs, an image inside text, several paragraphs in a list item, inline
  code with another mark). The converted document is then checked against the administrator
  contract, so the MCP accepts exactly what the API accepts.
- **Exact reads**: a read returns Markdown only when reading that Markdown back gives the same
  document (`exactMarkdown`; empty paragraphs aside, they are not kept); otherwise the editor JSON,
  which the tools also accept. An AI rewriting the text therefore loses nothing it did not change.
- **Contract = editor**: the editor's list item holds one paragraph then nested lists only, and its
  code mark excludes the others (Tiptap); the contract accepted more, and Tiptap loads JSON without
  checking it, so such a document would open in an invalid state. `EditableArticleDocumentSchema`
  now has the editor's rules (list items as tuples, code alone), and so do the domain types.
- **Images**: `upload_media` takes a public `https` URL (downloaded by content-service through
  `HttpsFetcher`, `@vfortin/backend-http`: port 443, every resolved address public, at most three
  redirects each checked again, 10 MiB, 15 seconds) or base64 bytes within the endpoint's 1 MB JSON
  body (about 740 kB of image). Both go through `UploadMedia` (re-encoding, deduplication, unlinked
  until referenced, purged after seven days, D40) and return the id for `cover.media`, a figure or the `logo` of a timeline entry. The
  address policy and the guarded transport moved from identity to `@vfortin/backend-http`, shared by
  identity's metadata fetcher (D45, unchanged behaviour) and the image download.

## D55 — Development fixtures through the services' APIs

The owner wants local data loaded as backend fixtures rather than figures made up while serving
(2026-11-06). Each service CLI has a `fixtures` command, refused unless `FIXTURES_ALLOWED=true`, which
only `docker/compose.dev.yml` sets on its `fixtures` profile jobs (`identity-fixtures`,
`content-fixtures`, `contact-fixtures`); the production stack has neither the jobs nor the flag.

- **identity**: `loadIdentityFixtures` creates `admin@localhost.test` with the published test
  password of `IDENTITY_FIXTURE_ADMIN`, or resets that account (password, no second factor, no lock).
- **content**: `loadContentFixtures` loads the seed content (it replaces the current content), then
  runs one `RefreshSeoDashboard` whose sources are the D52 generators (`Fixture*Reader`), so the
  reports reach the cache through the production refresh and store; the ten-minute guard is lifted
  for that run. With `SEO_FIXTURES=true`, an unconfigured source is `{ fixtures: true }`: no reader,
  the dashboard shows the cached reports (`demo: true` in the DTO) and a refresh keeps them.
- **contact**: `loadContactFixtures` writes six inbox messages (every subject, both languages, every
  status), dated from the loading time, without notification job; existing ones are reset.

Every run resets the fixture data only and leaves other rows in place (the content seed aside).

## D56 — Public maintenance mode

The owner switches the public site into maintenance from « Maintenance » in the admin
(`/admin/maintenance`, 2026-11-20). The setting is a singleton row of the content context
(`content.maintenance`: `enabled`, a message per locale of at most 500 characters, English falling back
on French, an optimistic version), read and revised through `GET`/`PUT /api/content/admin/maintenance`
with `If-Match` (428/412), and by the MCP tools `get_maintenance` / `set_maintenance`. The seed switches
it off.

- **Not published content**: a revision advances no content revision and no publication batch holds it;
  the public snapshot reads the row live in its read transaction (`ContentRepository.loadMaintenance`,
  outside the revision cache of `GetPublishedContent` and of a frozen batch).
- **Read where the SSR already reads**: the snapshot carries `maintenance: { enabled, message }` per
  locale (defaulted to off, so an older snapshot parses) rather than a second public endpoint: the SSR
  fetches the snapshot once per request anyway, validates it and hands it to the browser through
  TransferState, so the server and the hydrating client match the same route.
- **Routing**: `APP_ROUTES` declares a `**` route with `maintenanceGuard` (`canMatch`) after the admin
  area and before the site layout. While enabled every public URL renders `MaintenancePageComponent`
  (mark and name of the site, heading, message or default line, the public e-mail) without the menu nor the footer,
  answered 503 with `Retry-After: 3600` and `X-Robots-Tag: noindex`; the admin area never reaches the route. An
  unreadable snapshot leaves the site routes to answer as before.
- **Links** (owner request, 2026-12-24): the page looks like an error page (D59), with the links of the profile on the
  keys of the keyboard instead of a code (`app-link-keys`), each one named under its key. The e-mail is down, in the
  middle, and lights the others; the light goes to the key under the pointer or that has the focus. The keys only come
  with another link than the e-mail, which is already in the text. « Maintenance » names the pages that hold the rest of
  the screen: « Informations » (e-mail, links) and « Site » (title, D61).
- **Administrator preview** (2026-11-22, owner request): the admin layout marks its browser in local
  storage (`portfolio.admin.present`, value `1`, no credential) once signed in and removes the mark on
  logout. The server still renders the maintenance screen (503) for every request; after hydration the
  screen asks `MaintenancePreviewService` whether the browser is marked and, if so, reloads the route,
  which `maintenanceGuard` now lets through to the site. The site layout then shows a status banner above
  the header (« Mode maintenance actif », with a link to `/admin/maintenance`). The mark is no security
  boundary: forging it only reveals pages the maintenance hides from view, never admin data; an expired
  session keeps the mark until the next logout.

## D57 — MP4 videos in article figures

Project articles show short demonstrations as videos hosted with the other media, never through a
third-party player (no cookies, no consent, no CSP exception).

- **One figure node**: a figure references an image or a video; the media decides. Alternative text,
  caption, the media references of a project, the purge and the MCP Markdown (`![alt](media:<id>)`)
  stay the same for both. A cover and its phone capture must be images (`content.cover-not-image`, 422), and so must the logo of a timeline entry (same code, details
  `['logo']`).
- **Upload**: the same endpoint accepts an MP4 up to 50 MiB (images stay at 10 MiB; Nginx allows 51m and streams the body to the service, `proxy_request_buffering off`, since its 32 MiB `/var/cache/nginx` tmpfs could not hold a large video).
  `Mp4VideoProbe` reads the `ftyp` box (AVIF and HEIF brands remain images) and the track header of
  the first video track for the display size, rotation applied; the file is kept as sent, without
  transcoding, so the owner compresses it beforehand. The `media.kind` column (migration
  `0018_media_kind`) defaults existing rows to `image`.
- **Serving**: `/media/<uuid>.mp4` is served by Nginx like the WebP files (immutable, byte ranges);
  the e2e preview server mirrors it.
- **Playback**: the public figure is a `<video>`, muted, looped, `playsinline` and
  `preload="metadata"`, sized by its width and height and labelled by the alternative text. It never
  plays on its own. WebM, posters and remote video import are out of scope.
- **Player** (owner review, 2026-12-24): `content-article-video` replaces the controls of the browser once the
  scripts run; without them the browser keeps its own. At rest it shows one frame and a plain round button,
  the primary one of the catalogue (the owner refused a key there, 2026-12-25); then a bar with play, the line of time, the sound of a
  video that has one and the full screen, dark in both themes since it stands on the picture. The bar leaves a
  playing video alone under a still pointer, never while it is paused or while the keyboard is on it. K, M, F,
  the space bar and the arrows (5 s) act only while the focus is in the player (WCAG 2.1.4). A finger on the
  playing picture first brings the bar back. The address is on a `<source>`: hydration writes it again, which on
  the `<video>` would load it a second time and stop a reader who had started it. The volume has a slider beside
  the button of the sound (owner request, 2026-12-24): down while the sound is off, it brings the sound as it
  goes up, and the button gives back the last volume at which the reader stayed for a second. It is absent where
  only the device changes the volume (an iPhone). Speed and picture-in-picture stay with the browser: a
  demonstration of a minute does not need them. A file that does not load leaves a sentence and its link.

## D58 — Editorial articles and public collections

Articles share the same versioned publication lifecycle, rich document editor, media and SEO
settings. `/admin/articles` is the single administration entry point, backed by `/api/content/admin/articles`.
The article API and MCP tools access the full collection. The legacy project routes preserve access
for existing links and clients.

An article has one category and up to twenty-four tags, including technologies. A term stores a stable
key and a localized label. Older technology keys appear as tags, with explicit tag labels taking
precedence. Saving through the article editor stores the selected terms as tags.
Articles that share a key appear together when the list is filtered. Publication requires a category
and complete translations of its label and all tag labels. A draft can be saved while those fields
are being completed.

The localized category with key `projects` identifies case studies. Existing projects without
taxonomy inherit that category. The public snapshot retains its `projects` and `articles` fields
and partitions articles by category at the same content revision. The home page shows at most four
case studies. The public catalogue at `/articles` includes all articles and its filters are
shareable URL parameters.
All public details use `/articles/:slug` and appear under that path in the runtime sitemap by locale.
Existing `/projects` URLs permanently redirect to the filtered catalogue or the corresponding detail.

## D59 — A plain portfolio, one picture per project

Owner request (2026-12-22), after two refused directions: a portfolio a recruiter or a client reads at a
glance, airy, in the neutral colours and the logic of Linear and shadcn. The mockup "One page v2" no longer
rules the public pages; the plain-page rules (one hierarchy, factual copy, left-aligned text) and the
progressive enhancement of D32 still do.

- **Palette**: `surface`, text, borders and `fill` are neutral greys in both themes. This replaces the tinted
  values of D41. A hue must say something (owner review, 2026-12-23: « il y a encore des couleurs parasites »,
  the blue border of a focused field first). It is left to the keys of the hero, the logo, the lines of the
  journey and the light of a tile under the pointer, the link under the pointer in « Ce que je fais », the mark
  of a question under the pointer or open, the drawing of « À propos », the icons of its facts, and in an
  article the bullets of the lists and the mark of the section being read in its contents and the lit key of an
  error page, and in the administration the checked marks, the dots of the filters and of the selection bar, the
  unread messages, the curves of the dashboard and the pressed tools of the editor (these in the hue of the key
  left down, or in the colours of the brand), the statuses `success`, `warning` and `danger`, the second and
  third series of a chart, and the code of the articles. Focus and selection take the ink (`accent` is `fg`), a
  focused field has an ink border (`border-accent/80`, stronger than the one under the pointer) and its faint
  halo; `info` is neutral, its icon telling it apart; a single series of the dashboard takes the hue of the site
  (D51); the star of a required field is `fg-faint`, red being kept for an error; a language is named, without
  its flag. The colours that a browser adds follow: a field it fills, the selected text, the caret and the flash
  of a tap.
- **Home** (owner review, 2026-12-22): the owner asked for the sections a developer's portfolio should have,
  without excess. The page reads: trade, name and main technologies, the projects, « Ce que je fais », « À
  propos », the journey, the first questions, the contact; the owner may order and hide the sections between the first and the
  last one (D61). Every section has a visible title of the same size
  and 192 px above it (128 px on a phone, `pt-section`: the owner found 144 px too small, 2026-12-23); a link to a section
  stops at its title, not at that room (`--section-anchor`). A section without content does not render and leaves the menus
  (`SiteSectionsService`); without a project, the button of the hero leaves with it, and when the owner hides the projects
  it leads to their list.
- **Hero** (`content-tech-stage`, owner review, 2026-12-23): the first screen was too quiet (« pas assez
  marquant »). It is now a dark room in both themes, lit from below, where the title, the introduction and the
  buttons stand beside a pad of large black keys that rises behind the edge of the page. With the header it fills the
  window (owner review, 2026-12-23; it used to stop 100 px short, to show the title of the projects), so a scroll indicator stands at
  its foot, on the axis of the window (owner request, same day): a link to the next section, a thin outline without a fill (a dark one was refused as
  heavy), whose white dot stops with the pad. Where the pad stands below the words (under 1000 px) there is none: it hid the logo of a key (owner review, 2026-12-24), and
  the pad already runs under the edge of the window. It sticks to the foot of a window shorter than the hero, and its outline has a contrast of 3:1 on every light but the white one of Symfony. The height is in `svh`: with `dvh`
  it would change its height while the bars of a phone fold. Words that need more room make it taller. Each key carries the logo
  of a technology of the content (`padKeys`). One is down from the start, drawn at random at each load of the site among the main technologies that have a hue of their own
  (it was always the first one until the owner asked for this, 2026-12-23):
  it is lit in its hue (`TECH_HUES`) and the room takes this colour. A click or a tap puts another one down in its place, and the
  pointer over a key, or over a name of the list, holds it down for a while. The same key again comes back up: the main
  technologies then go down in turn, from the next one, until the reader leaves one down. They first did so from the
  start; the owner wants it only once the key is let go (2026-12-23). The key left down lends its hue to what is coloured on the
  site, the logo, the icon in the tab of the browser, the lines of the journey, the light of a tile under the pointer, the link under the pointer in « Ce que je fais », the mark of a question under the pointer or open, the drawing of « À propos », the icons of its facts, and in an article the bullets of the lists and the mark of the section being read in its contents (`SiteTintService`, `--brand*`), from page
  to page until the site is loaded again; the server draws the first one and names it in `data-tint`, where the browser reads it so
  that both show the same, and the site always has a colour (owner review, 2026-12-24): without a key left down it follows those that the pad puts down in turn, but a neutral one, and a page opened first without a pad, an error or the admin area, draws its own. The lightness of a lent hue is bounded
  in each theme to stand 3:1 or more from the page, and a neutral technology lends the ink. Each name is a button that says whether its key is
  down, so the keyboard does the same without the drawing. The logos are printed flat: they were first cut into the keys, with walls that
  looked blurred to the owner. The pad
  is drawn in WebGL 2 by `KeyPad`, a framework-free engine without a dependency, loaded after the page: the
  server renders the words, the light and the logos that the engine prints, so a browser without WebGL keeps a
  complete first screen, and the 400 kB catalogue of logos is never loaded for it. The camera sways a little; it stops, like the keys, off screen and with less
  motion (D60, in place of its pause button), where the pad is a picture that still answers.
- **Projects are not decoration** (owner review, 2026-12-22): a capture of a project shows in the projects and
  in the articles, nowhere else. The hero and the about drawing carry none, and the hero shows no mock application
  either (2026-12-23): the owner liked the staging of a lit object behind the edge of the page, but neither the
  project nor the drawn interface that a phone showed there.
- **Projects** (owner review, 2026-12-22): the owner asked for thumbnails in 16:9 or close to it, then for the
  look they had before, only reframed. The first project takes the whole column, the next ones stand by two,
  and a last one left alone is laid out like the first; one column on a phone. The tile of the first one filled
  the window (1200 × 675 px): the owner asked for two columns (2026-12-23), so its tile takes 8 parts of 13 and
  its texts stand beside it, with a larger title, once the cards stand by two (768 px). Every tile
  (`content-project-cover`, 20 px corners) is 16:9 at every width, where fixed heights used to crop a capture
  differently at each one. With the tile: the title and the platform on one line (one above the other beside a wide tile), the summary, at most four technologies; the
  role and the period are on the case study. « Tous les projets » shows only when a project is
  missing from the page: the list it opens holds nothing but projects.
- **Pictures**: a cover is laid on its tile as a window with a margin and a shadow, and leaves through the
  bottom edge; the edge-to-edge covers tried on the same day were refused. It is
  enlarged from its top left corner, where an interface has its name and its menu, and leaves through the
  right edge too, so that its text stays readable, at one scale on every tile of a desktop page. A portrait cover stands centred. The phone capture
  (`phone`, optional, D40) shows in front of a landscape cover on a card of the whole column, from a tile of 500 px. A
  project without a cover shows its lead, the first sentence in full ink.
- **Light of the tiles** (owner review, 2026-12-23): the owner asked for the colour of the key on the thumbnails, under the pointer
  only: at rest, and on a touch screen, a tile is neutral. `--brand` lights the tile from below, behind its picture. The centre of the
  glow is where the content leaves it visible: the left corner beside a landscape window, the middle otherwise. Under the words of a tile
  without a picture it is lower, so that the last line keeps 4.5:1 with every hue. Embers rise from it, behind the content too, so that a
  capture stays clean: CSS alone (`animate-ember`), not displayed at rest nor with reduced motion. The edge of the tile takes the colour
  as well, only beside the pointer (`--rim-x`, `--rim-y`): an edge lit all around was refused on the same day. It starts 96 px before the
  card, grows as the pointer comes near (`--rim`) and reaches 320 px, so that two neighbours light up when the pointer is between them;
  the glow and the embers wait for the hover. The ground of every tile has the grain of the first screen, behind the picture (`--grain`,
  owner request, 2026-12-24): at rest too, since a touch screen has no hover, and in the ink of the theme, so that it is as visible in
  the light theme and in the glow as in the dark room.
- **Tiles of the other sections** (`uiTile`, owner review, 2026-12-24): under the hero and the projects, « Ce que je fais », the
  questions and the contact were text and hairlines on the bare page, and seemed to come from another site. Each column of the first,
  the list of the questions (on their page too) and the contact form now stand on the ground of the project tiles: the raised surface,
  the grain, the 20 px corners and the light of the edge beside the pointer. The glow and the embers stay with the projects, since these
  tiles are not links. The titles, the statement and the address of the contact stay on the page. « À propos » and the journey keep
  the bare page: they have their keycaps and their drawing.
- **Motion**: hovers (with the embers of a project tile), the hero (its keys, the sway of its camera), the request of the about drawing
  (CSS alone; at rest off screen, a still picture with less motion), the ink that runs down the lines of the journey
  once (1.5 s, none with less motion), the motion of the pictures below, and the arrivals of the texts and of the sections (D60).
  No other canvas than the pad of the hero. The pixel planets, the
  ASCII planet, the glyph decorations, the journey scene and the section effects are deleted.
- **Motion of the pictures** (owner request after the featured work and the reel of lusion.co, 2026-12-24). A tile of
  `content-project-cover` moves like one of their featured works, from values measured on their site: when it comes into the
  window, from below or from above, it opens from 70 % of its size while its picture steps back, 5 % of the window nearer to the
  axis and turned by 2.9°, and settles in 1.4 s (`tile-motion`, `tile-frame`, `tile-outline`, `tile-picture`, in CSS); and as long as the page
  scrolls, the tiles that cross it flare away from the axis with its speed, their outer side hollowed (`bendTile`, one loop for the
  page that stops with it). All this happens once (owner request, 2026-12-24): a tile that has left the window stays open and flat,
  also when the reader comes back to its page from another one. A first version that leaned back in 3D once was refused: it was not the motion of the reference. The place
  of the tile stays still and is the only element that is measured. A picture or a video of an article arrives twisted and straightens
  with the scroll, once (`uiStraighten`): it never twists again when the reader scrolls back or comes back to the article. That is why a script follows it rather than a scroll timeline, which plays both ways. The texts, the code and the diagrams of
  an article, which are read, do not take part. The layout never moves, nothing waits hidden, and the picture is flat on
  paper, without scripts and with reduced motion.
- **Article header** (`content-article-header`, owner review, 2026-12-22): the picture stood on the whole
  column between the title and the facts, and the text started 1410 px down a 1440 px page. Of three
  mockups the owner chose one raised panel: the title, the lead and the site on the left, the pictures
  (`content-article-cover`) leaving through its right and bottom edges, then the facts and the technologies in
  one row, each technology after its logo as in the cards; the text starts at about 840 px. The panel stands on the ground
  of the other tiles (`uiTile`, owner request, 2026-12-24), without the hairline that it had: the grain, and the light
  of its edge beside the pointer. It is the exception to the 16:9 tiles: the capture is cut
  on purpose. Without a picture the lead takes its place. A title of more than 14 characters keeps the smaller
  size, to hold on two lines. The site is a button, « Voir le site », that also says its address to a screen
  reader. From 1024 px the second fact starts with the text of the article. Under 880 px the panel is stacked:
  the words, then the pictures.
- **Articles**: from 1024 px the contents list has a 220 px column where every title wraps in full, since a cut
  title names nothing. One bar marks the section being read and slides from one title to the next instead of
  appearing beside it (`content-article-contents`, owner review, 2026-12-24); it moves at once under reduced
  motion. Images, code blocks and diagrams share one hairline frame; a video takes the same one with the corners of a
  tile, without a light under the pointer (owner request, 2026-12-25, D57). A diagram rests on the raised surface with its nodes on the page
  surface (D40).
- **List of the articles** (`/articles`, owner review, 2026-12-24): from 1024 px its search and its filters stand in the same 220 px
  column on the left, in view while the list scrolls, every value with its number of articles. They were pills over the list, each
  with a menu, so that nobody saw what could be chosen. Under 1024 px « Filtrer » unfolds the same groups under it, with the
  number of the chosen ones. The number of results and « Réinitialiser » stay in view. The address holds the choice (D58).
- **Menu of a phone** (owner review, 2026-12-24): its foot is one block at the width of the menu: the e-mail and the profiles as buttons
  of the same height, the language and the theme as two inline choices, then the accessibility settings (D60).
- **Work** (« Ce que je fais », owner review, 2026-12-22 and 2026-12-24): one column (`content-skill-columns`) per kind
  of work: web interfaces, mobile applications, API and databases, tests and tooling. Each stands on a tile and
  reads from top to bottom: its name, one sentence, its technologies in a list, a project that carries them. The
  same parts start at the same height, so a recruiter compares at a glance. The columns stand two by two under 1100 px and one under the other on
  a phone. Everything is neutral at rest, and the logo or the arrow of the link under the pointer takes the colour of the site. The owner found
  the frame of four cells too plain, refused a drawing above each of them, since the layout itself had to change, then
  preferred these columns to large rows of which one was always lit (2026-12-24). The project carries at least half as many
  of these technologies as the one that uses the most (`skillProofs`), since a table of technologies says little to a
  client. The columns come from the groups of « Ce que je fais » in the administration (D61), or from the technologies of the projects when no skill is
  published (`technologyRows`).
- **About** (owner review, 2026-12-22): the statement, the text and the facts of the profile in one column,
  beside one drawing (`content-stack-layers`): an interface, its API and its database, three sheets that one
  request crosses, from a button to a row of the table. It says what fullstack means, without a frame. Its code loads 400 px
  before it is in sight (`content-about-drawing`), its box and its prerendered HTML being there from the start. What the request touches takes `--brand` (owner review, 2026-12-23): the button, the line, the tile of
  the API and the row; the rest, the logo of the API included, stays neutral. The interface is drawn; it was first the capture of a project. The labels of its
  layers, which stood around it, left at the owner's request: the text was scattered over the section. The
  drawing says its layers in its accessible name only, with the technologies of the skills. Without a technology
  for each layer the facts take its place. The drawing is animated (owner request, 2026-12-23): its sheets come apart the first
  time it is seen, then the request goes round in 6.8 s, down to the row and back up to the cards of the interface. The server draws it whole and still. The facts are
  what a recruiter looks for (`content-about-facts`, same request): the value first, its label under it, and an icon in `--brand` on a keycap, that is read in the label
  (`factIcon`), so the content has no field for it. The administration requires both texts (D36), so they cannot say that the section
  is not ready: the facts do, and the section exists only once one is filled. From 960 px « À propos », the
  questions and the contact share the same two columns (5 and 7 parts, 48 px apart).
- **Journey** (`content-timeline`, owner review, 2026-12-23): the graph of a git client, every text visible. The entry that
  ended last comes first; of those that overlap in time, the experiences are on the trunk, the trainings on a branch.
  Each logo (D40) is on a keycap like those of the hero, always the same square; an entry without one is a plain dot. Its technologies are
  named after their logos, like everywhere on the site (`content-tech-list`): they were the last ones in pills (owner request, 2026-12-24).
  A ring opens the trunk with « Aujourd’hui », which the owner may reword (D61), under the title of the section at every width (owner review, same day), and another closes it with the year of the first step, their words close to the ring: the
  owner preferred them to two keys, to git labels and to the contact button. The server renders the graph on a pale track,
  in CSS and SVG, without measuring; the browser draws one ink over it, 6 px wide like the ring of the keys, and in the
  colour of the logo (`--brand`) for every line, the hue of the key left down in the hero: the owner refused gradients, a colour per entry, then a grey. The
  trunk is straight and a branch slips away from it and back into it: squared junctions with round corners were not
  organic enough for the owner, who chose these curves over a trunk that also swayed from key to key and over lines
  tapered like a root (2026-12-23). Every junction is rounded, between two lines and between a line and a key. The
  administration keeps the order of the start.
- **Contact**: the subject comes first, in a select without a choice made beforehand (three pills were tried;
  the owner prefers a select), then name, address and message; the company field is gone from the form (`company` stays optional in the contract). The address can be copied. « Me
  contacter » stays in the header, except below 375 px, where the row has no room for it (WCAG 1.4.10); the
  menu lists it too. The section stood for a day on the full colour of the site, with its form on a panel: the owner
  tried it and asked for the plain page again (2026-12-24), so its ground is neutral, like that of every
  section under the hero; its form stands on a tile, which the confirmation keeps.
- **FAQ**: its own page, `/faq`, linked from the footer and listed in the sitemap only when a question is
  published; without one the route does not match. Its first three questions also show on the home page, just
  before the contact, with a link to the page when it holds more (owner review, 2026-12-22).
- **Landing on the contact**: a visitor who follows « Me contacter » from another page lands on it while the
  deferred sections of the home page still load (D22). The questions hold the lines of their list, which fills in
  the task that creates it, and the end of the page keeps the height of the placeholder until the contact is laid
  out: otherwise Safari leaves the reader above it.
- **Errors** (`app-error-keys`, owner request, 2026-12-24): the page of an error held a title, a sentence and two buttons on an empty
  screen. The digits of its code now stand beside the words, under them below 1000 px, on three black keys of the hero: the
  one in the middle is down and lights the two others with `--brand`. Each key (`app-lit-key`) is an SVG drawing that the server renders, without the pad: a page
  that says that something is broken must not need WebGL nor a second file. Its e-mail is the one of the profile, left out when the content could not be read.
- **Outage** (2026-12-24): when the renderer fails, or when Nginx does not reach it, a page of less than 4 kB takes the ground, the
  ink and the mark of the site with a font of the system (`OUTAGE_PAGE`, `apps/web/src/server/outage-page/`): it was a line of plain
  English. Nginx keeps its own copy, since the service that serves the files is the one that is down; the architecture test compares them.
- **Mark**: the brand mark has two drawings, three bands up to 48 px and four above, as its generator defines
  them. The headers of the site and of the administration showed the four bands at 28 px, where the gaps
  close; every page shows the three bands of the favicon since the maintenance page left the large mark (2026-12-24).
  In the browser the favicon is drawn again in the hue of the logo (`SiteIconService`): a `data:` SVG that carries the rule of
  the tokens and follows the theme of the browser. The page of the server keeps the files, for the search engines.
- **Shared shapes**: a button is a pill in the site and in the administration; the tools of a toolbar and
  the rows of a list keep a small radius.
- **Fields** (owner review, 2026-12-22): fields read too large and too outlined. `border-field` is now the thin
  rim of `border-control` in the site as in the administration, on a `surface-field` halfway between the page
  and the raised surface in the dark theme; the local override of `admin.css` is gone. The rim is below 3:1: the
  label and the placeholder identify a field (WCAG 1.4.11, as in the light fields revision of D41), and focus,
  error and hover keep their stronger borders; checkboxes and radios keep `border-strong`. `uiInput`, the
  select, the time and the code fields measure 36, 40 and 44 px for `sm`, `md` and `lg` instead of 36, 44 and
  52, and the buttons and toggles beside them share the first two heights; the contact form uses `md` and the
  login form `lg`. On a touch screen the text of a `md` field stays at 16 px, below which Safari zooms into it.

## D60 — Arrivals, and display settings for the reader

Owner request (2026-12-24): other parts of the portfolio move like the featured works of lusion.co, its texts are animated
« sans trop en faire », the footer gets a complete accessibility menu, and the pause buttons of the hero and of the about
drawing go away.

**Arrivals.** The motion was measured on the reference and written again here; nothing of its code is used.

- `uiTextReveal` raises a title letter by letter (110 % of its line and 10°, 650 ms, 33 ms from one letter to the next) and a
  statement word by word (its whole line and its opacity, 1 s, 10 ms). It never cuts the text itself: the letters are a copy,
  `aria-hidden`, laid over the text at the places that the browser gave to each of them, and removed at the end. So the text
  is one node for a screen reader, a search or a selection, and it wraps, hyphenates and kerns as before.
- `uiReveal` raises a block (`rise`, with `--rise-y`, `--rise-turn` and `--rise-step`) and the lines of the footer behind a mask
  (`rise-line`). The title of the hero is rendered by the server in words and moves in CSS alone, so it does not wait for the scripts.
- Restraint: letters on the titles of sections only, words on the statement of « À propos » and the lead of the contact,
  never on a running text. The blocks of an article rise whole by 24 px, as they did before; the entries of the journey
  do not move. Everything arrives once.
- Nothing is hidden by the server nor by the stylesheet alone. The script marks `data-waiting` on what is still under the window
  when it starts, and what stands above the window counts as arrived: an anchor, the way back or a fast scroll never lands
  on an empty page. What it already shows, even by its last pixels, stays as it is; and a copy ends if the width of its text changes.
- With the motion back, `MotionService` ends at once the entrances that the browser would play again on what is already read.

**Header.** (owner request, 2026-12-24) The words of the navigation come up once with the page, one after the
other. Under the pointer a word rolls out through its line and the same one comes in from below, in full ink; it
is a copy that a screen reader does not see (`app-site-nav`). A bar in `--brand` stands under the entry being
read and slides to the next one, as in the contents of an article.

**Less motion.** `MotionService` of `@vfortin/ui` is the only answer to « does it move? »: the device
(`prefers-reduced-motion`) or the reader (`data-motion="less"` on the document). The variants `motion-reduce:` and
`motion-safe:` are defined again to follow both, so a component keeps writing them. No other script reads the media query, and a rule of CSS that needs it names both. The setting is
the mechanism that WCAG 2.2.2 asks for in place of the pause buttons: it stands behind the second link of the page, in the
footer and in the menu of a phone, it is the first one of the panel, and it stops everything at once.

**Display settings** (`AccessibilityService` and `app-accessibility-panel` of the shell, « Réglages d’accessibilité »).

- Less motion; text at 125 or 150 %; wider spacing (the values of WCAG 1.4.12); a more legible font (Verdana, already on most devices:
  nothing to download); the theme; more contrast, which also follows `prefers-contrast`; underlined links; a stronger focus; the
  keys of the keyboard; one button that forgets everything.
- Each one is an attribute of `<html>`, set again by `theme.js` before the first paint from one storage entry (`display`), so a page
  never jumps. A value is stored only when the reader changes it; it stays on the device. `theme.js` and
  `ACCESSIBILITY_VALUES` hold the same list, and a value out of it is ignored.
- Every size, breakpoints of the containers included, is in rem: the text size is the zoom of a browser, with the
  same layouts. The large titles grow less, so that a long word stays whole on a phone; where several settings add up, it is hyphenated.
- The site meets WCAG 2.2 AA without them: they are preferences, not a repair. Left out because the browser or the system does them better,
  or because they prove nothing: a larger pointer, a reading ruler, shades of grey, reading aloud, a font for dyslexia, and any
  claim of conformity.
- The panel is loaded with its first request. It is a sheet with a light veil, so that the page shows what a setting does. The
  administration keeps its own measures: only the motion, the contrast and the focus reach it.
- The stronger focus is a thicker ring at the offset of each control: one drawn inside its frame stays inside.
- A setting may take away the menu button that opened the panel (the text decides whether the header is folded): the focus then
  goes to the content, never to the top of the page. The panel gives it the button to focus, since Safari focuses none that is
  pressed.
- A larger text makes the page longer: when the panel closes, what the reader had under the header, or the button of the footer, comes back
  at the same height (`holdPlace`).

**Place in the page.** The router keeps the positions of its own pages, and a page that the reader opens starts
at its top at once: the smooth scroll of the site is for its anchors. An article holds the one that it gives
back until the reader acts, because its diagrams are drawn after it. A page that goes away leaves its place to
the browser (`history.scrollRestoration`) and in `sessionStorage`, since Safari does not always use the first: a
reload comes back to it (`keepPlace`).

**Paper.** A print is light whatever the theme: the inks of the light theme, a drawing of the dark theme turned over, and a header
that stays on the first page. A diagram is printed whole, without its controls, and the first screen without the height of a window.

## D61 — Site settings

The owner edits from the administration what the public site held in its code: the order, the visibility and the texts of the
sections, twenty-six other texts, the technologies of the hero, the social image, an availability, and the skill groups.

- **Two documents, each saved whole** with `If-Match` (428/412): `/api/content/admin/site-settings`, one row of `site_settings`,
  and `/api/content/admin/skills`, the ordered groups guarded by the version of `skill_list`. The MCP tools of D49 do the same.
- **Published content** (D50), unlike the maintenance mode: a save moves the content revision in its transaction, and the media
  purge counts the social image as used.
- **The site keeps its own texts.** A text is written in both languages or not at all; without it the page shows the text of
  its code, so an empty table changes nothing and the migration writes no data.
- **Closed lists.** `SITE_SECTION_KEYS` and `SITE_COPY_LIMITS` name every section and text, with one limit per text. A request
  with an unknown key is refused (400); one found in storage is dropped when read, and a missing section is added at its default
  place, so a key enters or leaves the code without a migration. The rules of the page (contact last and shown, a link on the
  projects and the FAQ only) belong to the domain (422, on the field).
- **Availability** ends after its last day in Paris, decided when the snapshot is served and not in the cached batch: no job
  has to clear it.
- **Skills**: a kept group keeps its identifier and a kept technology its language. An empty list lets the site draw its columns
  from the projects. « Ce que je fais » (`/admin/skills`) can start from these columns: they fill the form and nothing is stored
  before the save.
- **« Site »** (`/admin/site`) is one form under four tabs (home page, texts, search results, CV and availability) with one save bar.
  An empty field shows in grey the text that the site keeps; a spec compares these with the catalogue of the site. A refused
  save stays on the open tab when it holds an error, and opens the first one that does otherwise.
- **The site adapts to the texts.** The title of the hero is scaled by the width of its letters, a section title shrinks until
  its longest word fits, and the entries of the header fold into its menu above 78 letters. With no setting the HTML stays the
  same.
- **Without a snapshot** (error pages) and for the contact and legal pages, `SiteCopyService` gives the texts that
  `SiteContentService` has read, and `null` before that.

## D62 — Order, copy, deletion and preview of the publications, and the CV

- **One order for every publication**, projects and articles, drafts included: `PUT /api/content/admin/articles/order` takes
  each identifier exactly once with the version of the list (`article_list`, as the FAQ). A creation, a copy, a deletion and a
  move change that version, a revision does not. A new publication goes last. The content revision (D50) advances only when a
  published one moves.
- **Copy**: a new draft with the whole content, « (copie) » and " (copy)" after its title, a free slug, never featured.
- **Deletion** of a draft only (409 `content.article-published`), so removing a public page always takes two steps. The media
  purge (D40) removes the files it leaves.
- **Preview**: `GET …/articles/:id/preview?locale=` gives the public shape of the stored version, never cached, built by the
  function of the snapshot so that they cannot differ. English missing reads in French; a draft without a category gets the
  key `uncategorized` with an empty label. The page (`/admin/articles/:id/preview`) is drawn with the parts of the site, in the
  language that its address names, and leaves out the links to the other articles.
- **« Réorganiser »** (`/admin/articles?view=order`) has two lists, the articles then the projects, because the site shows them apart;
  the table follows the same order. « Mettre en avant » concerns projects only, since the home page shows no article. An article
  with changes not saved cannot be copied, because the service copies the saved version.
- **CV**: the media kind `document` is a PDF of at most 5 MiB that starts with `%PDF-`, kept as sent, without size in pixels
  (0 × 0). `SiteSettings.cv` names one per language, English falling back on French, and nothing else accepts one (422
  `content.cv-not-document`, `content.figure-not-visual`). `upload_media` (D54) refuses it: the owner uploads the CV.
- **Serving**: `/media/<uuid>.pdf`, `inline` under the name `cv.pdf` and `noindex`, a personal document needing no place in a
  search engine. Chrome opens it under the site's CSP despite `object-src 'none'`.

## D63 — Replies, mail templates and Resend

The owner answers a message from the administration, edits the texts of the mails, and may replace SMTP by Resend.

- **One queue.** Replies and acknowledgements use the outbox of the notifications (D3): `notification_jobs` gets a `kind` and
  the composed mail. The reply, the `answered_at` of the message and the job are written together. The status of a reply is read
  from its job, and the mail is dropped from the job once sent.
- **The recipient is the stored address**, never a field of a request. A reply is final text: the administration fills the template,
  the owner edits it, the service replaces nothing. It carries the thread headers over SMTP only.
- **Templates** are texts with `{{name}}`, not HTML; an unknown variable is refused when saved (422). One pure renderer serves the
  worker, the preview and the test. The defaults are code with fixed identifiers and version 0; deleting a saved one brings it back.
  The preview is the mail itself in an `iframe` with an empty `sandbox`, 400 ms after the last key. A reply template that is
  switched off stays in the list and is no longer offered.
- **The acknowledgement is disabled by default**: anybody can type the address of somebody else. It repeats nothing that the
  visitor typed, names no one, and is limited to one per address and twenty in all per day.
- **Transport.** `CONTACT_MAIL_TRANSPORT` is `smtp` (default) or `resend`, called with `fetch`: one endpoint does not justify an SDK. The
  transport is a setting of the deployment, shown read-only. `CONTACT_SITE_ORIGIN` gives the address at the bottom of a mail.
- **Failures** are `unreachable`, `rejected`, `quota` or `uncertain`, stored with a code and never with the answer of the provider. A quota
  waits for the next day without using an attempt. Delivery stays at least once: the job identifier is the Message-ID or the
  idempotency key (24 hours at Resend), and the owner decides about an `uncertain` reply. The refusal of a test mail (502) names its
  failure in the `details` of the problem, and the page says what to check.
- **Drafts** of replies live in the page only, never in the storage of the browser, since they are personal data; leaving with one
  asks first. After a 412 the message and its replies are read again, so that a reply whose answer was lost is not sent twice.
- **Privacy.** The logs hold no address, no text and no value of a failed query (`loggableError`). Click and open tracking stay off.
  The privacy policy is updated before Resend or the acknowledgement is turned on.
- **Rollback.** An older image would send a waiting reply to the owner as a notification: empty the queue first
  (`docs/operations/deployment.md`).
