import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MotionService } from '@vfortin/ui';
import { StackLayersComponent } from '@internal/content-web-ui/lib/stack-layers/stack-layers.component';

describe('StackLayersComponent', (): void => {
  let see: ((ratio: number) => void) | undefined;

  beforeEach((): void => {
    see = undefined;
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        public constructor(callback: (entries: object[]) => void) {
          see = (intersectionRatio: number): void =>
            callback([{ isIntersecting: intersectionRatio > 0, intersectionRatio }]);
        }
        public observe(): void {
          return;
        }
        public disconnect(): void {
          return;
        }
      },
    );
  });

  afterEach((): void => {
    vi.unstubAllGlobals();
  });

  /** Draws the layers, for a reader who asked for less motion or not. */
  async function render(still: boolean = false): Promise<ComponentFixture<StackLayersComponent>> {
    vi.stubGlobal('matchMedia', (): object => ({ matches: still }));
    const fixture: ComponentFixture<StackLayersComponent> =
      TestBed.createComponent(StackLayersComponent);
    fixture.componentRef.setInput('layers', {
      face: 'angular',
      api: 'nestjs',
      database: 'postgres',
    });
    await fixture.whenStable();
    return fixture;
  }

  it('says its three layers in its accessible name, and shows no word nor picture', async (): Promise<void> => {
    const host: HTMLElement = (await render()).nativeElement;
    expect(host.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'Une application en trois couches\u00a0: interface Angular, API NestJS, base de données PostgreSQL',
    );
    expect(host.textContent.trim()).toBe('');
    expect(host.querySelector('a, img')).toBeNull();
  });

  it('gives the colour of the logo to what the request touches, on its three layers', async (): Promise<void> => {
    const host: HTMLElement = (await render()).nativeElement;
    const lit = (root: Element): number =>
      root.querySelectorAll('.fill-brand, .stroke-brand, .fill-brand\\/16').length;
    // The row, its cells and its point; the way in and out of the API; the button.
    expect([...host.querySelectorAll('svg > .sheet')].map(lit)).toEqual([3, 4, 1]);
    // The two lines between the sheets.
    expect(
      host.querySelectorAll('svg > path.stroke-brand, svg > .wire > path.stroke-brand'),
    ).toHaveLength(2);
    expect(host.querySelector('content-tech-icon')?.classList).toContain('text-fg');
  });

  it('gathers its sheets out of sight, then sends the request once enough of it is seen', async (): Promise<void> => {
    const fixture: ComponentFixture<StackLayersComponent> = await render();
    const host: HTMLElement = fixture.nativeElement;
    const state = async (ratio: number): Promise<[boolean, boolean, string]> => {
      see?.(ratio);
      await fixture.whenStable();
      return [
        host.classList.contains('gathered'),
        host.classList.contains('live'),
        host.style.getPropertyValue('--play'),
      ];
    };
    expect(await state(0)).toEqual([true, false, 'paused']);
    expect(await state(0.1)).toEqual([true, false, 'running']);
    expect(await state(0.5)).toEqual([false, true, 'running']);
    // Off screen it rests, and its sheets stay apart.
    expect(await state(0)).toEqual([false, true, 'paused']);
  });

  it('is a still picture for a reader who wants less motion, on the device or on the site', async (): Promise<void> => {
    const device: ComponentFixture<StackLayersComponent> = await render(true);
    see?.(0);
    see?.(1);
    await device.whenStable();
    expect((device.nativeElement as HTMLElement).className).not.toMatch(/gathered|live/);
  });

  it('stops with the choice of the reader, and goes on with it', async (): Promise<void> => {
    const fixture: ComponentFixture<StackLayersComponent> = await render();
    const host: HTMLElement = fixture.nativeElement;
    see?.(1);
    await fixture.whenStable();
    expect(host.querySelector('button')).toBeNull();
    for (const less of [true, false]) {
      TestBed.inject(MotionService).ask(less);
      await fixture.whenStable();
      expect(host.classList.contains('live')).toBe(!less);
    }
  });
});
