import { SITE_MARK } from '@internal/web-shell/lib/layout/site-layout/components/site-logo/constants/site-mark.constants';

/**
 * Function siteIconUri
 *
 * @description
 * Draws the icon of the site in the hues of a technology. An icon reads nothing of the page: it carries the rule of the
 * `--brand*` tokens, and follows the theme of the browser, where it stands, not the one of the site.
 *
 * @param {readonly [string, string]} hues - Two CSS colours; `var(--fg)` is the ink of the theme.
 *
 * @returns {string} Address of the drawing, as a `data:` URI.
 */
export function siteIconUri([from, to]: readonly [string, string]): string {
  const bands: readonly (readonly [path: string, hue: string])[] = [
    [SITE_MARK.top, from],
    [SITE_MARK.middle, `color-mix(in srgb,${from},${to})`],
    [SITE_MARK.bottom, to],
  ];
  const fills = (paint: (hue: string) => string): string =>
    bands.map(([, hue], index: number): string => `.b${index}{fill:${paint(hue)}}`).join('');
  const style: string = [
    'svg{--fg:#f8f8f8;--l:max(l,.68)}',
    '@media(prefers-color-scheme:light){svg{--fg:#0a0a0a;--l:min(l,.58)}}',
    fills((hue: string): string => hue),
    `@supports(color:oklch(from red l c h)){${fills((hue: string): string => `oklch(from ${hue} var(--l) c h)`)}}`,
  ].join('');
  const paths: string = bands
    .map(([path], index: number): string => `<path class="b${index}" d="${path}"/>`)
    .join('');
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style>${style}</style><g transform="rotate(-14 50 50)">${paths}</g></svg>`,
  )}`;
}
