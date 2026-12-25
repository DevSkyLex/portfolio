import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { VitestUtils } from 'vitest';
import type { ProjectImage } from '@vfortin/content-web-model';
import { TimelineKeyComponent } from '@internal/content-web-ui/lib/timeline/components/timeline-key/timeline-key.component';
import { logo } from '@internal/content-web-ui/lib/timeline/testing/timeline-steps';

async function render(image: ProjectImage): Promise<HTMLElement> {
  const fixture: ComponentFixture<TimelineKeyComponent> =
    TestBed.createComponent(TimelineKeyComponent);
  fixture.componentRef.setInput('logo', image);
  await fixture.whenStable();
  return fixture.nativeElement;
}

/** Whether each picture of the key is hidden. */
function hidden(host: HTMLElement): boolean[] {
  return [...host.querySelectorAll('img')].map((picture: HTMLImageElement): boolean =>
    picture.classList.contains('invisible'),
  );
}

describe('TimelineKeyComponent', (): void => {
  afterEach((): VitestUtils => vi.restoreAllMocks());

  it('is the same square for a wide logo, with a decorative picture that loads late', async (): Promise<void> => {
    const host: HTMLElement = await render({
      ...logo('wide', 1600, 400),
      small: '/media/wide-960.webp',
    });
    expect(host.className).toContain('size-(--key)');
    expect(host.getAttribute('aria-hidden')).toBe('true');
    const pictures: HTMLImageElement[] = [...host.querySelectorAll('img')];
    expect(pictures).toHaveLength(2);
    for (const picture of pictures) {
      expect(picture.getAttribute('src')).toBe('/media/wide-960.webp');
      expect(picture.getAttribute('alt')).toBe('');
      expect(picture.getAttribute('loading')).toBe('lazy');
      expect([picture.width, picture.height]).toEqual([140, 140]);
    }
    expect(pictures[1]?.className).toContain('object-contain');
    expect(hidden(host)).toEqual([false, false]);
  });

  it('rounds its corners with the lines that reach it', async (): Promise<void> => {
    // Beside it on a phone, above and below on a wide page, each a track then its ink.
    expect((await render(logo('last'))).querySelectorAll('svg')).toHaveLength(6);
  });

  it('leaves a blank cap when the picture does not load', async (): Promise<void> => {
    const host: HTMLElement = await render(logo('missing'));
    host.querySelectorAll('img')[1]?.dispatchEvent(new Event('error'));
    TestBed.tick();
    expect(hidden(host)).toEqual([true, true]);
  });

  it('leaves it too when the picture failed before the page was alive', async (): Promise<void> => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
    vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);
    expect(hidden(await render(logo('missing')))).toEqual([true, true]);
  });
});
