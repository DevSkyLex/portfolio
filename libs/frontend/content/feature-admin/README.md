# Content administration feature

## Purpose

`content-web-feature-admin` owns the article list and bilingual editor under `/admin/articles` with
publication, media, SEO, category and tag controls. Editors can reuse existing classification terms,
choose a technology from the tag selector or enter bilingual labels for a new tag. The `projects`
category enables the case-study details.
The shell redirects saved `/admin/projects` links to the article list or matching editor.

The feature also owns the
« Expériences » and « Formations » lists and editors under `/admin/experiences` and `/admin/education`, and
the « Informations » (profile texts, facts, public links) and « Légal » (legal notice, privacy policy)
pages under `/admin/information` and `/admin/legal` (D44), the « FAQ » list and editor under `/admin/faq`,
the « Site » settings (sections of the home page, texts, search and sharing, CV and availability) and the
technology groups « Ce que je fais » under `/admin/site` and `/admin/skills` (D61),
the « Maintenance » page under `/admin/maintenance`, and the « Tableau de bord » SEO dashboard under
`/admin/dashboard`, the administration's landing page (D47, D51). Pages
coordinate page-scoped stores, routing and confirmations; dataviews render collections, and forms own
validated editor values and emit submission intent.

## Public entry points

| Entry point                          | Consumers   |
| ------------------------------------ | ----------- |
| `@vfortin/content-web-feature-admin` | `web-shell` |

The root publishes `ADMIN_DASHBOARD_ROUTES`, `ADMIN_CONTENT_ROUTES`, `ADMIN_EXPERIENCE_ROUTES`, `ADMIN_EDUCATION_ROUTES`,
`ADMIN_INFORMATION_ROUTES`, `ADMIN_LEGAL_ROUTES`, `ADMIN_FAQ_ROUTES`, `ADMIN_SITE_ROUTES`, `ADMIN_SKILLS_ROUTES` and `ADMIN_MAINTENANCE_ROUTES` only. Pages, forms, dataviews, search, order and
table-query helpers and editor models stay internal. The shell palette consumes the content owner's navigation port.

## Provider scope

The authenticated shell mounts the owner routes lazily. Each project page provides `AdminProjectsStore`,
each timeline page `AdminTimelineStore`, the « Informations » page `AdminProfileStore` and the « Légal »
page `AdminLegalStore`, each FAQ page `AdminFaqStore`, the « Site » page `AdminSiteSettingsStore`, « Ce que je fais »
`AdminSkillsStore` (and `AdminProjectsStore`, read only to take the groups that the site draws), the « Maintenance » page `AdminMaintenanceStore`, the dashboard page `AdminSeoDashboardStore` (its refresh polling stops with the page); the timeline routes pass their kind as route `data`.
The editor reacts to its bound route ID and invalidates obsolete reads; page scope alone does not
make a reused route input static.

Public content edits reach the site on its next request, without a rebuild (D50). Notices announce an
automatic update without claiming that it has happened.

## Invariants

- The dashboard window lives in `?periode=` (`7j`, `90j`, `365j`; the default 28 days writes none) and
  its tab in `?onglet=` (the overview writes none); another window keeps the previous figures dimmed
  until it arrives. The overview reads the same response as the other tabs: four selectable figures
  over one daily chart, what to fix (sources to configure or failed, audit errors and warnings), the
  top pages and queries, then when each source was collected. Each Google tab shows its own state
  (variables to set in mono, no collection yet, a failed collection above its last good report); a
  source without a report says so in words where the overview would show its figures.
- The period the figures are compared with is written once per tab; the charts are the catalogue's, one
  unit per chart (D51).
- Navigation from A to B clears A's projection and cannot apply an obsolete answer to B.
- The article list is a `ui-data-table` whose search, facets (`statut`, `categorie`, `tag`, `accueil`,
  `completude`), sort (`tri`, `ordre`) and page live in the query parameters, written with
  `replaceUrl`; its default order is the one of the site: the articles, then the projects, each in the
  stored order. The table is flush (`[framed]="false"`), edge to edge
  under the page header. A row shows the cover thumbnail (`projectThumbnail`, the 960 px rendition when
  there is one), the title with a star when featured, its summary, and the status with « À compléter »
  while fields are missing; « Mis en avant » and « Complétude » stay hidden until checked in « Colonnes ».
  Below 640 px the status replaces the summary under the title.
- « Réorganiser » (`?view=order`, a step of the history) replaces the table by two lists to sort (`uiItem`
  rows edge to edge), each move being saved at once. The row menu copies an article into a draft, deletes
  a draft and puts a project forward on the home page (D62).
- « Aperçu » (`/admin/articles/:id/preview`) shows the saved version with the parts of the public page, in
  either language, computer or phone, and publishes it once nothing is missing (D62).
- Dirty and pending edits have an explicit leave decision for route changes and browser exit.
- Signal Form rules represent browser-safe contract bounds and map typed server errors to fields.
- Form values, labels and rules are feature-owned; data access converts them to requests.
- Writes retain the observed version; conflicts offer deliberate reload instead of silent overwrite.
- Publication changes are deliberate and destructive actions use accessible catalogue confirmation.
- The save bar says that a save succeeded, without a toast. The admin layout's single toaster reports
  failures and the actions without a bar (creation, deletion, publication, order). Field errors stay on
  their fields; a version conflict stays an inline alert offering to reload, which takes the focus when it
  arrives and hands it to the form when it leaves (`uiConflictAlert`), and says there why a reload failed.
- A field shows its error once it is left, or once a save is refused; the notice above a form waits for the
  refusal (`refusedSave`), and giving the changes up forgets both.
- A write that takes the focused element away gives the focus back (`keepRowFocus` in the lists,
  `restoreFocus` elsewhere), unless the user moved it or left the page. After a bulk action the selection
  bar gives it back when it closes, and its button takes it again when an entry failed.
- The editor is one page of sections (presentation, details for a project, category and tags, article,
  search texts and keywords with a search result preview, a link card preview and the « Balises
  générées » list); a field shows one language at a time, switched in its label row. Under the title,
  `content-section-nav` links to the sections: plain links with `aria-current` on the section in view,
  which scroll and focus the heading without touching the address or the history. The article toolbar
  sticks under that 96 px header, on one row that scrolls sideways when it is narrow.
- Settings shared by both languages (cover and its optional phone capture, period, site, home-page
  feature) sit in the properties panel above the address, version and completeness, rendered from the
  form's `settings` template so that they stay fields of the same Signal Form; below 1180 px the
  « Propriétés » button opens them in a sheet.
- Search texts and keywords are optional: an empty text falls back on the title or summary and is
  omitted from the revision, empty keywords fall back on the tag keys (« Reprendre les tags » appends
  them); `PROJECT_SEO_LIMITS` is the browser copy of the contract bounds (D10). The
  previews and the generated tags come from the public `projectPageSeo` and `pageSeoMetaTags`
  (`@vfortin/content-web-data-access/admin`), fed with the form values by `projectSeoSource`.
- A published project stays complete in both languages: the form flags what the API would refuse
  (`content.project-incomplete`) before sending, except a diagram without its description, which the editor
  marks under its code and the refusal names; a draft may leave English empty and an image without its
  alternative text, which the editor marks.
- Each language's case study is one rich document edited in `ui/components/article-editor/`, a TipTap
  editor (D40) whose nodes carry the public `ARTICLE_TYPOGRAPHY` classes: the editing surface is the
  preview. Its schema produces only what `EditableArticleDocumentSchema` accepts, loading a value never
  marks the form dirty, and images are inserted only after the upload answered. TipTap and ProseMirror
  are imported by this library only, from the lazy editor route.
- A diagram is a code block: « Schéma » opens an example of the chosen kind in a dialog, its code beside the
  drawing of the site and its errors in words; the editor draws it under its code. The service draws an
  architecture, the browser the kinds of Mermaid; a drawing is never stored.
- The golden fixture `libs/contracts/content/src/lib/testing/article-document.golden.json` is the
  editor's own JSON for every node and mark; the editor spec fails when TipTap changes it.
- A timeline list is a flush `ui-data-table` too, edge to edge of the page, its state kept out of the URL, most recent first (start
  date, then an ongoing entry and the later end first), the period under the title below 640 px: the
  public timeline places the entries by date, so the list offers no manual order (D36 timeline selection
  revision). « Supprimer », from the row menu or the selection bar, confirms in the danger tone; a
  version conflict reloads the list and warns.
- The FAQ list is `uiItem` rows in the public order, apart by hairlines from edge to edge without a
  box, reordered by their grips; a click on a row opens its question. A group repeated in a form (fact,
  link, skill group, section or page of the site) is a bordered `uiItem` row.
- The timeline editor is a plain form of three sections: the texts, both languages required since an
  entry is public at once, then the settings they share, the period (`ui-period-picker`, « En cours »
  for no end) and the technologies (`ui-tags-input`), then the optional logo, without alternative text
  since the place names it. A running logo upload holds the save back; its answer is dropped once the
  logo is removed, the changes discarded or the entry left. `TIMELINE_ENTRY_LIMITS` is the browser copy
  of the contract bounds (D10).
- `content-image-slot` is the one picture field of the forms (cover, phone capture, logo): the form owns
  the value, the upload and the errors, the slot shows them in its `shape`. `mediaUploadError` words a
  refused upload on every page.
- The facts and links of « Informations » are table-like lists: one row of headings, for the eye only,
  above rows that keep a label on every control; below 36 rem a row stacks its fields and shows them.
- Forms are built from the form editor parts of the catalogue (`@vfortin/ui`), the FAQ question form being their reference: `ui-locale-switch` in the
  `uiFieldLabelAside` slot of every bilingual field (its dots come from `localeFieldStates`),
  `ui-save-bar` as the last child of the form (shown while there is something to save, the form
  carrying `tabindex="-1"` to take the focus back) and the `uiSettings` parts (sections apart by
  hairlines; title and description on the left from 56 rem of width, fields on the right, or above them
  with `layout="stacked"` where the page has a side panel, as in the article editor).
  `ui-form-alerts` above the form shows the version conflict, the failed read and the skeleton of the first one.
- Administration copy is localized (`@@admin.dashboard.*`, `admin.projects.*`, `admin.project.*`,
  `admin.article.*`, `admin.articles.*`, `admin.timeline.*`, `admin.faq.*`, `admin.legal.*`,
  `admin.profile.*`, `admin.information.*`, `admin.site.*`, `admin.skills.*`, `admin.maintenance.*`,
  `admin.content.*`) and
  client-rendered (D18); the FR/EN content the owner types is data, not translated.

## Validation

Public links and SEO previews for both editing collections use `/fr/articles/:slug` or
`/en/articles/:slug`. Project case studies appear under the Projects category in the public article
collection.

Run `npx nx run-many -t lint typecheck test -p content-web-feature-admin`, then
`npx nx run architecture:test`. Tests cover reused route IDs, out-of-order reads, accepted/declined leave
decisions, bounds, server field errors and conflicts. Authenticated stack tests qualify HTTP/cookies.
See [testing](../../../../docs/workspace/testing.md), decisions D18, D19, D36, D37 and D40.
