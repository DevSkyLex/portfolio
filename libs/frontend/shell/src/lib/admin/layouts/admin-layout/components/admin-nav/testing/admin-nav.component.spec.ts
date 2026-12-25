import { ChangeDetectionStrategy, Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AdminNavComponent } from '@internal/web-shell/lib/admin/layouts/admin-layout/components/admin-nav/admin-nav.component';
import type { AdminLinkGroup } from '@internal/web-shell/lib/admin/layouts/admin-layout/models/admin-link/admin-link-group.interface';

/** Three sections in two groups. */
const GROUPS: readonly AdminLinkGroup[] = [
  { id: 'main', label: '', links: [{ path: '/admin/messages', label: 'Messages', icon: '' }] },
  {
    id: 'content',
    label: 'Contenu',
    links: [
      { path: '/admin/articles', label: 'Articles', icon: '' },
      { path: '/admin/faq', label: 'FAQ', icon: '' },
    ],
  },
] as unknown as readonly AdminLinkGroup[];

/** Side of a row, and the top of each one: a group title stands above the second. */
const TOPS: Readonly<Record<string, number>> = { Messages: 0, Articles: 80, FAQ: 118 };

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: '' })
class PageComponent {}

describe('AdminNavComponent', (): void => {
  let fixture: ComponentFixture<AdminNavComponent>;
  /** Height of the rows: 0 while the menu is folded. */
  let height: number;

  beforeEach((): void => {
    height = 36;
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation((): number => height);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ): DOMRect {
      const name: string = this.textContent?.trim().split(' ')[0] ?? '';
      // The list itself starts 20 px under the top of the window.
      return new DOMRect(0, 20 + (this.tagName === 'A' ? (TOPS[name] ?? 0) : 0), 200, height);
    });
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: '**', component: PageComponent }])],
    });
  });

  afterEach((): void => {
    vi.restoreAllMocks();
  });

  async function render(url: string, unread: number | null = null): Promise<HTMLElement> {
    await TestBed.inject<Router>(Router).navigateByUrl(url);
    fixture = TestBed.createComponent(AdminNavComponent);
    fixture.componentRef.setInput('groups', GROUPS);
    fixture.componentRef.setInput('rail', false);
    fixture.componentRef.setInput('unread', unread);
    await fixture.whenStable();
    // The mark of the current link is set in a microtask, and seen by an observer in another one.
    await new Promise((resolve): void => void setTimeout(resolve));
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  function key(): HTMLElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('ui-key');
  }

  it('names its groups and marks the current section', async (): Promise<void> => {
    const root: HTMLElement = await render('/admin/articles');
    expect(root.querySelector('nav')?.getAttribute('aria-label')).toBe('Administration');
    expect(root.querySelector('a[aria-current="page"]')?.textContent?.trim()).toBe('Articles');
    const lists: readonly HTMLUListElement[] = [...root.querySelectorAll('ul')];
    expect(lists.map((list): string | null => list.getAttribute('aria-labelledby'))).toEqual([
      null,
      'admin-nav-content',
    ]);
    expect(root.querySelector('#admin-nav-content')?.textContent?.trim()).toBe('Contenu');
  });

  it('puts the same key under the icon of the current section, and slides it to the next one', async (): Promise<void> => {
    await render('/admin/articles');
    const first: HTMLElement | null = key();
    // Centred on a row of 36 px.
    expect(first?.style.transform).toBe('translateY(83px)');
    await TestBed.inject<Router>(Router).navigateByUrl('/admin/faq');
    await vi.waitFor(async (): Promise<void> => {
      await fixture.whenStable();
      expect(key()?.style.transform).toBe('translateY(121px)');
    });
    expect(key()).toBe(first);
  });

  it('leaves the key out on a page of no section and while the menu is folded', async (): Promise<void> => {
    await render('/admin/other');
    expect(key()).toBeNull();
    height = 0;
    await render('/admin/articles');
    expect(key()).toBeNull();
  });

  it('shows the messages not read yet on their section only', async (): Promise<void> => {
    const root: HTMLElement = await render('/admin/articles', 1);
    const words = (): (string | undefined)[] =>
      [...root.querySelectorAll('a')].map((link: HTMLAnchorElement): string | undefined =>
        link.textContent?.replace(/\s+/g, ' ').trim(),
      );
    expect(words()).toEqual(['Messages 1 non lu', 'Articles', 'FAQ']);
    fixture.componentRef.setInput('unread', 3);
    await fixture.whenStable();
    expect(words()[0]).toBe('Messages 3 non lus');
    fixture.componentRef.setInput('unread', 0);
    await fixture.whenStable();
    expect(words()[0]).toBe('Messages');
  });
});
