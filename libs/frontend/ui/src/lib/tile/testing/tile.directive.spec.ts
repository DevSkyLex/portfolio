import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { TileDirective } from '@internal/ui/lib/tile/tile.directive';

/** Two tiles side by side. */
@Component({
  selector: 'ui-tile-host',
  imports: [TileDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="p-6" uiTile>Un</div>
    <div uiTile>Deux</div>
  `,
})
class TileHostComponent {}

/** Tiles of 200 by 100 px, 20 px apart, and what each one says of the pointer. */
async function render(): Promise<{
  fixture: ComponentFixture<TileHostComponent>;
  tiles: HTMLElement[];
  light: (tile: HTMLElement | undefined) => string[];
}> {
  const fixture: ComponentFixture<TileHostComponent> = TestBed.createComponent(TileHostComponent);
  await fixture.whenStable();
  const tiles: HTMLElement[] = [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[data-slot="tile"]'),
  ];
  tiles.forEach((tile: HTMLElement, index: number): void => {
    vi.spyOn(tile, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100 + index * 220, 50, 200, 100),
    );
  });
  return {
    fixture,
    tiles,
    light: (tile: HTMLElement | undefined): string[] =>
      ['--rim', '--rim-x', '--rim-y'].map(
        (name: string): string => tile?.style.getPropertyValue(name) ?? '',
      ),
  };
}

const move = (clientX: number, clientY: number): boolean =>
  document.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY }));

describe('TileDirective', (): void => {
  it('keeps the classes of its consumer beside its own ground', async (): Promise<void> => {
    const { tiles } = await render();
    expect(tiles).toHaveLength(2);
    expect(tiles[0]?.classList).toContain('p-6');
    expect(tiles[0]?.classList).toContain('bg-surface-raised');
    expect(tiles[0]?.classList).toContain('before:grain');
    expect(tiles[0]?.classList).toContain('after:edge-light');
  });

  it('lights its edge beside the pointer, and the one of a near neighbour too', async (): Promise<void> => {
    const { tiles, light } = await render();
    expect(light(tiles[0])).toEqual(['', '', '']);
    move(272, 60);
    expect(light(tiles[0])).toEqual(['1.00', '172px', '10px']);
    expect(light(tiles[1])).toEqual(['0.50', '-48px', '10px']);
  });

  it('goes out where it was once the pointer is away, and stops with its tile', async (): Promise<void> => {
    const { fixture, tiles, light } = await render();
    move(140, 60);
    move(900, 900);
    expect(light(tiles[0])).toEqual(['0.00', '40px', '10px']);
    fixture.destroy();
    move(140, 60);
    expect(light(tiles[0])[0]).toBe('0.00');
  });
});
