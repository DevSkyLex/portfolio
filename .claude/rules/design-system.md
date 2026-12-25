---
paths:
  - 'libs/frontend/ui/**'
  - 'libs/frontend/design-tokens/**'
  - 'apps/web/src/styles.css'
  - 'apps/web/src/admin.css'
  - 'libs/frontend/**/*.html'
---

# Design system: `@vfortin/ui` and the Orbite tokens

- `@vfortin/ui` (`libs/frontend/ui`) is the in-house generic catalogue (D26): Spartan / shadcn names,
  behaviour on `@angular/cdk`, look from Tailwind classes over the tokens, icons from `@ng-icons/lucide`.
  Nothing comes from Spartan; never install a component kit.
- Tokens are CSS variables in `libs/frontend/design-tokens/src/theme.css`, exposed to Tailwind with
  `@theme inline` by role (D41): `surface*` backgrounds (`surface-hover`, `surface-selected` for every
  state), `fg*` text, `border*` lines, `fill` / `on-fill` for filled controls, aurora brand colours,
  `--dur-*` durations.
  Dark is the default; light is `[data-theme='light']` on `<html>`. `data-theme="dark"` on an
  element keeps its content dark in both themes (the hero, D59). Never a raw colour in a template.
- Status colours (D37): `success` green, `warning` amber, `danger` red, `info` neutral, each with `-ink` for text
  and `on-fill` for text on a fill; `accent` is the ink of focus and selection, never a status. A hue must say
  something (D59): none on a focus, a selection, a required star or a single chart series. Show a
  status with `uiAlert`, `uiBadge` (`dot`), the toaster and `ConfirmDialogService`, not hand-made markup;
  icons take the ink of their meaning. In a list, a table or a meta line the badge is `appearance="ghost"` (a
  dot and a word). A destructive action is neutral on the page; `uiBtn variant="danger"` is for its confirmation.
- Text is left-aligned (headings, forms, dialogs); centre only a single figure, a mockup composition
  or an empty state: `uiEmpty` centres its icon, title, description and actions (the owner's
  exception, D36 empty state revision), so consumers never align it themselves.
  `npx nx run architecture:test` (`design.spec.ts`) fails on a palette colour, a raw colour or a centred
  text outside the allowed files.
- `apps/web/src/styles.css` (public, initial) and `apps/web/src/admin.css` (non-injected, loaded with the
  admin area, D31) hold imports, `@source` and document-level rules only; the guard refuses class or id
  rules in styles.css.
- Literal class strings only. `styles.css` scans only what the public pages reach (`source(none)`, one
  `@source` per public presentation library or catalogue folder); `admin.css` scans all of
  `libs/frontend`. A catalogue folder newly used by a public page, or a new public library, gets its
  `@source` line in styles.css; `npx nx run architecture:test` (`stylesheets.spec.ts`) fails otherwise,
  and on a listed folder nothing public reaches. Admin-only code needs no change.
- Prefer Tailwind v4 variants (`data-*`, `aria-*`, groups, container queries, `motion-safe:` /
  `motion-reduce:`) over custom CSS.
- `motion-safe:` and `motion-reduce:` follow the device and the reader (D60); a script asks `MotionService` of `@vfortin/ui`,
  never `matchMedia`. An arrival is `uiReveal` (a block) or `uiTextReveal` (the title of a section), never a hidden state of
  its own. Nothing starts to move by itself without stopping with less motion.
- Sizes, breakpoints of the containers included, are in rem, so that they follow the text size of the reader (D60); hairlines,
  radii and drawings stay in px.
- Mockup class names (`ob-*`, `v2-*`) never appear in the code: translate their values, not their names.
- The page stays plain: one hierarchy (section title → content), factual copy, at most one motion accent per
  section (the arrivals of D60 aside), no eyebrow labels, numbering, slogan titles or bracket placeholders.
- `content-project-cover` owns its 16:9 shape on every page (D59): a consumer sets no height, only `wide` for a
  card of the whole column, whose texts stand beside the tile. The cover is a window laid on the tile, never edge to edge. A section without
  content does not render and leaves `SiteSectionsService`.
- Radii follow the size scale of D43 (`rounded-2xs` 2 px to `rounded-xl` 12 px; Tailwind's defaults are
  cleared, no `rounded-[Npx]` where a step fits): `xs` kbd, badges, checkboxes; `sm` h-7/h-8
  controls, options, sidebar entries, tab triggers; `md` fields h-9 to h-11; `lg` menus, lists, popovers,
  the menubar; `xl` cards, dialogs, toasts, the article editor; `rounded-2xl` (20 px) the tiles of the public site and
  the consent banner. Buttons are pills
  at every size (D59), except the tools of a toolbar (`rounded-sm`). An element hugging a rounded container with a gap of
  8 px or less takes the container radius minus the gap (border included; menus pad `p-[3px]`, so
  `lg` = `sm` + 4); with 16 px or more of padding each keeps its own step. Menus use one compact density
  (32 px options, 13 px text).
- An admin page has one bar, `ui-page-header` (D43): sticky, 56 px high, 96 px with tabs. The parent link, title,
  meta, actions and tabs go in its slots; never add a second bar or a title band, and offset what sticks
  below it by its height.
- An admin page has no tile, no grain and no key (`uiTile` and `ui-key` belong to the public site, D36 hairline revision).
  A list goes from edge to edge (`ui-data-table [framed]="false"`, `uiItem` rows), settings and forms are sections apart by
  hairlines (`uiSettings`, `uiSettingsSection`, `uiSettingsFields`), a report is `uiCard variant="outline" size="sm"`, and
  a box never sits inside another. A form also takes `ui-save-bar`, `ui-form-alerts` and `ui-locale-switch` from
  the catalogue.
- A bilingual admin field carries its language toggle in `[uiFieldLabelAside]`, never as FR/EN tabs; the save
  bar shows only while there is something to save (D36).
- Overlay templates (`ng-template[uiPopoverContent]`, sheets, dialogs) bind `[class]`.
- `libs/frontend/ui/package.json` keeps `"sideEffects": false`; the catalogue never reads a business model.

Details: the `ui-catalogue` and `design-fidelity` skills.
