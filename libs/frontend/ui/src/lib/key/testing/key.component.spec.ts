import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { KeyComponent } from '@internal/ui/lib/key/key.component';

/** Any drawing: what stands on the face does not matter here. */
const GLYPH: string = '<svg viewBox="0 0 24 24"><path d="M4 12h16" /></svg>';

describe('KeyComponent', (): void => {
  async function render(inputs: Record<string, unknown> = {}): Promise<HTMLElement> {
    const fixture: ComponentFixture<KeyComponent> = TestBed.createComponent(KeyComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('carries an icon in the colour of the site and stays out of the reading order', async (): Promise<void> => {
    const key: HTMLElement = await render({ icon: GLYPH });
    expect(key.getAttribute('aria-hidden')).toBe('true');
    expect(key.getAttribute('data-slot')).toBe('key');
    expect(key.querySelector('span ng-icon svg')).not.toBeNull();
    expect(key.firstElementChild?.classList).toContain('text-brand');
  });

  it('is an empty key without an icon', async (): Promise<void> => {
    const key: HTMLElement = await render();
    expect(key.querySelector('ng-icon')).toBeNull();
    expect(key.children).toHaveLength(1);
  });

  it('takes a size, and the classes of its place over its own', async (): Promise<void> => {
    expect((await render()).classList).toContain('w-12');
    const small: HTMLElement = await render({ size: 'sm', class: 'absolute bg-surface' });
    expect(small.classList).toContain('w-7');
    expect(small.classList).toContain('absolute');
    expect(small.classList).toContain('bg-surface');
    expect(small.classList).not.toContain('bg-border-control');
  });
});
