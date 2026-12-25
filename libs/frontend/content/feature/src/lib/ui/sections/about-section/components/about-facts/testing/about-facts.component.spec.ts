import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { AboutFactsComponent } from '@internal/content-web-feature/lib/ui/sections/about-section/components/about-facts/about-facts.component';

describe('AboutFactsComponent', (): void => {
  it('says each label before its value, with an icon that is not read', async (): Promise<void> => {
    const fixture: ComponentFixture<AboutFactsComponent> =
      TestBed.createComponent(AboutFactsComponent);
    fixture.componentRef.setInput('facts', [
      { label: 'Expérience', value: '3 ans' },
      { label: 'Langues', value: 'Français, anglais' },
    ]);
    await fixture.whenStable();
    const rows: Element[] = [...fixture.nativeElement.querySelectorAll('dl > div')];
    expect(
      rows.map((row: Element): string[] =>
        [...row.children].map(
          (part: Element): string => `${part.tagName} ${part.textContent.trim()}`,
        ),
      ),
    ).toEqual([
      ['DT Expérience', 'DD 3 ans'],
      ['DT Langues', 'DD Français, anglais'],
    ]);
    for (const row of rows)
      expect(row.querySelector('[aria-hidden="true"] ng-icon svg')).not.toBeNull();
  });
});
