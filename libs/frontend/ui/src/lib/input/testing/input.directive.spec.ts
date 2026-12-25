import { Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { InputDirective } from '@internal/ui/lib/input/input.directive';

/**
 * Component HostComponent
 * @class HostComponent
 *
 * @description
 * Places sized inputs and multiline textareas in a standalone host for directive rendering assertions,
 * with the text overrides of the admin forms.
 */
@Component({
  imports: [InputDirective],
  template: `<input uiInput size="lg" />
    <textarea uiInput multiline></textarea>
    <input uiInput size="sm" class="text-[0.875rem]" />
    <textarea uiInput size="sm" multiline rows="8" class="text-[0.875rem]/5.5"></textarea>`,
})
class HostComponent {}

describe('InputDirective', () => {
  /**
   * Function render
   *
   * @description
   * Renders the host and returns its four controls, in template order.
   *
   * @returns {Promise<HTMLElement[]>} Large input, default textarea, small input, small textarea.
   */
  async function render(): Promise<HTMLElement[]> {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    return [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-slot="input"]',
      ),
    ];
  }

  it('applies the requested size, and grows a text area from its rows to a share of the screen', async () => {
    const [input, textarea, , rows] = await render();
    expect(input?.className).toContain('h-11');
    expect(input?.className).not.toContain('field-sizing');
    expect(input?.style.getPropertyValue('--field-rows')).toBe('');
    expect([...(textarea?.classList ?? [])]).toEqual(
      expect.arrayContaining([
        'h-auto',
        'resize-y',
        'field-sizing-content',
        'min-h-[max(var(--field-min-height,--spacing(20)),calc(var(--field-rows,2)*1lh+1rem+2px))]',
        // Only where the field grows: elsewhere the rows alone set the height, as before.
        'supports-[field-sizing:content]:max-h-[60svh]',
      ]),
    );
    expect(textarea?.style.getPropertyValue('--field-rows')).toBe('');
    expect(rows?.style.getPropertyValue('--field-rows')).toBe('8');
  });

  it('shows the focus with an ink border and its halo, without a hue (D59)', async () => {
    const [input] = await render();
    expect([...(input?.classList ?? [])]).toEqual(
      expect.arrayContaining(['focus:border-accent/80', 'focus:outline-accent/12']),
    );
  });

  it('keeps the touch height and text of the small size under the text of its caller', async () => {
    const [, , input, textarea] = await render();
    expect([...(input?.classList ?? [])]).toEqual(
      expect.arrayContaining([
        'h-9',
        'text-[0.875rem]',
        'pointer-coarse:h-10',
        'pointer-coarse:text-base/6',
      ]),
    );
    // A text area keeps the height of its lines.
    expect([...(textarea?.classList ?? [])]).toEqual(
      expect.arrayContaining(['text-[0.875rem]/5.5', 'pointer-coarse:text-base/6']),
    );
    expect(textarea?.className).not.toContain('pointer-coarse:h-10');
  });
});
