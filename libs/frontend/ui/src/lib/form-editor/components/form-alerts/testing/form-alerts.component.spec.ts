import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { FormAlertsComponent } from '@internal/ui/lib/form-editor/components/form-alerts/form-alerts.component';
import type { FormFailure } from '@internal/ui/lib/form-editor/components/form-alerts/models/form-failure.interface';
import type { Mock } from 'vitest';

/**
 * Function render
 *
 * @description
 * Renders the alerts of a page that names its content.
 *
 * @param {Readonly<Record<string, unknown>>} inputs - Inputs of the case.
 *
 * @returns {Promise<ComponentFixture<FormAlertsComponent>>} Stable fixture.
 */
async function render(
  inputs: Readonly<Record<string, unknown>>,
): Promise<ComponentFixture<FormAlertsComponent>> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture: ComponentFixture<FormAlertsComponent> =
    TestBed.createComponent(FormAlertsComponent);
  const given: Readonly<Record<string, unknown>> = {
    conflictTitle: 'Modifié ailleurs',
    failureTitle: 'Lecture impossible',
    loadingLabel: 'Chargement',
    ...inputs,
  };
  for (const [name, value] of Object.entries(given)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  return fixture;
}

/**
 * Function rootOf
 *
 * @description
 * Host element of the alerts.
 *
 * @param {ComponentFixture<FormAlertsComponent>} fixture - Fixture.
 *
 * @returns {HTMLElement} Host.
 */
function rootOf(fixture: ComponentFixture<FormAlertsComponent>): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

/**
 * Function textOf
 *
 * @description
 * Trimmed text of the first match, empty when nothing matches.
 *
 * @param {ComponentFixture<FormAlertsComponent>} fixture - Fixture.
 * @param {string} selector - Element to read.
 *
 * @returns {string} Text.
 */
function textOf(fixture: ComponentFixture<FormAlertsComponent>, selector: string): string {
  return rootOf(fixture).querySelector(selector)?.textContent.trim() ?? '';
}

/**
 * Function reloads
 *
 * @description
 * Clicks the only button and counts the reloads it asks for.
 *
 * @param {ComponentFixture<FormAlertsComponent>} fixture - Fixture.
 *
 * @returns {number} Number of reloads.
 */
function reloads(fixture: ComponentFixture<FormAlertsComponent>): number {
  const reloaded: Mock<() => void> = vi.fn<() => void>();
  fixture.componentInstance.reloaded.subscribe(reloaded);
  rootOf(fixture).querySelector<HTMLButtonElement>('button')?.click();
  return reloaded.mock.calls.length;
}

/**
 * Function give
 *
 * @description
 * Gives inputs to the alerts, as the page does while it reads, and waits for the rendering.
 *
 * @param {ComponentFixture<FormAlertsComponent>} fixture - Fixture.
 * @param {Readonly<Record<string, unknown>>} inputs - Inputs that change.
 *
 * @returns {Promise<void>} Stable alerts.
 */
async function give(
  fixture: ComponentFixture<FormAlertsComponent>,
  inputs: Readonly<Record<string, unknown>>,
): Promise<void> {
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
}

/**
 * Function press
 *
 * @description
 * Focuses the only button, then clicks it.
 *
 * @param {ComponentFixture<FormAlertsComponent>} fixture - Fixture.
 *
 * @returns {void}
 */
function press(fixture: ComponentFixture<FormAlertsComponent>): void {
  const button: HTMLButtonElement | null = rootOf(fixture).querySelector('button');
  button?.focus();
  button?.click();
}

describe('FormAlertsComponent', (): void => {
  it('says nothing above a form that is ready', async (): Promise<void> => {
    const fixture: ComponentFixture<FormAlertsComponent> = await render({ ready: true });
    expect(rootOf(fixture).childElementCount).toBe(0);
  });

  it('shows a conflict above the form and asks to reload', async (): Promise<void> => {
    const fixture: ComponentFixture<FormAlertsComponent> = await render({
      ready: true,
      conflict: true,
    });
    expect(textOf(fixture, '[data-slot="alert-title"]')).toBe('Modifié ailleurs');
    expect(textOf(fixture, '[data-slot="alert-description"] p')).toBe(
      'Recharger remplace vos modifications.',
    );
    expect(textOf(fixture, 'button')).toBe('Recharger');
    // A plain alert, in no box of its own.
    expect(rootOf(fixture).firstElementChild?.getAttribute('data-slot')).toBe('alert');
    expect(reloads(fixture)).toBe(1);
  });

  it('says why a reload failed, beside its button, until the next conflict', async (): Promise<void> => {
    const offline: FormFailure = { message: 'La connexion est indisponible.', status: 0 };
    const fixture: ComponentFixture<FormAlertsComponent> = await render({
      ready: true,
      conflict: true,
      // A read that failed before the conflict does not answer its button.
      failure: offline,
    });
    expect(textOf(fixture, '[role="alert"]')).not.toContain(offline.message);
    press(fixture);
    await give(fixture, { failure: null });
    await give(fixture, { failure: offline });
    expect(textOf(fixture, '[role="alert"]')).toContain(offline.message);
    expect(document.activeElement?.textContent.trim()).toBe('Recharger');
    await give(fixture, { conflict: false });
    await give(fixture, { conflict: true });
    expect(textOf(fixture, '[role="alert"]')).not.toContain(offline.message);
  });

  it('gives the focus of the retry to the next failure, then to the form', async (): Promise<void> => {
    const failure: FormFailure = { message: 'Serveur injoignable.', status: 503 };
    const fixture: ComponentFixture<FormAlertsComponent> = await render({ ready: false, failure });
    expect(document.activeElement).toBe(document.body);
    press(fixture);
    await give(fixture, { failure: null });
    expect(document.activeElement).toBe(document.body);
    await give(fixture, { failure });
    expect(document.activeElement?.textContent.trim()).toBe('Réessayer');
    press(fixture);
    await give(fixture, { failure: null });
    const form: HTMLFormElement = document.createElement('form');
    form.tabIndex = -1;
    rootOf(fixture).after(form);
    await give(fixture, { ready: true });
    expect(document.activeElement).toBe(form);
    form.remove();
  });

  it('announces the loading over one skeleton per section', async (): Promise<void> => {
    const fixture: ComponentFixture<FormAlertsComponent> = await render({
      ready: false,
      sections: 3,
    });
    expect(textOf(fixture, '[role="status"]')).toBe('Chargement');
    expect(
      rootOf(fixture).querySelectorAll(
        '[data-slot="settings"][aria-hidden="true"] > [data-slot="settings-section"]',
      ),
    ).toHaveLength(3);
  });

  it('shows why the read failed in place of the skeleton, with a retry', async (): Promise<void> => {
    const fixture: ComponentFixture<FormAlertsComponent> = await render({
      ready: false,
      failure: { message: 'Serveur injoignable.', status: 503 },
    });
    expect(textOf(fixture, '[data-slot="alert-title"]')).toBe('Lecture impossible');
    expect(textOf(fixture, '[data-slot="alert-description"] p')).toBe('Serveur injoignable.');
    expect(rootOf(fixture).querySelector('[role="status"], [data-slot="skeleton"]')).toBeNull();
    expect(rootOf(fixture).firstElementChild?.getAttribute('data-slot')).toBe('alert');
    expect(textOf(fixture, 'button')).toBe('Réessayer');
    expect(reloads(fixture)).toBe(1);
  });

  it('links a missing entry back to its list', async (): Promise<void> => {
    const fixture: ComponentFixture<FormAlertsComponent> = await render({
      ready: false,
      failure: { message: 'Introuvable.', status: 404 },
      missingTitle: 'Question introuvable',
      backLabel: 'Toutes les questions',
    });
    expect(textOf(fixture, '[data-slot="alert-title"]')).toBe('Question introuvable');
    expect(textOf(fixture, '[data-slot="alert-description"] p')).toBe(
      'Elle a peut-être été supprimée, ou son adresse est incorrecte.',
    );
    expect(textOf(fixture, 'a')).toBe('Toutes les questions');
    expect(rootOf(fixture).querySelector('button')).toBeNull();
  });

  it('treats a 404 as a failure on a page that has no list', async (): Promise<void> => {
    const fixture: ComponentFixture<FormAlertsComponent> = await render({
      ready: false,
      failure: { message: 'Introuvable.', status: 404 },
    });
    expect(textOf(fixture, '[data-slot="alert-title"]')).toBe('Lecture impossible');
    expect(textOf(fixture, 'button')).toBe('Réessayer');
  });
});
