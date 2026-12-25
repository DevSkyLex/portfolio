import type { Mock, MockInstance } from 'vitest';
import {
  type TestRequest,
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { LOCALE_ID } from '@angular/core';
import { type ComponentFixture, DeferBlockState, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { ToastService } from '@vfortin/ui';
import { ContactSectionComponent } from '@internal/contact-web-feature/lib/ui/sections/contact-section/contact-section.component';
import type { ContactTexts } from '@internal/contact-web-feature/lib/ui/sections/contact-section/models/contact-texts.interface';

/**
 * Constant TEXTS
 *
 * @description
 * Texts of the owner for the whole section, but the subjects.
 */
const TEXTS: ContactTexts = {
  title: 'Écrivez-moi',
  intro: 'Réponse sous deux jours.',
  send: 'Envoyer ce message',
  sentTitle: 'C’est parti',
  subjectJob: null,
  subjectProject: null,
  subjectOther: null,
};

/**
 * Function setup
 *
 * @description
 * Creates the contact section with an English locale and returns its fixture, DOM root, interaction
 * helpers, and HTTP test backend.
 *
 * @returns Initialized component fixture, its root element, form interaction helpers, and HTTP test backend.
 */
async function setup(): Promise<{
  fixture: ComponentFixture<ContactSectionComponent>;
  root: HTMLElement;
  type: (id: string, value: string) => Promise<void>;
  choose: () => Promise<void>;
  submit: () => Promise<void>;
  backend: HttpTestingController;
}> {
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideRouter([]),
      provideHttpClientTesting(),
      { provide: LOCALE_ID, useValue: 'en-US' },
    ],
  });
  const fixture: ComponentFixture<ContactSectionComponent> =
    TestBed.createComponent(ContactSectionComponent);
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
  /**
   * Function type
   *
   * @description
   * Sets a form control value, dispatches the input event, and waits for Signal Forms to update.
   *
   * @param {string} id - Contact field element id.
   * @param {string} value - Input value to enter.
   *
   * @returns {Promise<void>} Resolves when the fixture becomes stable.
   */
  const type: (id: string, value: string) => Promise<void> = async (
    id: string,
    value: string,
  ): Promise<void> => {
    const field: HTMLInputElement | HTMLTextAreaElement | null = root.querySelector<
      HTMLInputElement | HTMLTextAreaElement
    >(`#${id}`);
    if (!field) throw new Error(`field ${id} missing`);
    field.value = value;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };
  /**
   * Function submit
   *
   * @description
   * Dispatches a cancelable submit event on the contact form and waits for its handler to settle.
   *
   * @returns {Promise<void>} Resolves when the fixture becomes stable.
   */
  const submit: () => Promise<void> = async (): Promise<void> => {
    root.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await fixture.whenStable();
  };
  return {
    fixture,
    root,
    type,
    choose: async (): Promise<void> => {
      root.querySelector<HTMLButtonElement>('#contact-subject')?.click();
      await fixture.whenStable();
      document.querySelectorAll<HTMLElement>('[role="option"]')[1]?.click();
      await fixture.whenStable();
    },
    submit,
    backend: TestBed.inject<HttpTestingController>(HttpTestingController),
  };
}

describe('ContactSectionComponent', () => {
  it('sets the e-mail address apart, then lists the profiles with the icon of their kind', async () => {
    const { fixture, root }: Awaited<ReturnType<typeof setup>> = await setup();
    expect(root.querySelector('ul[role="list"]')).toBeNull();
    fixture.componentRef.setInput('links', [
      {
        kind: 'email',
        href: 'mailto:morgan@example.com',
        label: 'morgan@example.com',
      },
      { kind: 'malt', href: 'https://www.malt.fr/profile/x', label: 'Malt' },
    ]);
    await fixture.whenStable();
    for (const block of await fixture.getDeferBlocks())
      await block.render(DeferBlockState.Complete);
    const links: HTMLAnchorElement[] = [
      ...root.querySelectorAll<HTMLAnchorElement>('ul[role="list"] a'),
    ];
    expect(root.querySelector('a[href="mailto:morgan@example.com"]')?.textContent?.trim()).toBe(
      'morgan@example.com',
    );
    expect(
      links.map((link) => [link.getAttribute('href'), link.getAttribute('aria-label')]),
    ).toEqual([['https://www.malt.fr/profile/x', 'Malt']]);
    expect(links.every((link) => link.querySelector('ui-profile-icon svg') !== null)).toBe(true);
  });

  it('shows the texts of the site while the owner gave none', async () => {
    const { root }: Awaited<ReturnType<typeof setup>> = await setup();
    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Contact');
    expect(root.querySelector('ui-section-heading + p')?.textContent?.trim()).toBe(
      'Pour un poste, une mission ou une question.',
    );
    expect(root.querySelector('button[type="submit"]')?.textContent?.trim()).toBe(
      'Envoyer le message',
    );
  });

  it('shows the texts of the owner, a long introduction as a paragraph', async () => {
    const { fixture, root }: Awaited<ReturnType<typeof setup>> = await setup();
    const lead = (): HTMLElement | null => root.querySelector('ui-section-heading + p');
    /** Whether the introduction has the size of the title. */
    const large = async (intro: string): Promise<boolean | undefined> => {
      fixture.componentRef.setInput('texts', { ...TEXTS, intro });
      await fixture.whenStable();
      expect(lead()?.textContent?.trim()).toBe(intro);
      return lead()?.classList.contains('text-d1');
    };
    expect(await large('x'.repeat(70))).toBe(true);
    expect(await large('x'.repeat(71))).toBe(false);
    expect(root.querySelector('#contact-title')?.textContent?.trim()).toBe('Écrivez-moi');
    expect(root.querySelector('button[type="submit"]')?.textContent?.trim()).toBe(
      'Envoyer ce message',
    );
  });

  it('adds the availability under the introduction and the CV before the profiles', async () => {
    const { fixture, root }: Awaited<ReturnType<typeof setup>> = await setup();
    fixture.componentRef.setInput('availability', 'Disponible dès maintenant');
    fixture.componentRef.setInput('cv', {
      href: '/media/cv.pdf',
      label: 'Voir mon CV',
      name: 'Voir mon CV (PDF, 242 ko)',
    });
    await fixture.whenStable();
    expect(root.querySelector('ui-section-heading + p + p')?.textContent?.trim()).toBe(
      'Disponible dès maintenant',
    );
    // On its own while there is no profile.
    const names = (): (string | null)[] =>
      [...root.querySelectorAll('ul[role="list"] a')].map((link) =>
        link.getAttribute('aria-label'),
      );
    expect(names()).toEqual(['Voir mon CV (PDF, 242 ko)']);
    fixture.componentRef.setInput('links', [
      { kind: 'malt', href: 'https://www.malt.fr/profile/x', label: 'Malt' },
    ]);
    await fixture.whenStable();
    expect(names()).toEqual(['Voir mon CV (PDF, 242 ko)', 'Malt']);
    expect(root.querySelector('a[href="/media/cv.pdf"]')?.textContent?.trim()).toBe('Voir mon CV');
  });

  it('copies the address and says so, or says that the browser refused', async () => {
    const { fixture, root }: Awaited<ReturnType<typeof setup>> = await setup();
    fixture.componentRef.setInput('links', [
      { kind: 'email', href: 'mailto:morgan@example.com', label: 'morgan@example.com' },
    ]);
    await fixture.whenStable();
    const writeText: Mock<(text: string) => Promise<void>> = vi
      .fn<(text: string) => Promise<void>>()
      .mockResolvedValueOnce()
      .mockRejectedValueOnce(new Error('Refused.'));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    try {
      const button: HTMLButtonElement | null = root.querySelector<HTMLButtonElement>(
        'button[aria-label="Copier l’adresse e-mail"]',
      );
      const status: Element | null = root.querySelector('button + [role="status"]');
      button?.click();
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
      expect(writeText).toHaveBeenCalledWith('morgan@example.com');
      expect(status?.textContent).toBe('Adresse copiée');
      button?.click();
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
      expect(status?.textContent).toBe('La copie a échoué');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('refuses to send an incomplete form and flags each field', async () => {
    const { root, type, submit, backend }: Awaited<ReturnType<typeof setup>> = await setup();
    const error: MockInstance<ToastService['error']> = vi.spyOn(
      TestBed.inject(ToastService),
      'error',
    );
    await type('contact-email', 'camille@');
    await submit();
    expect(error).toHaveBeenCalledWith('Le message n’est pas parti.', {
      id: 'contact-form',
      description: '4 champs sont à corriger dans le formulaire.',
    });
    const invalid: string[] = [...root.querySelectorAll('[aria-invalid="true"]')].map(
      (el) => el.id,
    );
    expect(invalid).toEqual([
      'contact-subject',
      'contact-name',
      'contact-email',
      'contact-message',
    ]);
    expect(root.querySelector('#contact-email')?.getAttribute('aria-describedby')).toBe(
      'contact-email-error',
    );
    backend.expectNone('/api/contact/messages');
  });

  it('sends the message, replaces the form with a confirmation and brings back a blank form', async () => {
    const { fixture, root, type, choose, submit, backend }: Awaited<ReturnType<typeof setup>> =
      await setup();
    const success: MockInstance<ToastService['success']> = vi.spyOn(
      TestBed.inject(ToastService),
      'success',
    );
    await choose();
    await type('contact-name', 'Camille Martin');
    await type('contact-email', 'camille@exemple.fr');
    await type('contact-message', 'Bonjour, je voudrais discuter d’un projet web.');
    await submit();
    const call: TestRequest = backend.expectOne('/api/contact/messages');
    expect(call.request.body).toMatchObject({
      name: 'Camille Martin',
      subject: 'project',
      locale: 'en',
      company: null,
      website: '',
    });
    call.flush({ status: 'received' }, { status: 202, statusText: 'Accepted' });
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(success).not.toHaveBeenCalled();
    expect(root.querySelector('form')).toBeNull();
    const confirmation: HTMLElement | null = root.querySelector('[role="status"]');
    const title: Element | null = root.querySelector('#contact-sent-title');
    expect(title?.textContent?.trim()).toBe('Message envoyé');
    fixture.componentRef.setInput('texts', TEXTS);
    await fixture.whenStable();
    expect(title?.textContent?.trim()).toBe('C’est parti');
    // Whatever its words, it stays on the tile.
    expect(title?.parentElement?.classList).toContain('wrap-anywhere');
    // On the tile of the form, which stays in place.
    expect(confirmation?.closest('[data-slot="tile"]')).not.toBeNull();
    expect(confirmation?.textContent?.replace(/\s+/g, ' ')).toContain(
      'Merci Camille. Je vous réponds à camille@exemple.fr au plus vite.',
    );
    expect(document.activeElement?.id).toBe('contact-sent-title');

    confirmation?.querySelector<HTMLButtonElement>('button')?.click();
    await fixture.whenStable();
    expect(root.querySelector('[role="status"]')).toBeNull();
    expect(root.querySelector<HTMLInputElement>('#contact-name')?.value).toBe('');
    expect(root.querySelector<HTMLTextAreaElement>('#contact-message')?.value).toBe('');
    expect(document.activeElement?.id).toBe('contact-subject');
  });

  it.each<{ readonly title: string; readonly texts: ContactTexts | null }>([
    { title: 'the site', texts: null },
    { title: 'the owner', texts: TEXTS },
  ])(
    'places the title of $title clear of the header, rather than leave it to the browser',
    async ({ texts }: { readonly texts: ContactTexts | null }) => {
      const { fixture, type, choose, submit, backend }: Awaited<ReturnType<typeof setup>> =
        await setup();
      fixture.componentRef.setInput('texts', texts);
      const scroll: MockInstance<Element['scrollIntoView']> = vi.spyOn(
        Element.prototype,
        'scrollIntoView',
      );
      const focus: MockInstance<HTMLElement['focus']> = vi.spyOn(HTMLElement.prototype, 'focus');
      await choose();
      await type('contact-name', 'Camille Martin');
      await type('contact-email', 'camille@exemple.fr');
      await type('contact-message', 'Bonjour, je voudrais discuter d’un projet web.');
      await submit();
      scroll.mockClear();
      backend
        .expectOne('/api/contact/messages')
        .flush({ status: 'received' }, { status: 202, statusText: 'Accepted' });
      await new Promise((resolve) => setTimeout(resolve));
      await fixture.whenStable();
      expect(document.activeElement?.id).toBe('contact-sent-title');
      expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
      expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' });
    },
  );

  it('attaches a server-returned error to the field', async () => {
    const { fixture, root, type, choose, submit, backend }: Awaited<ReturnType<typeof setup>> =
      await setup();
    await choose();
    await type('contact-name', 'Camille Martin');
    await type('contact-email', 'camille@exemple.fr');
    await type('contact-message', 'Bonjour, je voudrais discuter d’un projet web.');
    await submit();
    backend
      .expectOne('/api/contact/messages')
      .flush(
        { code: 'request.invalid', errors: [{ field: 'email', message: 'Invalid' }] },
        { status: 400, statusText: 'Bad Request' },
      );
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(root.querySelector('#contact-email-error')?.textContent).toContain(
      'Indiquez une adresse e-mail valide',
    );
  });

  it('reports the rate limit in a toast without a field error', async () => {
    const { fixture, root, type, choose, submit, backend }: Awaited<ReturnType<typeof setup>> =
      await setup();
    const error: MockInstance<ToastService['error']> = vi.spyOn(
      TestBed.inject(ToastService),
      'error',
    );
    await choose();
    await type('contact-name', 'Camille Martin');
    await type('contact-email', 'camille@exemple.fr');
    await type('contact-message', 'Bonjour, je voudrais discuter d’un projet web.');
    await submit();
    backend
      .expectOne('/api/contact/messages')
      .flush({ code: 'contact.rate-limited' }, { status: 429, statusText: 'Too Many Requests' });
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(error).toHaveBeenCalledWith('Le message n’est pas parti.', {
      id: 'contact-form',
      description: expect.stringContaining('Trop de tentatives'),
    });
    expect(root.querySelector('[aria-invalid="true"]')).toBeNull();
  });
});
