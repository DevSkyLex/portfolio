import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { lucideBell } from '@ng-icons/lucide';
import { MailRowComponent } from '@internal/contact-web-feature-admin/lib/ui/components/mail-row/mail-row.component';

/**
 * Component HostComponent
 * @class HostComponent
 *
 * @description
 * List with the row of an automatic mail and the row of a reply template.
 */
@Component({
  selector: 'contact-mail-row-host',
  imports: [MailRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <contact-mail-row
      name="Notification"
      summary="À vous, pour chaque message reçu."
      [icon]="icon"
      [link]="['/mails', 'notification']"
      ><span>Toujours envoyée</span></contact-mail-row
    >
    <contact-mail-row name="Décliner" summary="Re: [objet]" [link]="['/mails', 'shipped']" />
  `,
})
class HostComponent {
  // #region Properties
  /**
   * Property icon
   * @readonly
   *
   * @description
   * Icon of the automatic mail.
   *
   * @type {typeof lucideBell}
   */
  protected readonly icon: typeof lucideBell = lucideBell;
  // #endregion
}

describe('MailRowComponent', (): void => {
  it('opens the mail from the whole row, named by its texts and its state', async (): Promise<void> => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const [automatic, reply] = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('a'),
    ];
    expect(automatic?.getAttribute('href')).toBe('/mails/notification');
    const texts: (string | undefined)[] = [...(automatic?.querySelectorAll('span') ?? [])]
      .filter((part: HTMLElement): boolean => part.childElementCount === 0)
      .map((part: HTMLElement): string | undefined => part.textContent?.trim());
    expect(texts).toEqual([
      'Notification',
      'Toujours envoyée',
      'À vous, pour chaque message reçu.',
    ]);
    expect(automatic?.getAttribute('data-slot')).toBe('item');
    expect(automatic?.querySelector('[data-slot="item-media"] ng-icon')).not.toBeNull();
    // A list of mails of the same kind needs no icon to tell them apart.
    expect(reply?.getAttribute('href')).toBe('/mails/shipped');
    expect(reply?.querySelector('[data-slot="item-media"]')).toBeNull();
  });
});
