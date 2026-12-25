import type { ArticleCodeTokenKind } from '@vfortin/content-web-model';

/**
 * Constant ARTICLE_TYPOGRAPHY
 *
 * @description
 * Classes of every node of an article document (D40), shared by the public renderer and the
 * administrator editor so that the editor shows the published look. The heading sizes follow the
 * article titles of the "Portfolio — One page v2" mockup and need a `@container/page` ancestor.
 *
 * `codeBlock` is a whole code box (the editor's `<pre>`); the public page frames its code in
 * `codeFrame`, a header row (language, copy button and status) above `codePre`. `codeTokens` colours
 * the highlighted runs by kind with text tokens of 4.5:1 or more on `surface-raised` in both themes
 * (the light aurora cyan, 4.3:1, is left out).
 */
export const ARTICLE_TYPOGRAPHY = {
  flow: 'flex flex-col gap-4',
  h2: 'scroll-mt-28 font-display text-d2 text-balance text-fg @max-[48rem]/page:text-d2-sm',
  h3: 'scroll-mt-28 pt-2 font-display text-d3 text-balance text-fg',
  paragraph: 'text-body text-pretty',
  bulletList: 'flex flex-col gap-3',
  bulletItem:
    'relative pl-[1.375rem] text-body text-pretty text-fg before:absolute before:top-[calc(0.5lh-0.1875rem)] before:left-0.5 before:size-1.5 before:rounded-full before:bg-brand',
  orderedList: 'flex list-decimal flex-col gap-3 pl-6 marker:text-fg-muted',
  orderedItem: 'pl-1 text-body text-pretty text-fg',
  nestedList: 'mt-3',
  blockquote: 'flex flex-col gap-3 border-l-2 border-border-strong pl-6 text-fg-muted',
  codeBlock:
    'w-full overflow-x-auto rounded-xl border border-border bg-surface-raised p-5 font-mono text-[0.8125rem]/6 text-fg',
  codeFrame:
    'flex w-full flex-col overflow-hidden rounded-xl border border-border bg-surface-raised',
  codeHeader: 'flex min-h-10 items-center gap-3 border-b border-border py-1.5 pr-1.5 pl-5',
  codeLanguage: 'font-mono text-xs/5 text-fg-muted',
  codeStatus: 'ml-auto text-xs/5 text-fg-muted',
  codePre:
    'overflow-x-auto rounded-b-xl p-5 font-mono text-[0.8125rem]/6 text-fg focus-visible:-outline-offset-3',
  codeTokens: {
    keyword: 'text-aurora-violet',
    string: 'text-success-ink',
    number: 'text-warning-ink',
    literal: 'text-warning-ink',
    comment: 'text-fg-faint italic',
    function: 'text-aurora-blue',
    type: 'text-aurora-blue',
    variable: 'text-aurora-pink',
    property: 'text-aurora-pink',
    operator: 'text-fg-muted',
    punctuation: 'text-fg-muted',
    tag: 'text-danger-ink',
    attribute: 'text-warning-ink',
    meta: 'text-fg-muted',
  } satisfies Readonly<Record<ArticleCodeTokenKind, string>>,
  inlineCode: 'rounded-xs bg-surface-raised px-1.5 py-0.5 font-mono text-[0.85em] text-fg',
  bold: 'font-semibold text-fg',
  italic: 'italic',
  link: 'text-fg underline decoration-fg-muted/60 underline-offset-4 transition-[text-decoration-color] duration-(--dur-pop) ease-orbit hover:decoration-current motion-reduce:transition-none',
  horizontalRule: 'my-4 border-0 border-t border-border',
  figure: 'm-0 flex flex-col gap-3 py-2',
  image: 'h-auto w-full rounded-xl border border-border bg-surface-raised',
  caption: 'text-sm/5 text-fg-muted',
} as const;
