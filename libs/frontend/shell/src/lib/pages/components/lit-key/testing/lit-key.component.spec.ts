import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { LitKeyComponent } from '@internal/web-shell/lib/pages/components/lit-key/lit-key.component';

describe('LitKeyComponent', (): void => {
  async function render(inputs: Record<string, unknown> = {}): Promise<HTMLElement> {
    const fixture: ComponentFixture<LitKeyComponent> = TestBed.createComponent(LitKeyComponent);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('says to its styles whether it is down and where its light comes from', async (): Promise<void> => {
    const up: HTMLElement = await render();
    expect([up.hasAttribute('data-down'), up.hasAttribute('data-light')]).toEqual([false, false]);
    expect((await render({ down: true })).hasAttribute('data-down')).toBe(true);
    expect((await render({ light: 'left' })).getAttribute('data-light')).toBe('left');
    expect(up.getAttribute('aria-hidden')).toBe('true');
  });

  it('paints with definitions of its own, also beside other keys', async (): Promise<void> => {
    const keys: readonly HTMLElement[] = [await render(), await render()];
    const ids = (key: HTMLElement): string[] =>
      [...key.querySelectorAll('[id]')].map(({ id }: Element): string => id);
    expect(new Set(keys.flatMap(ids)).size).toBe(16);
    for (const key of keys) {
      const used: string[] = [...key.querySelectorAll('[fill], [stroke], [filter]')]
        .flatMap((shape: Element): (string | null)[] =>
          ['fill', 'stroke', 'filter'].map((name: string): string | null =>
            shape.getAttribute(name),
          ),
        )
        .flatMap((value: string | null): string[] => value?.match(/(?<=url\(#)[^)]+/) ?? []);
      expect(new Set(used)).toEqual(new Set(ids(key)));
    }
  });
});
