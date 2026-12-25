import { NgTemplateOutlet } from '@angular/common';
import {
  afterNextRender,
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  type ElementRef,
  inject,
  input,
  type InputSignal,
  type Signal,
  signal,
  viewChild,
  type WritableSignal,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import type { Subscription } from 'rxjs';
import type { NavItem } from '@internal/web-shell/lib/layout/site-layout/models/nav-item/nav-item.interface';

/** Place of the bar under the entries, in pixels; the top is 0 on the last line. */
interface Place {
  readonly left: number;
  readonly top: number;
  readonly width: number;
}

/**
 * Component SiteNavComponent
 * @class SiteNavComponent
 *
 * @description
 * Navigation of the header on a wide window. Its words come up once with the page and roll under the pointer; a bar in
 * the active colour slides to the entry being read (D60).
 */
@Component({
  selector: 'app-site-nav',
  imports: [NgTemplateOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './site-nav.component.html',
})
export class SiteNavComponent {
  // #region Properties
  /** Sections of the home page, in their order. */
  public readonly sections: InputSignal<readonly NavItem[]> = input.required<readonly NavItem[]>();

  /** Fragment of the section being read. */
  public readonly active: InputSignal<string | null> = input.required<string | null>();

  /** Label of the articles page, the one entry of the navigation that is a page of its own (D58). */
  public readonly articlesLabel: InputSignal<string> = input.required<string>();

  /** Whether entries without room on the line take a second one, which the header holds too. */
  public readonly wraps: InputSignal<boolean> = input<boolean>(false);

  /** List whose entries are measured. */
  private readonly list: Signal<ElementRef<HTMLElement>> =
    viewChild.required<ElementRef<HTMLElement>>('list');

  /** Place of the bar; `null` on the server, while the navigation is hidden and when no entry is current. */
  protected readonly mark: WritableSignal<Place | null> = signal<Place | null>(null, {
    equal: (a: Place | null, b: Place | null): boolean =>
      a?.left === b?.left && a?.top === b?.top && a?.width === b?.width,
  });

  /** Classes of the entries. */
  protected readonly link: string =
    'group/nav inline-flex h-9 items-center rounded-xs text-[0.9375rem]/5 text-fg-muted transition-colors duration-(--dur-pop) ease-orbit hover:text-fg aria-[current=true]:text-fg motion-reduce:transition-none';
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Moves the bar once the current entry has changed, and again when the words change their width.
   */
  public constructor() {
    const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
    const router: Router = inject<Router>(Router);
    const view: (Window & typeof globalThis) | null = inject<Document>(DOCUMENT).defaultView;
    afterRenderEffect({
      read: (): void => {
        this.active();
        this.sections();
        this.place();
      },
    });
    afterNextRender((): void => {
      // The articles page marks its own link, a moment after the navigation.
      const navigation: Subscription = router.events.subscribe((event): void => {
        if (event instanceof NavigationEnd) view?.setTimeout((): void => this.place());
      });
      const observer: ResizeObserver | null = view?.ResizeObserver
        ? new view.ResizeObserver((): void => this.place())
        : null;
      observer?.observe(this.list().nativeElement);
      destroyRef.onDestroy((): void => {
        navigation.unsubscribe();
        observer?.disconnect();
      });
    });
  }
  // #endregion

  // #region Methods
  /** Reads the place of the current entry in the row. */
  private place(): void {
    const list: HTMLElement = this.list().nativeElement;
    const entry: HTMLElement | null = list.querySelector<HTMLElement>('a[aria-current="true"]');
    this.mark.set(
      entry && entry.offsetWidth > 0
        ? {
            left: entry.offsetLeft,
            top: entry.offsetTop + entry.offsetHeight - list.offsetHeight,
            width: entry.offsetWidth,
          }
        : null,
    );
  }
  // #endregion
}
