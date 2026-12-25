import type { MermaidConfig } from 'mermaid';

/** Number of colours that Mermaid numbers for the sections of a diagram, for its slices and for its branches. */
const SLOTS = { section: 12, slice: 12, branch: 8 } as const;

/** Block of a sequence to which its author gave a colour: a `rect`, or the `box` around a group of participants. */
const COLOURED_BLOCK: string =
  ':is(rect.rect:not([fill="transparent"]), g:has(> rect.rect:not([fill="transparent"])))';

/** Repeats the colours over numbered variables: `pie1`, `pie2`… */
function numbered(
  name: string,
  count: number,
  colours: readonly string[],
  first: number = 0,
): Record<string, string> {
  return Object.fromEntries(
    Array.from({ length: count }, (_: unknown, index: number): [string, string] => [
      `${name}${index + first}`,
      colours[index % colours.length] ?? '',
    ]),
  );
}

/**
 * Function mermaidTheme
 *
 * @description
 * Look of every type of Mermaid diagram, from the tokens of the active theme (D40): nodes on the page
 * surface with a visible outline, quiet groups, muted labels, and the chart colours for what is counted. Mermaid
 * derives the colours that it is not given from the others, and most turn black or white: they are all set
 * here. An author marks a node of a flowchart, a state or a class with `accent`, `muted`, `success` or
 * `danger` (`A:::accent`).
 *
 * @param {(name: string) => string} token - Reads a token; Mermaid computes with hexadecimal colours.
 * @param {boolean} dark - Whether the page has its dark theme.
 * @param {number} size - Text size in px.
 *
 * @returns {Required<Pick<MermaidConfig, 'themeVariables' | 'themeCSS'>>} Theme settings.
 */
export function mermaidTheme(
  token: (name: string) => string,
  dark: boolean,
  size: number,
): Required<Pick<MermaidConfig, 'themeVariables' | 'themeCSS'>> {
  // The ground is the card surface of the figure; the nodes take the page surface.
  const ground: string = token('--surface-raised');
  const node: string = token('--surface');
  const ink: string = token('--fg');
  const muted: string = token('--fg-muted');
  const quiet: string = token('--border-control');
  const outline: string = token('--border-strong');
  const onFill: string = token('--on-fill') || node;
  const accent: string = token('--aurora-violet');
  const danger: string = token('--danger');
  const series: readonly string[] = [
    token('--chart-1'),
    token('--chart-2'),
    token('--chart-3'),
    accent,
    outline,
    token('--aurora-blue'),
  ];
  const cardRadius: string = token('--radius-xl');
  const labelRadius: string = token('--radius-xs');
  return {
    themeVariables: {
      darkMode: dark,
      fontSize: `${size}px`,
      background: ground,
      primaryColor: node,
      primaryBorderColor: outline,
      primaryTextColor: ink,
      secondaryColor: ground,
      secondaryBorderColor: quiet,
      secondaryTextColor: ink,
      tertiaryColor: ground,
      tertiaryBorderColor: quiet,
      tertiaryTextColor: ink,
      textColor: ink,
      titleColor: ink,
      lineColor: muted,
      arrowheadColor: muted,
      edgeLabelBackground: ground,
      clusterBkg: ground,
      clusterBorder: quiet,
      // Sequence
      actorBkg: node,
      actorBorder: outline,
      actorTextColor: ink,
      actorLineColor: quiet,
      signalColor: muted,
      signalTextColor: ink,
      labelBoxBkgColor: node,
      labelBoxBorderColor: quiet,
      labelTextColor: muted,
      loopTextColor: muted,
      activationBkgColor: node,
      activationBorderColor: outline,
      sequenceNumberColor: onFill,
      noteBkgColor: ground,
      noteBorderColor: quiet,
      noteTextColor: muted,
      // Entities
      rowOdd: node,
      rowEven: node,
      attributeBackgroundColorOdd: node,
      attributeBackgroundColorEven: node,
      // Gantt: every bar keeps a dark or light ground for the ink of its text, and its outline says its state.
      sectionBkgColor: node,
      sectionBkgColor2: node,
      altSectionBkgColor: ground,
      excludeBkgColor: ground,
      gridColor: quiet,
      taskBkgColor: ground,
      taskBorderColor: outline,
      taskTextColor: ink,
      taskTextDarkColor: ink,
      taskTextLightColor: ink,
      taskTextOutsideColor: ink,
      taskTextClickableColor: ink,
      activeTaskBkgColor: ground,
      activeTaskBorderColor: ink,
      doneTaskBkgColor: quiet,
      doneTaskBorderColor: quiet,
      critBkgColor: ground,
      critBorderColor: danger,
      todayLineColor: accent,
      vertLineColor: muted,
      // Timeline, mind map, kanban, treemap: neutral cards told apart by their place.
      ...numbered('cScale', SLOTS.section, [node]),
      ...numbered('cScalePeer', SLOTS.section, [outline]),
      ...numbered('cScaleInv', SLOTS.section, [outline]),
      ...numbered('cScaleLabel', SLOTS.section, [ink]),
      ...numbered('lineColor', SLOTS.section, [outline]),
      ...numbered('fillType', SLOTS.branch, [node]),
      // Git, whose first colour is also the root of a mind map
      ...numbered('git', SLOTS.branch, series),
      ...numbered('gitInv', SLOTS.branch, [ink]),
      ...numbered('gitBranchLabel', SLOTS.branch, [onFill]),
      commitLabelColor: muted,
      commitLabelFontSize: '12px',
      commitLabelBackground: ground,
      tagLabelColor: ink,
      tagLabelBackground: node,
      tagLabelBorder: outline,
      // Journey: the colour of a dot names the person in the legend.
      ...numbered('actor', 6, series),
      faceColor: node,
      // Charts
      ...numbered('pie', SLOTS.slice, series, 1),
      pieTitleTextSize: `${size + 2}px`,
      pieTitleTextColor: ink,
      pieSectionTextSize: `${size}px`,
      pieSectionTextColor: onFill,
      pieLegendTextSize: `${size}px`,
      pieLegendTextColor: ink,
      pieStrokeColor: ground,
      pieStrokeWidth: '3px',
      pieOuterStrokeColor: ground,
      pieOuterStrokeWidth: '0px',
      pieOpacity: '1',
      ...numbered('venn', SLOTS.branch, series, 1),
      quadrant1Fill: node,
      quadrant2Fill: node,
      quadrant3Fill: node,
      quadrant4Fill: node,
      quadrant1TextFill: muted,
      quadrant2TextFill: muted,
      quadrant3TextFill: muted,
      quadrant4TextFill: muted,
      quadrantPointFill: series[1],
      quadrantPointTextFill: ink,
      quadrantXAxisTextFill: muted,
      quadrantYAxisTextFill: muted,
      quadrantInternalBorderStrokeFill: quiet,
      quadrantExternalBorderStrokeFill: outline,
      quadrantTitleFill: ink,
      xyChart: {
        backgroundColor: ground,
        titleColor: ink,
        dataLabelColor: onFill,
        legendTextColor: ink,
        xAxisTitleColor: muted,
        xAxisLabelColor: muted,
        xAxisTickColor: quiet,
        xAxisLineColor: quiet,
        yAxisTitleColor: muted,
        yAxisLabelColor: muted,
        yAxisTickColor: quiet,
        yAxisLineColor: quiet,
        plotColorPalette: series.join(','),
      },
      radar: {
        axisColor: quiet,
        axisStrokeWidth: 1,
        axisLabelFontSize: size,
        curveOpacity: 0.16,
        curveStrokeWidth: 2,
        graticuleColor: quiet,
        graticuleOpacity: 0.18,
        graticuleStrokeWidth: 1,
        legendBoxSize: 12,
        legendFontSize: size,
      },
      packet: {
        startByteColor: muted,
        endByteColor: muted,
        labelColor: ink,
        titleColor: ink,
        blockStrokeColor: outline,
        blockFillColor: node,
        labelFontSize: `${size}px`,
      },
      // Architecture
      archEdgeColor: muted,
      archEdgeArrowColor: muted,
      archEdgeWidth: '1.25',
      archGroupBorderColor: quiet,
      archGroupBorderWidth: '1px',
    },
    // Mermaid scopes this stylesheet inside the SVG, where page CSS variables do not resolve.
    themeCSS: `
      /* The text is measured in the page, whose spacing it would inherit, and drawn in an image that has none. */
      text {
        letter-spacing: normal;
        word-spacing: normal;
      }
      /* Safari does not hand the alignment of a text down to its lines, which it draws too high in their box. */
      text[dominant-baseline] > tspan {
        dominant-baseline: inherit;
      }

      .node rect.label-container:not([rx]),
      .node rect.label-container:is([rx="0"], [rx="5"]),
      rect.actor {
        rx: ${cardRadius};
        ry: ${cardRadius};
      }
      .node > .label:not([class*="attribute"]) tspan,
      text.actor > tspan {
        font-weight: 500;
      }
      .flowchart-link {
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .flowchart-link.edge-thickness-normal {
        stroke-width: 1.25px;
      }
      marker[id$="-pointEnd"] .arrowMarkerPath,
      marker[id$="-pointStart"] .arrowMarkerPath {
        stroke-width: 0 !important;
        transform: translate(1px, 1px) scale(0.8);
      }
      .edgeLabel rect,
      .edgeLabel .label rect {
        fill: ${ground};
        rx: ${labelRadius};
        ry: ${labelRadius};
        opacity: 1;
      }
      .edgeLabel text,
      .edgeLabel tspan,
      .edgeTerminals text,
      .cluster-label text,
      .cluster-label tspan {
        fill: ${muted} !important;
      }
      .cluster > rect,
      .statediagram-cluster rect.outer {
        fill: ${token('--ink')} !important;
        fill-opacity: 0.025;
        stroke: ${quiet} !important;
        rx: 16px;
        ry: 16px;
      }
      .node.muted :is(rect, path, circle, ellipse, polygon):not(.label *) {
        stroke: ${quiet} !important;
      }
      .node.muted text,
      .node.muted tspan {
        fill: ${muted} !important;
      }
      .node.accent :is(rect, path, circle, ellipse, polygon):not(.label *) {
        stroke: ${accent} !important;
        stroke-width: 1.5px !important;
      }
      .node.success :is(rect, path, circle, ellipse, polygon):not(.label *) {
        stroke: ${token('--success')} !important;
        stroke-width: 1.5px !important;
      }
      .node.danger :is(rect, path, circle, ellipse, polygon):not(.label *) {
        stroke: ${danger} !important;
        stroke-width: 1.5px !important;
      }

      /* States: the library draws a second frame in a group, under its title, and starts every line of a wrapped name at
         the left. */
      .statediagram-cluster rect.inner {
        fill: none !important;
        stroke: none !important;
      }
      .statediagram-cluster .cluster-label text {
        transform: translateY(5px);
      }
      .statediagram-state > rect.basic + .label text {
        text-anchor: middle;
        transform: translateX(50%);
        transform-box: fill-box;
      }

      /* Architecture: the icons are drawn white on a blue square, in inline styles. */
      svg {
        overflow: visible;
      }
      svg > g > rect:first-child {
        fill: ${node} !important;
        stroke: ${outline} !important;
        stroke-width: 1.5px !important;
        rx: ${cardRadius};
        ry: ${cardRadius};
      }
      svg [style*="stroke: #fff"] {
        stroke: ${ink} !important;
      }
      svg [style*="fill: #fff"] {
        fill: ${ink} !important;
      }

      /* Mind map */
      .mindmap-node :is(rect, path, circle, polygon) {
        stroke: ${outline};
        stroke-width: 1px;
      }
      .mindmap-node.section-root :is(rect, path, circle, polygon) {
        fill: ${node} !important;
        stroke: ${ink};
      }
      .mindmap-node.section-root :is(text, tspan) {
        fill: ${ink} !important;
      }
      [class*="section-edge-"] {
        stroke: ${outline} !important;
        stroke-width: 1.5px !important;
      }

      /* Timeline */
      .timeline-node .node-bkg {
        stroke: ${outline};
        stroke-width: 1px;
      }
      .timeline-node line {
        stroke-width: 0 !important;
      }
      .lineWrapper line {
        stroke: ${muted} !important;
        stroke-width: 1.25px !important;
      }

      /* Treemap */
      .treemapSection:is(rect) {
        fill: ${node};
        fill-opacity: 1;
        stroke: ${quiet};
        stroke-width: 1px;
        stroke-opacity: 1;
        rx: ${cardRadius};
      }
      .treemapLeaf {
        fill: ${ground};
        fill-opacity: 1;
        stroke: ${outline};
        stroke-width: 1px;
        rx: ${token('--radius-md')};
      }

      /* Journey */
      rect.journey-section,
      rect.task:not([id]) {
        stroke: ${outline};
      }
      circle:is([class^="actor-"]) {
        stroke: ${node};
      }
      .face {
        stroke: ${outline} !important;
      }

      /* Radar */
      .radarGraticule {
        fill: none !important;
        stroke-opacity: 1;
      }
${series
  .map(
    (colour: string, index: number): string => `
      .radarCurve-${index},
      .radarLegendBox-${index} {
        fill: ${colour} !important;
        stroke: ${colour} !important;
      }`,
  )
  .join('')}

      /* Sequence: the frame of a box has the drop shadow of the library. A colour of the author is a tint, on which
         the labels can be read in both themes. */
      rect.rect {
        fill-opacity: 0.16;
        filter: none !important;
        stroke: ${quiet} !important;
      }
      /* The name of a stick figure, the only one drawn with four lines, stands against its feet. */
      .actor-man:has(> line:nth-of-type(4)) > text {
        transform: translateY(3px);
      }
      /* The line of a participant stops around a label that reaches it, or crosses it. */
      .messageText,
      .loopText,
      .loopText > tspan {
        paint-order: stroke;
        stroke: ${ground};
        stroke-width: 9px;
        stroke-linejoin: round;
      }
      /* A block coloured by the author is another ground, on which a label would carry a patch of this one. */
      ${COLOURED_BLOCK} ~ .messageText,
      ${COLOURED_BLOCK} ~ g .loopText,
      ${COLOURED_BLOCK} ~ g .loopText > tspan {
        stroke: none;
      }

      /* Entities: the circle of « zero » is filled in white. */
      .marker.er circle {
        fill: ${ground};
      }

      /* Gantt */
      .grid .tick line {
        stroke: ${quiet};
      }
      .grid .tick text {
        fill: ${muted};
        font-size: 12px;
      }

      /* Git */
      path.arrow {
        stroke-width: 4px;
      }

      /* Sankey, whose nodes only take a list of colours of the library */
      .nodes > .node[id^="node-"] > rect {
        fill: ${muted};
      }
      .links path {
        stroke-opacity: 0.35;
      }

      /* C4 and journey, whose lines and labels have fixed colours */
      text[fill="#444444"] {
        fill: ${muted};
      }
      [stroke="#444444"] {
        stroke: ${muted};
      }
      line[stroke-width="4"] {
        stroke: ${muted};
        stroke-width: 1.5px;
      }
    `,
  };
}
