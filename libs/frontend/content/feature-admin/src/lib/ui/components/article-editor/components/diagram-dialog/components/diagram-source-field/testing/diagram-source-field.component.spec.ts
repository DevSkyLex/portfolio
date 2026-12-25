import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { MockInstance } from 'vitest';
import { DiagramSourceFieldComponent } from '@internal/content-web-feature-admin/lib/ui/components/article-editor/components/diagram-dialog/components/diagram-source-field/diagram-source-field.component';

/** Rendered code field and what a test does to it. */
interface Mounted {
  readonly fixture: ComponentFixture<DiagramSourceFieldComponent>;
  readonly field: HTMLTextAreaElement;
  readonly press: (key: string, init?: KeyboardEventInit) => KeyboardEvent;
  /** Code with the selection between bars. */
  readonly read: () => string;
}

async function mount(source: string): Promise<Mounted> {
  const fixture: ComponentFixture<DiagramSourceFieldComponent> = TestBed.createComponent(
    DiagramSourceFieldComponent,
  );
  fixture.componentRef.setInput('value', source);
  fixture.componentRef.setInput('controlId', 'code');
  document.body.append(fixture.nativeElement);
  await fixture.whenStable();
  const field: HTMLTextAreaElement | null = (fixture.nativeElement as HTMLElement).querySelector(
    'textarea',
  );
  if (!field) throw new Error('code missing');
  return {
    fixture,
    field,
    press: (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
      const event: KeyboardEvent = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...init,
      });
      field.dispatchEvent(event);
      return event;
    },
    read: (): string => {
      const { selectionEnd, selectionStart, value }: HTMLTextAreaElement = field;
      return `${value.slice(0, selectionStart)}|${value.slice(selectionStart, selectionEnd)}|${value.slice(selectionEnd)}`;
    },
  };
}

describe('DiagramSourceFieldComponent', (): void => {
  it('gives the typed code and the place of the caret', async (): Promise<void> => {
    const { field, fixture } = await mount('a: A');
    expect(field.value).toBe('a: A');
    expect(field.getAttribute('aria-label')).toBe('Code du schéma');
    field.value = 'a: A\nb';
    field.setSelectionRange(5, 5);
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect([fixture.componentInstance.value(), fixture.componentInstance.caret()]).toEqual([
      'a: A\nb',
      5,
    ]);
  });

  it('numbers the lines and marks those with an error that the code still has', async (): Promise<void> => {
    const { field, fixture } = await mount('a: A\nb: B\nc: C');
    const root: HTMLElement = fixture.nativeElement as HTMLElement;
    const numbers = (marked: string = ''): (string | undefined)[] =>
      [...root.querySelectorAll(`.sticky > div${marked}`)].map((line: Element) =>
        line.textContent?.trim(),
      );
    expect(numbers()).toEqual(['1', '2', '3']);
    expect(field.hasAttribute('aria-invalid')).toBe(false);
    fixture.componentRef.setInput('marked', [2, 7]);
    fixture.componentRef.setInput('describedBy', 'errors');
    await fixture.whenStable();
    expect(numbers('[data-marked]')).toEqual(['2']);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(field.getAttribute('aria-describedby')).toBe('errors');
  });

  it('indents with Tab and takes the step back with Shift+Tab', async (): Promise<void> => {
    const { field, press, read } = await mount('g: G {\na: A\n\n  b: B\n}');
    field.setSelectionRange(7, 7);
    expect(press('Tab').defaultPrevented).toBe(true);
    expect(read()).toBe('g: G {\n  ||a: A\n\n  b: B\n}');
    // Every line of a selection moves, but not the blank ones; it stays selected for the next step.
    field.setSelectionRange(8, 20);
    press('Tab');
    expect(read()).toBe('g: G {\n|    a: A\n\n    b: B|\n}');
    press('Tab', { shiftKey: true });
    press('Tab', { shiftKey: true });
    expect(read()).toBe('g: G {\n|a: A\n\nb: B|\n}');
    expect(press('Tab', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(read()).toBe('g: G {\n|a: A\n\nb: B|\n}');
    field.setSelectionRange(4, 4);
    press('Tab', { shiftKey: true });
    expect(read()).toBe('g: G|| {\na: A\n\nb: B\n}');
  });

  it('lets Tab leave after a first Escape, that the dialog does not see', async (): Promise<void> => {
    const { field, fixture, press } = await mount('a: A');
    const outside: MockInstance = vi.fn();
    document.body.addEventListener('keydown', outside as unknown as EventListener);
    try {
      expect(press('Escape').defaultPrevented).toBe(true);
      expect(outside).not.toHaveBeenCalled();
      expect(fixture.componentInstance.released()).toBe(true);
      expect(press('Tab').defaultPrevented).toBe(false);
      expect(field.value).toBe('a: A');
      // The next Escape is the one of the dialog.
      expect(press('Escape').defaultPrevented).toBe(false);
      expect(outside).toHaveBeenCalledTimes(2);
      field.dispatchEvent(new FocusEvent('blur'));
      expect(fixture.componentInstance.released()).toBe(false);
      press('Escape');
      field.dispatchEvent(new Event('input'));
      expect(fixture.componentInstance.released()).toBe(false);
    } finally {
      document.body.removeEventListener('keydown', outside as unknown as EventListener);
    }
  });

  it('keeps the indentation on a new line, one step deeper in a group', async (): Promise<void> => {
    const { field, press, read } = await mount('  g: G {');
    field.setSelectionRange(8, 8);
    press('Enter');
    expect(read()).toBe('  g: G {\n    ||');
    field.setRangeText('a: A', field.selectionStart, field.selectionEnd, 'end');
    press('Enter');
    expect(read()).toBe('  g: G {\n    a: A\n    ||');
    // Ctrl+Enter confirms the dialog; the composition of an accent writes nothing.
    expect(press('Enter', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press('Enter', { isComposing: true }).defaultPrevented).toBe(false);
  });

  it('writes the change of a tool and selects its words', async (): Promise<void> => {
    const { field, fixture, read } = await mount('a: A');
    fixture.componentInstance.apply({ from: 4, to: 4, text: '\nb: Texte', select: [8, 13] });
    expect(read()).toBe('a: A\nb: |Texte|');
    expect(document.activeElement).toBe(field);
    expect(fixture.componentInstance.value()).toBe('a: A\nb: Texte');
    expect(fixture.componentInstance.caret()).toBe(8);
    // A change without text only moves the caret.
    fixture.componentInstance.apply({ from: 2, to: 2, text: '', select: [2, 2] });
    expect(read()).toBe('a:|| A\nb: Texte');
    fixture.componentInstance.apply({ from: 0, to: 5, text: '', select: [0, 0] });
    expect(read()).toBe('||b: Texte');
  });

  it('keeps the undo history of the browser when it can write through it', async (): Promise<void> => {
    const { field, press } = await mount('a: A');
    const command: MockInstance = vi.fn((): boolean => true);
    Object.assign(document, { execCommand: command });
    try {
      field.setSelectionRange(4, 4);
      press('Tab');
      expect(command).toHaveBeenLastCalledWith('insertText', false, '  ');
      expect(field.value).toBe('a: A');
    } finally {
      Reflect.deleteProperty(document, 'execCommand');
    }
  });

  it('selects the line of an error without its indentation and scrolls to it', async (): Promise<void> => {
    const { field, fixture, press, read } = await mount(
      Array.from({ length: 30 }, (_: unknown, index: number): string => `  n${index + 1}: N`).join(
        '\n',
      ),
    );
    const frame: HTMLElement | null = field.closest<HTMLElement>('.overflow-auto');
    if (!frame) throw new Error('frame missing');
    vi.spyOn(frame, 'clientHeight', 'get').mockReturnValue(100);
    const style: MockInstance = vi
      .spyOn(window, 'getComputedStyle')
      .mockReturnValue({ lineHeight: '20px', paddingTop: '12px' } as CSSStyleDeclaration);
    try {
      fixture.componentInstance.selectLine(20);
      await fixture.whenStable();
      expect(read()).toContain('n19: N\n  |n20: N|\n');
      expect(document.activeElement).toBe(field);
      // Its top, 12 + 19 × 20, in the middle of the frame.
      expect(frame.scrollTop).toBe(352);
      fixture.componentInstance.selectLine(99);
      await fixture.whenStable();
      expect(read()).toContain('|n30: N|');
      // A new line is reached once it is rendered: the frame is too short for it before.
      const heights: (string | undefined)[] = [];
      Object.defineProperty(frame, 'scrollTop', {
        get: (): number => 0,
        set: (): void => {
          heights.push(frame.querySelector('.sticky > :last-child')?.textContent?.trim());
        },
      });
      field.setSelectionRange(field.value.length, field.value.length);
      press('Enter');
      await fixture.whenStable();
      expect(heights).toEqual(['31']);
    } finally {
      style.mockRestore();
    }
  });

  it('opens on the first lines with the caret at the end', async (): Promise<void> => {
    const { field, fixture, read } = await mount('a: A\nb: B');
    fixture.componentInstance.focus();
    expect(document.activeElement).toBe(field);
    expect(read()).toBe('a: A\nb: B||');
    expect(fixture.componentInstance.caret()).toBe(9);
  });
});
