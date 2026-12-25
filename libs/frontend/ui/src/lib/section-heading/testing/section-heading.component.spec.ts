import { Component, signal, type WritableSignal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { SectionHeadingComponent } from '@internal/ui/lib/section-heading/section-heading.component';

/**
 * Component HostComponent
 * @class HostComponent
 *
 * @description
 * Supplies projected French title content to the section heading component test.
 */
@Component({
  imports: [SectionHeadingComponent],
  template: `<ui-section-heading headingId="projects-title">Projets</ui-section-heading>`,
})
class HostComponent {}

/**
 * Component IntroducedComponent
 * @class IntroducedComponent
 *
 * @description
 * The same heading over a text that introduces its section.
 */
@Component({
  imports: [SectionHeadingComponent],
  template: `<ui-section-heading headingId="projects-title" [intro]="intro()"
    >Projets</ui-section-heading
  >`,
})
class IntroducedComponent {
  public readonly intro: WritableSignal<string | null> = signal<string | null>(null);
}

describe('SectionHeadingComponent', (): void => {
  it('renders the projected title as the section heading, visible without any script', async (): Promise<void> => {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const heading: HTMLElement = fixture.nativeElement.querySelector('h2') as HTMLElement;
    expect(heading.id).toBe('projects-title');
    expect(heading.textContent?.trim()).toBe('Projets');
    expect(heading.className).toContain('text-d1');
    expect(heading.className).not.toContain('data-js');
  });

  it('introduces the section under its title, and renders nothing without a text', async (): Promise<void> => {
    const fixture: ComponentFixture<IntroducedComponent> =
      TestBed.createComponent(IntroducedComponent);
    await fixture.whenStable();
    const heading: HTMLElement = fixture.nativeElement.querySelector('ui-section-heading');
    expect(heading.children).toHaveLength(1);
    fixture.componentInstance.intro.set('');
    await fixture.whenStable();
    expect(heading.children).toHaveLength(1);
    fixture.componentInstance.intro.set('Trois projets, leurs choix et leurs limites.');
    await fixture.whenStable();
    expect(heading.querySelector('h2 + p')?.textContent?.trim()).toBe(
      'Trois projets, leurs choix et leurs limites.',
    );
    // The title keeps its own name.
    expect(heading.querySelector('h2')?.textContent?.trim()).toBe('Projets');
  });
});
