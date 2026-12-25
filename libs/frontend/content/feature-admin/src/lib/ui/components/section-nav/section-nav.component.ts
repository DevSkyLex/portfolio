import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  afterNextRender,
  afterRenderEffect,
  inject,
  input,
  signal,
  untracked,
  type InputSignal,
  type WritableSignal,
} from '@angular/core';
import { Location } from '@angular/common';
import type { SectionLink } from '@internal/content-web-feature-admin/lib/models/section-link/section-link.interface';

/**
 * Constant REACHED_OFFSET
 *
 * @description
 * Distance in pixels from the top of the window at which a heading counts as reached: the 128 px where
 * a link stops it (`scroll-mt-32`, under a page header with its row), with a margin for the first
 * lines of the section.
 *
 * @type {number}
 */
const REACHED_OFFSET: number = 160;

/**
 * Constant RELEASE_EVENTS
 *
 * @description
 * Events that give the current section back to the scroll position after a link was followed: the end
 * of its scroll, or the owner moving the page meanwhile.
 *
 * @type {readonly string[]}
 */
const RELEASE_EVENTS: readonly string[] = [
  'scrollend',
  'wheel',
  'touchmove',
  'pointerdown',
  'keydown',
];

/**
 * Component SectionNavComponent
 * @class SectionNavComponent
 *
 * @description
 * In-page navigation of a long form, in the `uiPageHeaderTabs` row of its page: one link per section,
 * drawn like the tabs of the other pages, but every section stays in the page. `aria-current` follows
 * the section in view, the last one at the end of the page. A link scrolls to its heading and focuses
 * it, so that the next Tab enters the section; the address and the history do not change, and the
 * scroll is smooth only as the document's own rule allows (reduced motion jumps). A modified click
 * keeps the browser's behaviour.
 */
@Component({
  selector: 'content-section-nav',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex shrink-0' },
  template: `
    <nav class="flex" [attr.aria-label]="label()">
      <ul class="flex shrink-0 gap-6" role="list">
        @for (section of sections(); track section.id) {
          <li class="flex shrink-0">
            <a
              class="relative inline-flex h-10 items-center rounded-sm border border-transparent text-control font-medium whitespace-nowrap text-fg-muted outline-4 outline-offset-0 outline-transparent transition-[color,border-color] duration-(--dur-pop) ease-orbit after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:origin-right after:scale-x-0 after:rounded-full after:bg-fill after:transition-transform after:duration-(--dur-roll) after:ease-orbit after:content-[''] hover:text-fg not-aria-[current=location]:hover:after:origin-left not-aria-[current=location]:hover:after:scale-x-100 not-aria-[current=location]:hover:after:bg-border-strong focus-visible:border-fg/55 focus-visible:outline-fg/12 aria-[current=location]:text-fg aria-[current=location]:after:origin-left aria-[current=location]:after:scale-x-100 aria-[current=location]:after:bg-brand motion-reduce:transition-none motion-reduce:after:transition-none"
              [attr.href]="href(section.id)"
              [attr.aria-current]="section.id === current() ? 'location' : null"
              (click)="open($event, section.id)"
              >{{ section.title }}</a
            >
          </li>
        }
      </ul>
    </nav>
  `,
})
export class SectionNavComponent {
  // #region Properties
  /**
   * Property sections
   * @readonly
   *
   * @description
   * Sections of the form, in page order.
   *
   * @type {InputSignal<readonly SectionLink[]>}
   */
  public readonly sections: InputSignal<readonly SectionLink[]> =
    input.required<readonly SectionLink[]>();

  /**
   * Property label
   * @readonly
   *
   * @description
   * Accessible name of the navigation.
   *
   * @type {InputSignal<string>}
   */
  public readonly label: InputSignal<string> = input.required<string>();

  /**
   * Property current
   * @readonly
   *
   * @description
   * Id of the section in view.
   *
   * @type {WritableSignal<string | null>}
   */
  protected readonly current: WritableSignal<string | null> = signal<string | null>(null);

  /**
   * Property followed
   *
   * @description
   * Whether a link was followed and its scroll still runs: the sections it passes do not light up.
   *
   * @type {boolean}
   */
  private followed: boolean = false;

  /**
   * Property document
   * @readonly
   *
   * @description
   * Document holding the section headings.
   *
   * @type {Document}
   */
  private readonly document: Document = inject<Document>(DOCUMENT);

  /**
   * Property location
   * @readonly
   *
   * @description
   * Address of the page, which the links complete: with the application's `base`, a bare fragment would
   * open its root.
   *
   * @type {Location}
   */
  private readonly location: Location = inject<Location>(Location);
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Follows the scroll position from the first render, and again when the sections change.
   */
  public constructor() {
    const lifetime: DestroyRef = inject<DestroyRef>(DestroyRef);
    afterNextRender((): void => this.watch(lifetime));
    afterRenderEffect({
      read: (): void => {
        this.sections();
        untracked((): void => this.follow());
      },
    });
  }
  // #endregion

  // #region Methods
  /**
   * Method href
   * @method href
   *
   * @description
   * Address of a section, for a new tab or a copied link.
   *
   * @param {string} id - Id of the section heading.
   *
   * @returns {string} Address of the page with the fragment.
   */
  protected href(id: string): string {
    return `${this.location.prepareExternalUrl(this.location.path())}#${id}`;
  }

  /**
   * Method open
   * @method open
   *
   * @description
   * Scrolls to a section and focuses its heading.
   *
   * @param {MouseEvent} event - Click on the link, or Enter.
   * @param {string} id - Id of the section heading.
   */
  protected open(event: MouseEvent, id: string): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
      return;
    const heading: HTMLElement | null = this.document.getElementById(id);
    if (!heading) return;
    event.preventDefault();
    this.followed = true;
    this.current.set(id);
    heading.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  }

  /**
   * Method watch
   * @method watch
   *
   * @description
   * Listens to the scroll and the size of the window (passive listeners, one read per event).
   *
   * @param {DestroyRef} lifetime - Lifetime of the navigation, which removes the listeners.
   */
  private watch(lifetime: DestroyRef): void {
    const view: (Window & typeof globalThis) | null = this.document.defaultView;
    if (!view) return;
    const follow = (): void => this.follow();
    const release = (): void => {
      this.followed = false;
    };
    view.addEventListener('scroll', follow, { passive: true });
    view.addEventListener('resize', follow, { passive: true });
    for (const type of RELEASE_EVENTS) view.addEventListener(type, release, { passive: true });
    lifetime.onDestroy((): void => {
      view.removeEventListener('scroll', follow);
      view.removeEventListener('resize', follow);
      for (const type of RELEASE_EVENTS) view.removeEventListener(type, release);
    });
  }

  /**
   * Method follow
   * @method follow
   *
   * @description
   * Marks the last section whose heading has been reached, the first one before any, or the last one
   * once the page is at its end, where a short section cannot reach the top.
   */
  private follow(): void {
    const view: (Window & typeof globalThis) | null = this.document.defaultView;
    if (this.followed || !view) return;
    const sections: readonly SectionLink[] = this.sections();
    const { scrollHeight }: HTMLElement = this.document.documentElement;
    const ended: boolean =
      scrollHeight > view.innerHeight && view.scrollY + view.innerHeight >= scrollHeight - 1;
    const reached: readonly SectionLink[] = sections.filter(
      ({ id }: SectionLink): boolean =>
        (this.document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <=
        REACHED_OFFSET,
    );
    const current: SectionLink | undefined = (ended ? sections : reached).at(-1) ?? sections[0];
    this.current.set(current?.id ?? null);
  }
  // #endregion
}
