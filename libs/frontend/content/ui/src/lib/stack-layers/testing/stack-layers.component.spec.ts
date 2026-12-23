import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { StackLayersComponent } from '@internal/content-web-ui/lib/stack-layers/stack-layers.component';

describe('StackLayersComponent', (): void => {
  it('says its three layers in its accessible name, and shows no word nor picture', async (): Promise<void> => {
    const fixture: ComponentFixture<StackLayersComponent> =
      TestBed.createComponent(StackLayersComponent);
    fixture.componentRef.setInput('layers', {
      face: 'angular',
      api: 'nestjs',
      database: 'postgres',
    });
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe(
      'Une application en trois couches : interface Angular, API NestJS, base de données PostgreSQL',
    );
    expect(host.textContent.trim()).toBe('');
    expect(host.querySelector('a, img')).toBeNull();
  });
});
