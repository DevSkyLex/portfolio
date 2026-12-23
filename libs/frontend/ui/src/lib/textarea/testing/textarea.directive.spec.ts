import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { TextareaDirective } from '@internal/ui/lib/textarea/textarea.directive';

/**
 * Component HostComponent
 * @class HostComponent
 *
 * @description
 * Renders a small textarea and a default one with rows for directive class assertions.
 */
@Component({
  imports: [TextareaDirective],
  template: `<textarea uiTextarea size="sm"></textarea><textarea uiTextarea rows="5"></textarea>`,
})
class HostComponent {}

describe('TextareaDirective', (): void => {
  it('applies the mockup heights and grows with the content from its rows', async (): Promise<void> => {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const [small, medium]: HTMLElement[] = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-slot="textarea"]',
      ),
    ];
    // 80 px at least by default, 120 px for the medium size.
    expect(small?.className).not.toContain('[--field-min-height:');
    expect(medium?.className).toContain('[--field-min-height:--spacing(30)]');
    expect(medium?.style.getPropertyValue('--field-rows')).toBe('5');
    for (const area of [small, medium]) {
      expect([...(area?.classList ?? [])]).toEqual(
        expect.arrayContaining([
          'resize-y',
          'field-sizing-content',
          'min-h-[max(var(--field-min-height,--spacing(20)),calc(var(--field-rows,2)*1lh+1rem+2px))]',
        ]),
      );
    }
  });
});
