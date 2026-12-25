import {
  ChangeDetectionStrategy,
  Component,
  type Signal,
  ViewContainerRef,
  inputBinding,
  viewChild,
} from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FaqListComponent } from '@internal/content-web-feature/lib/ui/components/faq-list/faq-list.component';

/**
 * Constant ENTRIES
 *
 * @description
 * Two questions, the first with an answer on two lines.
 */
const ENTRIES: ReturnType<FaqListComponent['entries']> = [
  { id: 'availability', question: 'Êtes-vous disponible ?', answer: 'Oui.\nDès janvier.' },
  { id: 'remote', question: 'Travaillez-vous à distance ?', answer: 'Oui.' },
];

/** Page the list arrives in after its first rendering, as the deferred block of the home page does. */
@Component({
  selector: 'content-faq-late-host',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ng-container #place />`,
})
class FaqLateHostComponent {
  public readonly place: Signal<ViewContainerRef> = viewChild.required('place', {
    read: ViewContainerRef,
  });
}

/**
 * Function render
 *
 * @description
 * Renders the questions at a heading level.
 *
 * @param {2 | 3} headingLevel - Level of the questions.
 *
 * @returns {Promise<ComponentFixture<FaqListComponent>>} Stable fixture.
 */
async function render(headingLevel: 2 | 3 = 3): Promise<ComponentFixture<FaqListComponent>> {
  const fixture: ComponentFixture<FaqListComponent> = TestBed.createComponent(FaqListComponent);
  fixture.componentRef.setInput('entries', ENTRIES);
  fixture.componentRef.setInput('headingLevel', headingLevel);
  await fixture.whenStable();
  return fixture;
}

/**
 * Function triggersOf
 *
 * @description
 * Reads the buttons of the questions.
 */
function triggersOf(fixture: ComponentFixture<FaqListComponent>): HTMLButtonElement[] {
  return [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
      'button[data-slot="accordion-trigger"]',
    ),
  ];
}

/**
 * Function expanded
 *
 * @description
 * Reads the announced state of each question.
 */
function expanded(triggers: readonly HTMLButtonElement[]): (string | null)[] {
  return triggers.map((t: HTMLButtonElement): string | null => t.getAttribute('aria-expanded'));
}

describe('FaqListComponent', (): void => {
  afterEach((): void => {
    vi.useRealTimers();
  });

  it('shows its questions in the task that creates it, before any frame', async (): Promise<void> => {
    const host: ComponentFixture<FaqLateHostComponent> =
      TestBed.createComponent(FaqLateHostComponent);
    await host.whenStable();
    // The pass Angular schedules waits for a timer or a frame: neither comes here.
    vi.useFakeTimers({ toFake: ['setTimeout', 'requestAnimationFrame'] });
    host.componentInstance.place().createComponent(FaqListComponent, {
      bindings: [
        inputBinding('entries', (): typeof ENTRIES => ENTRIES),
        inputBinding('headingLevel', (): 3 => 3),
      ],
    });
    await Promise.resolve();
    expect((host.nativeElement as HTMLElement).querySelectorAll('h3')).toHaveLength(2);
  });

  it('lists the questions closed, in order, at the requested heading level', async (): Promise<void> => {
    for (const [level, tag, other] of [
      [2, 'h2', 'h3'],
      [3, 'h3', 'h2'],
    ] as const) {
      const fixture: ComponentFixture<FaqListComponent> = await render(level);
      const root: HTMLElement = fixture.nativeElement;
      expect(
        [...root.querySelectorAll(`${tag} > button`)].map((button: Element): string =>
          button.textContent.trim(),
        ),
      ).toEqual([
        // Bound to their word, so that no line starts with the pronoun or the question mark.
        'Êtes-\u2060vous disponible\u00a0?',
        'Travaillez-\u2060vous à distance\u00a0?',
      ]);
      expect(root.querySelector(other)).toBeNull();
      expect(expanded(triggersOf(fixture))).toEqual(['false', 'false']);
    }
  });

  it('takes the full ink under the pointer in place of the muted one of the catalogue', async (): Promise<void> => {
    for (const level of [2, 3] as const) {
      const [trigger]: HTMLButtonElement[] = triggersOf(await render(level));
      expect(trigger?.classList).toContain('hover:text-fg');
      expect(trigger?.classList).not.toContain('hover:text-fg-muted');
      expect(trigger?.classList).not.toContain('w-full');
    }
  });

  it('writes every answer in the page, also while it is closed', async (): Promise<void> => {
    const root: HTMLElement = (await render()).nativeElement;
    expect(
      [...root.querySelectorAll('[data-slot="accordion-content"][data-state="closed"] p')].map(
        (answer: Element): string => answer.textContent,
      ),
    ).toEqual(['Oui.\nDès janvier.', 'Oui.']);
  });

  it('opens one answer at a time, keeps its line breaks, and closes it again', async (): Promise<void> => {
    const fixture: ComponentFixture<FaqListComponent> = await render();
    const triggers: HTMLButtonElement[] = triggersOf(fixture);
    triggers[0]?.click();
    await fixture.whenStable();
    const answer: HTMLElement | null = (fixture.nativeElement as HTMLElement).querySelector(
      '[data-slot="accordion-content"][data-state="open"] p',
    );
    expect(answer?.textContent).toBe('Oui.\nDès janvier.');
    expect(answer?.classList).toContain('whitespace-pre-line');

    triggers[1]?.click();
    await fixture.whenStable();
    expect(expanded(triggers)).toEqual(['false', 'true']);

    triggers[1]?.click();
    await fixture.whenStable();
    expect(expanded(triggers)).toEqual(['false', 'false']);
  });

  it('moves the focus between the questions with the arrow keys', async (): Promise<void> => {
    const fixture: ComponentFixture<FaqListComponent> = await render();
    const triggers: HTMLButtonElement[] = triggersOf(fixture);
    triggers[0]?.focus();
    triggers[0]?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', keyCode: 40, bubbles: true }),
    );
    expect(document.activeElement).toBe(triggers[1]);
  });
});
