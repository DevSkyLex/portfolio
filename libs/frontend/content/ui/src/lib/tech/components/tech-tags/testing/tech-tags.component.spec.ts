import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { TechTagsComponent } from '@internal/content-web-ui/lib/tech/components/tech-tags/tech-tags.component';

describe('TechTagsComponent', (): void => {
  it('shows every technology with its catalogue name, in the order given', async (): Promise<void> => {
    const fixture: ComponentFixture<TechTagsComponent> = TestBed.createComponent(TechTagsComponent);
    fixture.componentRef.setInput('techs', ['angular', 'typescript', 'css', 'html', 'docker']);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(
      [...root.querySelectorAll('li')].map((item: Element): string => item.textContent.trim()),
    ).toEqual(['Angular', 'TypeScript', 'CSS', 'HTML', 'Docker']);
  });

  it('shows the tags of the article first, then the technologies they do not name', async (): Promise<void> => {
    const fixture: ComponentFixture<TechTagsComponent> = TestBed.createComponent(TechTagsComponent);
    fixture.componentRef.setInput('techs', ['angular', 'web']);
    fixture.componentRef.setInput('tags', [{ key: 'web', label: 'Web' }]);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(
      [...root.querySelectorAll('li')].map((item: Element): string => item.textContent.trim()),
    ).toEqual(['Web', 'Angular']);
  });
});
