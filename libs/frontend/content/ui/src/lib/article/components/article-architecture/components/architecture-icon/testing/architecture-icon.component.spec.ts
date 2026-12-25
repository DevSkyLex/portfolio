import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ArchitectureIconComponent } from '@internal/content-web-ui/lib/article/components/article-architecture/components/architecture-icon/architecture-icon.component';
import { GENERIC_ICONS } from '@internal/content-web-ui/lib/article/components/article-architecture/components/architecture-icon/constants/generic-icons.constants';

async function mount(icon: string): Promise<HTMLElement> {
  const fixture: ComponentFixture<ArchitectureIconComponent> =
    TestBed.createComponent(ArchitectureIconComponent);
  fixture.componentRef.setInput('icon', icon);
  await fixture.whenStable();
  return fixture.nativeElement;
}

describe('ArchitectureIconComponent', (): void => {
  it.each([...GENERIC_ICONS.keys()])(
    'draws the generic icon « %s »',
    async (icon: string): Promise<void> => {
      const host: HTMLElement = await mount(icon.toUpperCase());
      expect(host.querySelector('ng-icon svg')).not.toBeNull();
      expect(host.querySelector('content-tech-icon')).toBeNull();
    },
  );

  it('shows the logo of a technology by its key or its alias', async (): Promise<void> => {
    expect((await mount('postgres')).querySelector('content-tech-icon')).not.toBeNull();
  });

  it('takes no room for a name that has no drawing, and is never announced', async (): Promise<void> => {
    const host: HTMLElement = await mount('pas-une-icone');
    expect(host.childElementCount).toBe(0);
    expect(host.classList).toContain('hidden');
    expect(host.getAttribute('aria-hidden')).toBe('true');
  });
});
