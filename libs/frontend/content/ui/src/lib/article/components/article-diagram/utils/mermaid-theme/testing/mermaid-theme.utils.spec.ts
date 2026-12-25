import { mermaidTheme } from '@internal/content-web-ui/lib/article/components/article-diagram/utils/mermaid-theme/mermaid-theme.utils';

/** Each token stands for its own name. */
const theme: ReturnType<typeof mermaidTheme> = mermaidTheme(
  (name: string): string => `<${name}>`,
  true,
  15,
);

describe('mermaidTheme', (): void => {
  it('sets every numbered colour that Mermaid would otherwise derive', (): void => {
    const names: string[] = Object.keys(theme.themeVariables);
    for (const [name, count, first] of [
      ['cScale', 12, 0],
      ['cScaleLabel', 12, 0],
      ['pie', 12, 1],
      ['git', 8, 0],
      ['gitBranchLabel', 8, 0],
      ['fillType', 8, 0],
      ['actor', 6, 0],
    ] as const)
      for (let index: number = first; index < count + first; index++)
        expect(names).toContain(`${name}${index}`);
    expect(JSON.stringify(theme.themeVariables)).not.toContain('undefined');
  });

  it('measures the text without the letter spacing of the page, which its image does not have', (): void => {
    expect(theme.themeCSS).toMatch(/^\s*text {\s*letter-spacing: normal;\s*word-spacing: normal;/m);
  });

  it('replaces the white circles and the shadows that the library sets', (): void => {
    expect(theme.themeCSS).toMatch(/\.marker\.er circle {\s*fill: <--surface-raised>;/);
    expect(theme.themeCSS).toMatch(
      /rect\.rect {\s*fill-opacity: 0\.16;\s*filter: none !important;/,
    );
  });

  it('draws a group of states like a group of nodes, and centres the lines of a plain name only', (): void => {
    expect(theme.themeCSS).toMatch(
      /\.cluster > rect,\s*\.statediagram-cluster rect\.outer {\s*fill: <--ink> !important;/,
    );
    expect(theme.themeCSS).toMatch(
      /\.statediagram-cluster rect\.inner {\s*fill: none !important;\s*stroke: none !important;/,
    );
    const drawing: HTMLElement = document.createElement('div');
    const selector: string =
      /([^{}*/]*) \{\s*text-anchor: middle;\s*transform: translateX\(50%\);/
        .exec(theme.themeCSS)?.[1]
        ?.trim() ?? '';
    // A state with a description places its two texts itself.
    drawing.innerHTML = `<g class="node statediagram-state"><rect class="basic"></rect><g class="label"><g><text>Publié</text></g></g></g>
      <g class="node statediagram-state"><g><rect class="outer title-state"></rect></g><g class="label"><g><text>En revue</text></g></g></g>`;
    expect(
      [...drawing.querySelectorAll(selector)].map(
        (name: Element): string | null => name.textContent,
      ),
    ).toEqual(['Publié']);
  });

  it('moves the name of a stick figure away from its feet, and no other name', (): void => {
    const drawing: HTMLElement = document.createElement('div');
    const selector: string =
      /([^{}*/]*) \{\s*transform: translateY\(3px\);/.exec(theme.themeCSS)?.[1]?.trim() ?? '';
    drawing.innerHTML = `<g class="actor-man">${'<line></line>'.repeat(4)}<circle></circle><text>Visiteur</text></g>
      <g class="actor-man">${'<line></line>'.repeat(2)}<circle></circle><text>Frontière</text></g>`;
    expect(
      [...drawing.querySelectorAll(selector)].map(
        (name: Element): string | null => name.textContent,
      ),
    ).toEqual(['Visiteur']);
  });

  it('clears the line of a participant around the label of a message, except on a coloured block', (): void => {
    expect(theme.themeCSS).toMatch(
      /\.messageText,\s*\.loopText,\s*\.loopText > tspan {\s*paint-order: stroke;\s*stroke: <--surface-raised>;/,
    );
    const drawing: HTMLElement = document.createElement('div');
    const coloured: string =
      /([^{}]*) \{\s*stroke: none;/.exec(theme.themeCSS)?.[1]?.replace(/\/\*[^]*\*\//, '') ?? '';
    const cleared = (): boolean[] =>
      [...drawing.querySelectorAll('.messageText, .loopText')].map(
        (label: Element): boolean => !label.matches(coloured),
      );
    const labels: string = '<text class="messageText"></text><g><text class="loopText"></text></g>';
    drawing.innerHTML = `<g><rect class="rect" fill="transparent"></rect></g>${labels}`;
    expect(cleared()).toEqual([true, true]);
    drawing.innerHTML = `<rect class="rect" fill="rgb(1, 2, 3)"></rect>${labels}`;
    expect(cleared()).toEqual([false, false]);
    drawing.innerHTML = `<g><rect class="rect" fill="rgb(1, 2, 3)"></rect></g>${labels}`;
    expect(cleared()).toEqual([false, false]);
  });

  it.each([
    ['accent', '<--aurora-violet>'],
    ['success', '<--success>'],
    ['danger', '<--danger>'],
    ['muted', '<--border-control>'],
  ])('gives the class %s of the author its outline', (name: string, colour: string): void => {
    expect(theme.themeCSS).toMatch(
      new RegExp(`\\.node\\.${name} :is\\([^{]*{\\s*stroke: ${colour} !important`),
    );
  });
});
