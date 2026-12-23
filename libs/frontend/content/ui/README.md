# Public content presentation

## Purpose

`content-web-ui` owns content-specific presentation shared by public sections and project pages:
project covers and cards (D59), the article document renderer (D40), technology lists and tags, the cells
of the skills section, the drawing of the layers of an application (`content-stack-layers`, D59), the
first screen of the home page (`content-tech-stage`, D59) and
the timeline.
It receives display models; pages own navigation and data access.

## Public entry points

| Entry point               | Consumers                                          |
| ------------------------- | -------------------------------------------------- |
| `@vfortin/content-web-ui` | `content-web-feature`, `content-web-feature-admin` |

The root exports supported content components and their presentation models/helpers;
`content-web-feature-admin` reads only `ARTICLE_TYPOGRAPHY`, so the editor shows the published look (D40).

## Provider scope

Components are standalone and OnPush with signal inputs/outputs. Render work follows component
lifetime. Generic scheduling and controls come from `@vfortin/ui`; this library has no HTTP service or
business store.

## Invariants

- Inputs use `content-web-model`, never service DTOs, stores or backend types.
- A publication reads the same without its pictures: a cover is decorative on a card, whose title names it,
  and a publication without a cover shows its lead, the first sentence in full ink.
- `content-project-cover` owns its 16:9 shape; no consumer sets its height. The cover is laid on the tile as a
  window that leaves through the bottom, enlarged on a tile under 700 px so that the interface stays
  readable. The phone capture stands in front of a landscape cover on a tile of the whole column (`wide`) from
  700 px. Words alone on such a tile take 30:11 from the same width, since 16:9 would leave most of it empty.
- `content-article-cover` lays the same pictures in the panel of an article header, where they are content: they
  keep their alternative text and the cover loads first. The panel clips them, and the layout reads the `page`
  container of the page.
- Every technology of the home page and of the cards goes through `content-tech-list`. Its logos load apart
  (D53), so code that must know whether a technology has one reads `hasTechLogo`, never `TECH_LOGOS`; the
  icon keeps the place of its logo until it arrives.
- The publication that proves a cell (`skillProofs`) uses at least half as many of its technologies as the
  one that uses the most: a single one in common would lead to a study that says nothing of the work.
- Projects are shown for themselves, never as decoration: their pictures stay in `content-project-cover`,
  `content-article-cover` and the articles.
- `stackLayers` takes a technology for the interface (or the mobile application), the API and the database from
  the rows of the skills. Without one for each it returns `null` and the consumer draws nothing.
- `content-stack-layers` shows no word: it says its three layers in its accessible name, and the text of the
  section stays in one column beside it. Its consumer sets its width.
- `content-tech-stage` owns the layout of the first screen and its light: it carries `data-theme="dark"`, so what
  it holds takes the dark roles in both themes, and it slides `--light` to the hue of the key that is lit. Its
  container is named `stage`. Its `lit()` colours the name of the lit key in `content-tech-list`; a name under the pointer presses its key.
- The engine of the pad (`tech-keys/pad`) imports nothing of Angular and loads apart, after the page. It takes the logos
  from the icons that the page already holds: a new catalogue logo needs nothing, a new hue goes in `TECH_HUES`.
- `technologyRows` groups the technologies of the projects while the administration holds no skill;
  `content-skill-cells` shows its rows and those of the administration alike.
- A video shows the frame at 3 seconds before it plays, since a recording often opens on a title or a dark
  transition, and its first playback starts from the beginning. The frame needs a server that answers
  range requests, as Nginx does for `/media/`.
- Reduced motion and failed imports retain readable static presentation.
- Literal Tailwind classes use Orbite tokens; domain-agnostic controls belong to `ui`.

## Authoring a Mermaid diagram

In the project editor, insert a code block, select **Mermaid** in the language menu and paste the
diagram source. In MCP Markdown, use a fenced code block:

```mermaid
flowchart LR
  accDescr: The browser sends a request to the API, which reads from the database.
  Browser --> API --> Database
```

Provide an `accDescr` in the language of the article. Published pages use the active Orbite palette
and keep the source visible until the diagram renders. The source also stays visible if rendering
fails or JavaScript is unavailable.

A diagram opens at the scale that fits its frame, never above its own size nor below two thirds of it,
where its 15 px labels still read at 10 px; past that floor the frame scrolls. The fit follows the
window and the theme until the reader zooms, and the reset returns to it. The controls stand in a row
under the drawing: zoom, reset, enlarge and copy, plus the arrows of the axes that overflow, except on
touch. A phone shows a drawing up to about 480 px wide without scrolling: prefer `flowchart TB` to a long
`LR` chain.

## Validation

Run `npx nx run-many -t lint typecheck test -p content-web-ui`, then
`npx nx run architecture:test`. Unit tests cover placement, texts and component lifecycle; browser
tests qualify reduced motion and hydration. See decisions D26, D32 and D59.
