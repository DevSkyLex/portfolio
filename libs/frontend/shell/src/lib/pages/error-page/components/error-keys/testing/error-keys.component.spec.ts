import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ErrorKeysComponent } from '@internal/web-shell/lib/pages/error-page/components/error-keys/error-keys.component';

describe('ErrorKeysComponent', (): void => {
  it('puts each digit of the code on a key, the one in the middle alone down', async (): Promise<void> => {
    const fixture: ComponentFixture<ErrorKeysComponent> =
      TestBed.createComponent(ErrorKeysComponent);
    const host: HTMLElement = fixture.nativeElement;
    const keys = (): readonly HTMLElement[] => [
      ...host.querySelectorAll<HTMLElement>('app-lit-key'),
    ];
    const digits = (): (string | undefined)[] =>
      keys().map((key: HTMLElement): string | undefined => key.textContent?.trim());
    fixture.componentRef.setInput('code', '404');
    await fixture.whenStable();

    expect(digits()).toEqual(['4', '0', '4']);
    expect(host.getAttribute('aria-hidden')).toBe('true');
    // It lights the side of the others that faces it.
    expect(
      keys().map(({ dataset }: HTMLElement): (string | undefined)[] => [
        dataset['down'],
        dataset['light'],
      ]),
    ).toEqual([
      [undefined, 'right'],
      ['', undefined],
      [undefined, 'left'],
    ]);

    fixture.componentRef.setInput('code', '503');
    await fixture.whenStable();
    expect(digits()).toEqual(['5', '0', '3']);
  });
});
