# Public content presentation

## Purpose

`content-web-ui` owns content-specific presentation shared by public sections and project pages:
project covers and cards (D59), the article document renderer (D40), technology lists, the columns
of the skills section, the drawing of the layers of an application (`content-stack-layers`, D59), the
first screen of the home page (`content-tech-stage`, D59) and
the graph of the journey (`content-timeline`, D59).
It receives display models; pages own navigation and data access.

## Public entry points

| Entry point               | Consumers                                          |
| ------------------------- | -------------------------------------------------- |
| `@vfortin/content-web-ui` | `content-web-feature`, `content-web-feature-admin` |

The root exports supported content components and their presentation models/helpers. `package.json` declares
`"sideEffects": false` and the barrel re-exports whole files (`export *`): both are needed for the article renderer to
stay out of the first files of the home page (D26, D31).
`content-web-feature-admin` reads `ARTICLE_TYPOGRAPHY`, the parts that draw a diagram and those of the article
page, so the editor and its preview show the published look (D40, D62).

## Provider scope

Components are standalone and OnPush with signal inputs/outputs. Render work follows component
lifetime. Generic scheduling and controls come from `@vfortin/ui`; this library has no HTTP service or
business store.

## Invariants

- Inputs use `content-web-model`, never service DTOs, stores or backend types.
- A publication reads the same without its pictures: a cover is decorative on a card, whose title names it,
  and a publication without a cover shows its lead, the first sentence in full ink.
- `content-project-cover` owns its 16:9 shape; no consumer sets its height. The cover is laid on the tile as a
  window that leaves through the right and the bottom, enlarged so that the interface stays readable;
  a portrait one stands centred and leaves through the bottom only. The phone
  capture stands in front of a landscape cover on a card of the whole column (`wide`), from a tile of 500 px.
- `content-project-cover` is a place that stays still, and a frame that moves in it (`followTileMotion` of `@vfortin/ui`): it opens the first time that it
  comes into the window, and bends as the page scrolls until it leaves it. The ring of the card stays with the place. On the axis of the window, on a phone, the
  cards open from one side then the other (`--side`, on `content-project-card`); a section whose cards do not follow each other by
  column says so (`content-projects-section`), for the page of the server.
- The pictures and videos of `content-article-blocks` straighten with the scroll, once (`uiStraighten`), on a page that
  reveals its blocks; in the preview of the admin they stay still.
- A `wide` `content-project-card` puts its texts beside its tile from 768 px of the `page` container, which its
  section provides, and under it below, like every other card.
- `content-article-cover` lays the same pictures in the panel of an article header, where they are content: they
  keep their alternative text and the cover loads first. The panel clips them, and the layout reads the `page`
  container of the page.
- `content-article-panel` opens an article with that cover, its title, its lead, its facts and its technologies, on its page and
  in the preview of the administration. The words around them come from the page, since the preview reads the other language too.
- Every technology of the public site goes through `content-tech-list`. Its logos load apart
  (D53), so code that must know whether a technology has one reads `hasTechLogo`, never `TECH_LOGOS`; the
  icon keeps the place of its logo until it arrives.
- The publication that proves a column (`skillProofs`) uses at least half as many of its technologies as the
  one that uses the most: a single one in common would lead to a study that says nothing of the work.
- Projects are shown for themselves, never as decoration: their pictures stay in `content-project-cover`,
  `content-article-cover` and the articles.
- `content-project-cover` has the grain of the first screen (`grain`) on its ground, behind the content, at rest too; the columns of
  `content-skill-columns` have the same ground (`uiTile`).
- `content-project-cover` takes the light of `--brand` under the pointer: a glow at its foot with embers, behind the content, and its
  edge beside the pointer. The glow stays under the words that a tile without a picture shows, and `content-project-card` lights
  the edge from its whole area (`followEdgeLight` of `@vfortin/ui`), without a check of the page.
- `stackLayers` takes a technology for the interface (or the mobile application), the API and the database from
  the columns of the skills. Without one for each it returns `null` and the consumer draws nothing.
- `content-stack-layers` gives `--brand` to what the request touches only, and shows no word: it says its three layers in its accessible name, and the text of the
  section stays in one column beside it. In the browser its sheets come apart once, then a request goes round (CSS on the
  classes of the svg); it is a still picture with less motion (`MotionService`, D60). Its consumer sets its width.
- `content-tech-stage` owns the layout of the first screen and its light: it carries `data-theme="dark"`, so what
  it holds takes the dark roles in both themes, and it slides `--light` to the hue of the key that is down. Its
  container is named `stage`. One key is left down, `kept`, a two-way binding: a click puts another one down, or lets this one go (`null`) and the main
  technologies light up in turn. `lit()` names the lit one, whose logo takes its hue in the list. The names of
  `content-tech-list` are buttons (`pressable`, `pressed`) so that the keyboard does the same. A name under the pointer holds its key.
  What is given with `contentTechStageFoot` stands at the foot of the room, or of a window that is shorter, on its axis, and animates with the pad (`--play`). The pad stops off screen and with less motion (`MotionService`, D60).
- The engine of the pad (`tech-keys/pad`) imports nothing of Angular and loads apart, after the page. It takes the logos
  from the icons that the page already holds: a new catalogue logo needs nothing, a new hue goes in `TECH_HUES`.
- `content-timeline` is laid out in CSS and SVG, without measuring, and rendered whole, on a pale track, by the server: only the drawing of its
  ink needs the browser. Every line has the same colour, `--brand`. It
  stands under the title of its section at every width.
- `technologyRows` groups the technologies of the projects while the administration holds no skill;
  `content-skill-columns` shows its groups and those of the administration alike, neutral at rest: `--brand` is left to the edge of a
  column beside the pointer (`uiTile`) and to the logo or the arrow of the link under it. A line of its technologies is a link as a whole.
- A video shows the frame at 3 seconds before it plays, since a recording often opens on a title or a dark
  transition, and its first playback starts from the beginning. The frame needs a server that answers
  range requests, as Nginx does for `/media/`.
- `content-article-video` is the player of an article (D57): the browser shows its own controls until the scripts run. Its host stays
  dark in both themes, takes the focus of a press on the picture and listens to the pointer natively, since a listener of the
  template would check the page at each move.
- The texts of the owner hold plain spaces: `bindPunctuation` (`@vfortin/ui`) ties the French marks to their word where a text is shown
  (tiles, cards, articles, sections), never in the view model, which the search and the metadata read. A code keeps its spaces.
- A diagram loads Mermaid once the reader is within a window of it, or has passed it.
- Reduced motion and failed imports retain readable static presentation.
- Literal Tailwind classes use Orbite tokens; domain-agnostic controls belong to `ui`.

## Authoring a Mermaid diagram

In the article editor, choose a kind in the « Schéma » menu and change its example. In MCP Markdown, use a
fenced code block:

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
touch. The mouse drags a drawing that overflows, the keyboard and a finger scroll it. A phone shows a
drawing up to about 480 px wide without scrolling: prefer `flowchart TB` to a long `LR` chain.

The enlarge button opens the drawing in a dialog that fills the window, whole and up to twice its own
size. A drawing too large for the window opens at its own size and scrolls, unless three quarters of that
size are enough to show its whole width.

Every type of diagram takes the greys of the page and the chart colours of the tokens (`mermaidTheme`); C4 alone
keeps the blue of its own nodes. A node of a flowchart, a state or a class is singled out with a class of the site,
`A:::accent`, `:::success`, `:::danger` or `:::muted`, never with a colour of its own (`style`, `classDef`), which
would not follow the theme.

Mermaid draws inside a picture of its own, where the fonts of the page do not reach: `drawingFont` gives each drawing a copy of
the font of the page, and Mermaid measures the labels with that same file. A font chosen by the reader (D60) replaces it.

## Authoring an architecture diagram

For services and what links them, prefer the language **Architecture** (`architecture` in MCP Markdown) to
Mermaid: the service checks and lays out the source, the server renders it and no library is loaded.

```architecture
direction: right
description: The browser reaches the site, which reads its database.

browser: Browser {icon: browser; shape: person}
server: Server {
  site: Site {icon: angular; note: SSR}
  data: PostgreSQL {icon: postgresql; shape: store}
}

browser -> server.site: HTTPS
server.site -> server.data: SQL
```

`description` is required to publish: it is the caption under the drawing. An icon is a technology key or one
of the generic names of `GENERIC_ICONS`; an unknown name shows no icon. `content-article-architecture` draws
HTML cards over one decorative SVG, at the geometry of the contract (`ArticleArchitecture`), in the viewer
of the Mermaid diagrams; the links are also a list for screen readers. An editor previews both kinds with
`ArticleArchitectureComponent` and `renderMermaid`, exported by this library.

## Validation

Run `npx nx run-many -t lint typecheck test -p content-web-ui`, then
`npx nx run architecture:test`. Unit tests cover placement, texts and component lifecycle; browser
tests qualify reduced motion and hydration. See decisions D26, D32 and D59.
