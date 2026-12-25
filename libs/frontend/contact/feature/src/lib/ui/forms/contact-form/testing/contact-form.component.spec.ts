import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ToastService } from '@vfortin/ui';
import type { Mock } from 'vitest';
import { ContactFormComponent } from '@internal/contact-web-feature/lib/ui/forms/contact-form/contact-form.component';
import type { ContactFormValues } from '@internal/contact-web-feature/lib/ui/forms/contact-form/models/contact-form-values.model';

/**
 * Function setup
 *
 * @description
 * Renders the contact form alone and returns its fixture, root, emitted values and field helpers.
 *
 * @returns Fixture, DOM root, emitted values and typing and submission helpers.
 */
async function setup(): Promise<{
  fixture: ComponentFixture<ContactFormComponent>;
  root: HTMLElement;
  emitted: ContactFormValues[];
  type: (id: string, value: string) => Promise<void>;
  submit: () => Promise<void>;
  fill: () => Promise<void>;
  toastError: Mock;
  dismiss: Mock;
}> {
  const toastError: Mock = vi.fn();
  const dismiss: Mock = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: ToastService, useValue: { error: toastError, dismiss } },
    ],
  });
  const fixture: ComponentFixture<ContactFormComponent> =
    TestBed.createComponent(ContactFormComponent);
  const emitted: ContactFormValues[] = [];
  fixture.componentInstance.submitted.subscribe((values) => emitted.push(values));
  await fixture.whenStable();
  const root: HTMLElement = fixture.nativeElement;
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
  const submit: () => Promise<void> = async (): Promise<void> => {
    root.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
  };
  const fill: () => Promise<void> = async (): Promise<void> => {
    root.querySelector<HTMLButtonElement>('#contact-subject')?.click();
    await fixture.whenStable();
    // The list opens in an overlay, outside the form.
    document.querySelectorAll<HTMLElement>('[role="option"]')[1]?.click();
    await fixture.whenStable();
    await type('contact-name', 'Camille Martin');
    await type('contact-email', 'camille@exemple.fr');
    await type('contact-message', 'Bonjour, je voudrais discuter d’un projet web.');
  };
  return { fixture, root, emitted, type, submit, fill, toastError, dismiss };
}

describe('ContactFormComponent', () => {
  it('emits the valid values, honeypot included, without the locale', async () => {
    const { root, emitted, submit, fill, dismiss }: Awaited<ReturnType<typeof setup>> =
      await setup();
    await fill();
    expect(dismiss).not.toHaveBeenCalled();
    await submit();
    // The report of an earlier refusal would stay beside the result of this one.
    expect(dismiss).toHaveBeenCalledExactlyOnceWith('contact-form');
    expect(emitted).toEqual([
      {
        name: 'Camille Martin',
        email: 'camille@exemple.fr',
        subject: 'project',
        message: 'Bonjour, je voudrais discuter d’un projet web.',
        website: '',
      },
    ]);
    expect(root.querySelector('[data-slot="alert"]')).toBeNull();
  });

  it('flags one field in an error toast and counts the message length', async () => {
    const { root, emitted, type, submit, fill, toastError }: Awaited<ReturnType<typeof setup>> =
      await setup();
    await fill();
    await type('contact-name', 'x'.repeat(101));
    await submit();
    expect(emitted).toEqual([]);
    expect(toastError).toHaveBeenCalledWith('Le message n’est pas parti.', {
      id: 'contact-form',
      description: 'Un champ est à corriger dans le formulaire.',
    });
    expect(root.querySelector('#contact-name-error')?.textContent).toContain('Indiquez votre nom.');
    expect(root.textContent).toContain(
      `${'Bonjour, je voudrais discuter d’un projet web.'.length} / 2000`,
    );
  });

  it('chooses no subject for the visitor and asks for one', async () => {
    const { fixture, root, emitted, submit, fill }: Awaited<ReturnType<typeof setup>> =
      await setup();
    const subject: HTMLButtonElement | null = root.querySelector('#contact-subject');
    expect(subject?.getAttribute('role')).toBe('combobox');
    expect(subject?.getAttribute('aria-required')).toBe('true');
    expect(subject?.textContent?.trim()).toBe('Choisir un objet');
    expect(subject?.getAttribute('aria-invalid')).toBeNull();
    await submit();
    expect(subject?.getAttribute('aria-invalid')).toBe('true');
    expect(subject?.getAttribute('aria-describedby')).toBe('contact-subject-error');
    expect(root.querySelector('#contact-subject-error')?.textContent).toContain(
      'Choisissez un objet.',
    );
    expect(document.activeElement).toBe(subject);

    await fill();
    await fixture.whenStable();
    expect(subject?.textContent?.trim()).toBe('Un projet à construire');
    expect(subject?.getAttribute('aria-invalid')).toBeNull();
    await submit();
    expect(emitted.map((values) => values.subject)).toEqual(['project']);
  });

  it('shows the subjects and the button of the owner, and keeps those they left to the site', async () => {
    const { fixture, root, emitted, submit, fill }: Awaited<ReturnType<typeof setup>> =
      await setup();
    const subjects = async (): Promise<(string | undefined)[]> => {
      root.querySelector<HTMLButtonElement>('#contact-subject')?.click();
      await fixture.whenStable();
      const options: Element[] = [...document.querySelectorAll('[role="option"]')];
      root.querySelector<HTMLButtonElement>('#contact-subject')?.click();
      await fixture.whenStable();
      return options.map((option: Element): string | undefined => option.textContent?.trim());
    };
    const site: (string | undefined)[] = await subjects();
    expect(root.querySelector('button[type="submit"]')?.textContent?.trim()).toBe(
      'Envoyer le message',
    );
    fixture.componentRef.setInput('texts', {
      send: 'Envoyer ce message',
      subjectJob: null,
      subjectProject: 'Une application à créer',
      subjectOther: null,
    });
    await fixture.whenStable();
    expect(await subjects()).toEqual([site[0], 'Une application à créer', site[2]]);
    expect(root.querySelector('button[type="submit"]')?.textContent?.trim()).toBe(
      'Envoyer ce message',
    );
    // Another name, the same subject for the service.
    await fill();
    await submit();
    expect(emitted.map((values) => values.subject)).toEqual(['project']);
  });

  it('holds back the error of a field blurred by a press until the pointer is released', async () => {
    const { fixture, root, type, toastError }: Awaited<ReturnType<typeof setup>> = await setup();
    await type('contact-email', 'camille@');
    root
      .querySelector('button[type="submit"]')
      ?.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    root.querySelector('#contact-email')?.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(root.querySelector('#contact-email-error')).toBeNull();
    document.dispatchEvent(new Event('pointerup'));
    await fixture.whenStable();
    expect(root.querySelector('#contact-email')?.getAttribute('aria-invalid')).toBe('true');
    // A blur alone is not a submission: no toast.
    expect(toastError).not.toHaveBeenCalled();
  });

  it('keeps a server error on its field until the value changes', async () => {
    const { fixture, root, type, submit, fill }: Awaited<ReturnType<typeof setup>> = await setup();
    await fill();
    await submit();
    fixture.componentRef.setInput('serverErrors', [
      { field: 'email', message: 'Invalid' },
      { field: 'unknown', message: 'Ignored' },
    ]);
    await fixture.whenStable();
    expect(root.querySelector('#contact-email')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement?.id).toBe('contact-email');
    await type('contact-email', 'camille@exemple.com');
    expect(root.querySelector('#contact-email')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('reports a whole-request failure in a toast and shows the pending state', async () => {
    const { fixture, root, toastError }: Awaited<ReturnType<typeof setup>> = await setup();
    fixture.componentRef.setInput('failure', 'Trop de tentatives.');
    fixture.componentRef.setInput('pending', true);
    await fixture.whenStable();
    expect(toastError).toHaveBeenCalledWith('Le message n’est pas parti.', {
      id: 'contact-form',
      description: 'Trop de tentatives.',
    });
    const button: HTMLButtonElement | null =
      root.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(button?.disabled).toBe(true);
    expect(button?.getAttribute('aria-busy')).toBe('true');
    expect(button?.textContent).toContain('Envoi en cours');
  });
});
