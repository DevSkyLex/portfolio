import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { MailFrameComponent } from '@internal/contact-web-feature-admin/lib/ui/components/mail-preview/components/mail-frame/mail-frame.component';

/**
 * Interface Rendered
 * @interface Rendered
 *
 * @description
 * Rendered frames, whose `load` only comes from `layOut`.
 */
interface Rendered {
  readonly frames: () => readonly HTMLIFrameElement[];
  readonly show: (content: string) => Promise<void>;
  readonly layOut: (frame: HTMLIFrameElement | undefined) => Promise<void>;
}

/**
 * Constant LOADS
 *
 * @description
 * Removes the listener that holds the `load` of the frames back, at the end of a test.
 */
const LOADS: AbortController[] = [];

/**
 * Function render
 *
 * @description
 * Renders a mail in the page.
 *
 * @param {string} content - Document of the mail.
 *
 * @returns {Promise<Rendered>} Rendered component.
 */
async function render(content: string): Promise<Rendered> {
  const controller: AbortController = new AbortController();
  LOADS.push(controller);
  let held: boolean = true;
  // jsdom loads no `srcdoc`: the `load` of its blank document would say that the mail is there.
  document.addEventListener(
    'load',
    (event: Event): void => {
      if (held) event.stopPropagation();
    },
    { capture: true, signal: controller.signal },
  );
  const fixture: ComponentFixture<MailFrameComponent> = TestBed.createComponent(MailFrameComponent);
  fixture.componentRef.setInput('label', 'Mail mis en page');
  const show = async (document: string): Promise<void> => {
    fixture.componentRef.setInput('content', document);
    await fixture.whenStable();
  };
  await show(content);
  return {
    frames: (): readonly HTMLIFrameElement[] => [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('iframe'),
    ],
    show,
    layOut: async (frame: HTMLIFrameElement | undefined): Promise<void> => {
      held = false;
      frame?.dispatchEvent(new Event('load'));
      held = true;
      // The frame it replaces leaves once the new one is painted.
      await new Promise((painted: (value: unknown) => void): number =>
        requestAnimationFrame((): number =>
          requestAnimationFrame((): number => requestAnimationFrame(painted)),
        ),
      );
    },
  };
}

describe('MailFrameComponent', (): void => {
  afterEach((): void => {
    for (const controller of LOADS.splice(0)) controller.abort();
  });

  it('shows the mail in a sandbox that allows nothing, out of the way of the keyboard', async (): Promise<void> => {
    const { frames }: Rendered = await render('<p>Bonjour</p>');
    const [frame] = frames();
    expect(frame?.getAttribute('sandbox')).toBe('');
    expect(frame?.srcdoc).toBe('<p>Bonjour</p>');
    expect(frame?.title).toBe('Mail mis en page');
    expect(frame?.tabIndex).toBe(-1);
  });

  it('keeps the mail on screen until the next one is laid out', async (): Promise<void> => {
    const { frames, show, layOut }: Rendered = await render('<p>Un</p>');
    expect(frames()[0]?.classList).toContain('invisible');
    await layOut(frames()[0]);
    expect(frames()[0]?.classList).not.toContain('invisible');

    await show('<p>Deux</p>');
    const [shown, next] = frames();
    expect(shown?.classList).not.toContain('invisible');
    expect(next?.classList).toContain('invisible');
    await layOut(next);
    expect(frames().map((frame: HTMLIFrameElement): string => frame.srcdoc)).toEqual([
      '<p>Deux</p>',
    ]);
    expect(next?.classList).not.toContain('invisible');
  });

  it('forgets a mail that a newer one replaced before it was laid out', async (): Promise<void> => {
    const { frames, show, layOut }: Rendered = await render('<p>Un</p>');
    await layOut(frames()[0]);
    await show('<p>Deux</p>');
    await show('<p>Trois</p>');
    expect(frames().map((frame: HTMLIFrameElement): string => frame.srcdoc)).toEqual([
      '<p>Un</p>',
      '<p>Trois</p>',
    ]);
    await layOut(frames()[1]);
    expect(frames().map((frame: HTMLIFrameElement): string => frame.srcdoc)).toEqual([
      '<p>Trois</p>',
    ]);
  });
});
