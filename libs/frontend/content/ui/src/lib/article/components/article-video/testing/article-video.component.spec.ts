import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ArticleVideoComponent } from '@internal/content-web-ui/lib/article/components/article-video/article-video.component';

/** What a test sets on a video: jsdom plays nothing. */
type Media = HTMLVideoElement & {
  currentTime: number;
  duration: number;
  paused: boolean;
  readyState: number;
};

describe('ArticleVideoComponent', (): void => {
  let fixture: ComponentFixture<ArticleVideoComponent>;
  let host: HTMLElement;
  let media: Media;

  beforeEach(async (): Promise<void> => {
    fixture = TestBed.createComponent(ArticleVideoComponent);
    fixture.componentRef.setInput('video', {
      src: '/media/a.mp4',
      width: 1280,
      height: 720,
      label: 'Démonstration du filtre',
    });
    host = fixture.nativeElement as HTMLElement;
    media = host.querySelector('video') as Media;
    const state: { currentTime: number; duration: number; paused: boolean; readyState: number } = {
      currentTime: 3.02,
      duration: 61,
      paused: true,
      readyState: 1,
    };
    for (const key of ['currentTime', 'duration', 'paused', 'readyState'] as const) {
      Object.defineProperty(media, key, {
        get: (): number | boolean => state[key],
        set: (value: never): void => void (state[key] = value),
      });
    }
    media.play = vi.fn(async (): Promise<void> => {
      state.paused = false;
      media.dispatchEvent(new Event('play'));
    });
    media.pause = vi.fn((): void => {
      state.paused = true;
      media.dispatchEvent(new Event('pause'));
    });
    await fixture.whenStable();
  });

  afterEach((): void => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  function control(name: string): HTMLElement {
    const found: HTMLElement | null = host.querySelector<HTMLElement>(`[aria-label="${name}"]`);
    if (!found) throw new Error(`No control "${name}"`);
    return found;
  }

  async function play(): Promise<void> {
    control('Lire la vidéo').click();
    await fixture.whenStable();
  }

  async function press(key: string, target: HTMLElement = host): Promise<void> {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  }

  it('reserves its place, says what it shows and waits for the reader (D57)', (): void => {
    // Not on the video, which hydration would load again.
    expect(media.hasAttribute('src')).toBe(false);
    expect(media.querySelector('source')?.getAttribute('src')).toBe('/media/a.mp4#t=3');
    expect([media.getAttribute('width'), media.getAttribute('height')]).toEqual(['1280', '720']);
    expect(media.getAttribute('aria-label')).toBe('Démonstration du filtre');
    expect(media.hasAttribute('autoplay')).toBe(false);
    expect(media.getAttribute('preload')).toBe('metadata');
    expect(media.muted).toBe(true);
    // The controls of the browser serve only until the scripts run.
    expect(media.hasAttribute('controls')).toBe(false);
    expect(media.getAttribute('tabindex')).toBe('-1');
    expect(host.querySelectorAll('button')).toHaveLength(1);
  });

  it('starts from the beginning, whatever the frame shown at rest, and resumes where it was paused', async (): Promise<void> => {
    await play();
    expect(media.currentTime).toBe(0);
    media.currentTime = 3.1;
    control('Pause').click();
    await fixture.whenStable();
    control('Lecture').click();
    await fixture.whenStable();
    expect(media.currentTime).toBe(3.1);
  });

  it('starts from the beginning even when the frame at rest comes after the press', async (): Promise<void> => {
    media.readyState = 0;
    media.currentTime = 0;
    await play();
    media.currentTime = 3;
    media.dispatchEvent(new Event('loadedmetadata'));
    expect(media.currentTime).toBe(0);
  });

  it('gives the focus of the first button, which goes away, to the button that pauses', async (): Promise<void> => {
    document.body.append(host);
    control('Lire la vidéo').focus();
    await play();
    expect(document.activeElement).toBe(control('Pause'));
    host.remove();
  });

  it('follows the time, and moves to the one that the reader asks for', async (): Promise<void> => {
    await play();
    media.currentTime = 30.5;
    media.dispatchEvent(new Event('timeupdate'));
    await fixture.whenStable();
    const line: HTMLInputElement = control('Position dans la vidéo') as HTMLInputElement;
    expect([line.value, line.max]).toEqual(['30.5', '61']);
    expect(line.getAttribute('aria-valuetext')).toBe('0:30 sur 1:01');
    line.value = '45';
    line.dispatchEvent(new Event('input'));
    expect(media.currentTime).toBe(45);
  });

  it('answers to its keys, but leaves the space bar to a button', async (): Promise<void> => {
    await play();
    await press('ArrowRight');
    await press('ArrowRight');
    await press('ArrowLeft');
    expect(media.currentTime).toBe(5);
    await press('m');
    expect(media.muted).toBe(false);
    await press(' ', control('Pause'));
    expect(media.pause).not.toHaveBeenCalled();
    await press(' ', control('Position dans la vidéo'));
    expect(media.pause).toHaveBeenCalledOnce();
    await press('K');
    expect(media.play).toHaveBeenCalledTimes(2);
  });

  it('offers the sound only of a video that has some', async (): Promise<void> => {
    await play();
    expect(host.querySelector('[aria-label="Activer le son"]')).toBeNull();
    Object.defineProperty(media, 'webkitAudioDecodedByteCount', { value: 1200 });
    media.dispatchEvent(new Event('timeupdate'));
    await fixture.whenStable();
    control('Activer le son').click();
    await fixture.whenStable();
    expect(media.muted).toBe(false);
    expect(control('Couper le son')).toBeTruthy();
  });

  /** Moves the slider of the volume; jsdom does not say that the volume changed. */
  async function slide(to: number): Promise<HTMLInputElement> {
    const slider: HTMLInputElement = control('Volume') as HTMLInputElement;
    slider.value = `${to}`;
    slider.dispatchEvent(new Event('input'));
    media.dispatchEvent(new Event('volumechange'));
    await fixture.whenStable();
    return slider;
  }

  /** Leaves the volume as it is for a while. */
  function stay(): void {
    vi.advanceTimersByTime(1000);
  }

  async function playSound(): Promise<void> {
    Object.defineProperty(media, 'webkitAudioDecodedByteCount', { value: 1200 });
    await play();
    await vi.waitFor((): HTMLElement => control('Volume'));
  }

  it('changes the volume, which brings the sound, and comes back to it after a silence', async (): Promise<void> => {
    await playSound();
    // Without sound the slider is down.
    const slider: HTMLInputElement = control('Volume') as HTMLInputElement;
    expect(slider.value).toBe('0');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await slide(40);
    stay();
    expect([media.volume, media.muted]).toEqual([0.4, false]);
    control('Couper le son').click();
    await fixture.whenStable();
    expect([media.volume, media.muted, slider.value]).toEqual([0.4, true, '0']);
    control('Activer le son').click();
    await fixture.whenStable();
    expect([media.volume, media.muted, slider.value]).toEqual([0.4, false, '40']);
    // Down to nothing is the sound off: the button gives back the last volume, not the steps of the keys on the way.
    for (const step of [35, 20, 5, 0]) await slide(step);
    stay();
    expect(media.muted).toBe(true);
    control('Activer le son').click();
    await fixture.whenStable();
    expect([media.volume, media.muted, slider.value]).toEqual([0.4, false, '40']);
    // Nor the volume from before the browser changed it.
    media.volume = 0.3;
    media.dispatchEvent(new Event('volumechange'));
    stay();
    await slide(0);
    control('Activer le son').click();
    expect(media.volume).toBe(0.3);
  });

  it('leaves the arrows to the slider of the volume, and follows the browser', async (): Promise<void> => {
    await playSound();
    media.currentTime = 20;
    media.dispatchEvent(new Event('timeupdate'));
    const arrow: KeyboardEvent = new KeyboardEvent('keydown', {
      key: 'ArrowRight',
      bubbles: true,
      cancelable: true,
    });
    control('Volume').dispatchEvent(arrow);
    expect(arrow.defaultPrevented).toBe(false);
    expect(media.currentTime).toBe(20);
    media.muted = false;
    media.volume = 0.7;
    media.dispatchEvent(new Event('volumechange'));
    await fixture.whenStable();
    expect((control('Volume') as HTMLInputElement).value).toBe('70');
  });

  it('leaves the volume to a device that does not let a page change it', async (): Promise<void> => {
    fixture.destroy();
    vi.spyOn(HTMLMediaElement.prototype, 'volume', 'get').mockReturnValue(1);
    const phone: ComponentFixture<ArticleVideoComponent> =
      TestBed.createComponent(ArticleVideoComponent);
    phone.componentRef.setInput('video', { src: '/a.mp4', width: 16, height: 9, label: '' });
    const root: HTMLElement = phone.nativeElement as HTMLElement;
    const video: HTMLVideoElement | null = root.querySelector('video');
    if (!video) throw new Error('No video');
    Object.defineProperty(video, 'webkitAudioDecodedByteCount', { value: 1200 });
    await phone.whenStable();
    video.dispatchEvent(new Event('play'));
    await new Promise((resolve: (value: unknown) => void): void => void setTimeout(resolve, 5));
    await phone.whenStable();
    expect(root.querySelector('[aria-label="Activer le son"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Volume"]')).toBeNull();
  });

  it('leaves the picture alone while it plays under a still pointer, never while it is paused', async (): Promise<void> => {
    vi.useFakeTimers();
    const hidden = (): boolean =>
      host.querySelector('[data-testid="video-controls"]')?.classList.contains('opacity-0') ??
      false;
    control('Lire la vidéo').click();
    await vi.advanceTimersByTimeAsync(2000);
    expect(hidden()).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect(hidden()).toBe(true);
    host.dispatchEvent(new Event('pointermove'));
    await vi.advanceTimersByTimeAsync(20);
    expect(hidden()).toBe(false);
    media.pause();
    await vi.advanceTimersByTimeAsync(9000);
    expect(hidden()).toBe(false);
  });

  it('shows its controls at the first tap of a finger, and pauses at the second', async (): Promise<void> => {
    vi.useFakeTimers();
    const tap = async (): Promise<void> => {
      const finger: Event = new Event('pointerdown');
      Object.defineProperty(finger, 'pointerType', { value: 'touch' });
      host.dispatchEvent(finger);
      // The press moves the focus before its click.
      media.dispatchEvent(new Event('focusin', { bubbles: true }));
      media.click();
      await vi.advanceTimersByTimeAsync(20);
    };
    control('Lire la vidéo').click();
    await vi.advanceTimersByTimeAsync(4000);
    await tap();
    expect(media.pause).not.toHaveBeenCalled();
    await tap();
    expect(media.pause).toHaveBeenCalledOnce();
  });

  it.each(['source', 'video'])(
    'gives the file itself when its %s cannot be read',
    async (name: string): Promise<void> => {
      host.querySelector(name)?.dispatchEvent(new Event('error'));
      await fixture.whenStable();
      expect(host.querySelector('[role="status"]')?.textContent).toContain(
        'La vidéo ne se charge pas.',
      );
      expect(host.querySelector('a')?.getAttribute('href')).toBe('/media/a.mp4');
      expect(host.querySelector('button')).toBeNull();
    },
  );
});
