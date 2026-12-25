import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { LinkKeysComponent } from '@internal/web-shell/lib/pages/maintenance-page/components/link-keys/link-keys.component';
import type { KeyLink } from '@internal/web-shell/lib/pages/maintenance-page/components/link-keys/models/key-link.interface';

const EMAIL: KeyLink = {
  kind: 'email',
  href: 'mailto:morgan@example.com',
  label: 'morgan@example.com',
};

function profile(kind: string): KeyLink {
  return { kind, href: `https://example.com/${kind}`, label: kind };
}

describe('LinkKeysComponent', (): void => {
  let fixture: ComponentFixture<LinkKeysComponent>;

  async function render(links: readonly KeyLink[]): Promise<void> {
    fixture = TestBed.createComponent(LinkKeysComponent);
    fixture.componentRef.setInput('links', links);
    await fixture.whenStable();
  }

  function links(): readonly HTMLAnchorElement[] {
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('a')];
  }

  /** Each key: `down`, the side that it is lit from, or nothing. */
  function lights(): (string | null)[] {
    return links().map((link: HTMLAnchorElement): string | null => {
      const key: Element | null = link.querySelector('app-lit-key');
      return key?.hasAttribute('data-down') ? 'down' : (key?.getAttribute('data-light') ?? null);
    });
  }

  async function send(index: number, event: Event): Promise<void> {
    links()[index]?.dispatchEvent(event);
    await fixture.whenStable();
  }

  it('gives each link a key and its name, the e-mail down in the middle', async (): Promise<void> => {
    await render([EMAIL, profile('github'), profile('linkedin')]);
    expect(
      links().map((link: HTMLAnchorElement): (string | null | undefined)[] => [
        link.getAttribute('href'),
        link.textContent?.trim(),
      ]),
    ).toEqual([
      ['https://example.com/github', 'github'],
      ['mailto:morgan@example.com', 'E-mail'],
      ['https://example.com/linkedin', 'linkedin'],
    ]);
    expect(lights()).toEqual(['right', 'down', 'left']);
  });

  it('gives the light to the key under the pointer or that has the focus, and back', async (): Promise<void> => {
    await render([profile('github'), profile('linkedin'), EMAIL]);
    await send(0, new Event('pointerenter'));
    expect(lights()).toEqual(['down', 'left', null]);
    fixture.nativeElement.querySelector('ul').dispatchEvent(new Event('pointerleave'));
    await fixture.whenStable();
    expect(lights()).toEqual(['right', 'down', 'left']);
    await send(2, new FocusEvent('focusin', { bubbles: true }));
    expect(lights()).toEqual([null, 'right', 'down']);
    await send(2, new FocusEvent('focusout', { bubbles: true }));
    expect(lights()).toEqual(['right', 'down', 'left']);
  });

  it('lights its line only when the keys take several, and the first key without an e-mail', async (): Promise<void> => {
    const kinds: readonly string[] = ['github', 'linkedin', 'malt', 'website'];
    await render([...kinds.map(profile), EMAIL]);
    // Three on the first line, whose last one is the e-mail.
    expect(links()[2]?.getAttribute('href')).toBe(EMAIL.href);
    expect(lights()).toEqual([null, 'right', 'down', null, null]);
    await render(kinds.slice(0, 2).map(profile));
    expect(lights()).toEqual(['down', 'left']);
  });
});
