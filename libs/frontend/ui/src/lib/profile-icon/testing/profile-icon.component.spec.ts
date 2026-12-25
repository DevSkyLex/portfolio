import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ProfileIconComponent } from '@internal/ui/lib/profile-icon/profile-icon.component';

describe('ProfileIconComponent', (): void => {
  const render = async (kind: string): Promise<HTMLElement> => {
    const fixture: ComponentFixture<ProfileIconComponent> =
      TestBed.createComponent(ProfileIconComponent);
    fixture.componentRef.setInput('kind', kind);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it.each(['email', 'github', 'linkedin', 'malt', 'website'])(
    'draws a decorative %s icon without a title',
    async (kind: string): Promise<void> => {
      const host: HTMLElement = await render(kind);
      expect(host.getAttribute('aria-hidden')).toBe('true');
      expect(host.querySelector('svg')).not.toBeNull();
      expect(host.querySelector('title')).toBeNull();
    },
  );

  it('renders nothing for an unknown kind', async (): Promise<void> => {
    expect((await render('fax')).querySelector('ng-icon')).toBeNull();
  });
});
