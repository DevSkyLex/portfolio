import {
  Component,
  LOCALE_ID,
  signal,
  viewChild,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SkillGroupDraft } from '@vfortin/content-web-data-access/admin';
import type { SkillsFormValues } from '@internal/content-web-feature-admin/lib/ui/forms/skills-form/models/skills-form-values.model';
import { SkillsFormComponent } from '@internal/content-web-feature-admin/lib/ui/forms/skills-form/skills-form.component';
import type { ServerFieldError } from '@internal/content-web-feature-admin/lib/utils/sent-field-error/sent-field-error.utils';

/**
 * Function group
 *
 * @description
 * Builds a complete group.
 *
 * @param {string} name - French name.
 * @param {string[]} techs - Technologies.
 * @param {string} id - Identifier, empty for a group that was never saved.
 *
 * @returns {SkillGroupDraft} The group.
 */
const group = (
  name: string,
  techs: string[] = ['angular'],
  id: string = name.toLowerCase(),
): SkillGroupDraft => ({
  id,
  domain: { fr: name, en: `${name} (en)` },
  usage: { fr: `Usage de ${name}.`, en: `Use of ${name}.` },
  techs,
});

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Page around the form: it hands the stored groups and the errors, and keeps what the form sends.
 */
@Component({
  imports: [SkillsFormComponent],
  template: `<content-skills-form
    [values]="values()"
    [pending]="pending()"
    [serverErrors]="errors()"
    (submitted)="sent.push($event)"
    (siteGroupsRequested)="requests.push('site')"
  />`,
})
class HostComponent {
  // #region Properties
  /**
   * Property values
   * @readonly
   *
   * @description
   * Stored groups.
   *
   * @type {WritableSignal<SkillsFormValues>}
   */
  public readonly values: WritableSignal<SkillsFormValues> = signal<SkillsFormValues>({
    groups: [],
  });

  /**
   * Property pending
   * @readonly
   *
   * @description
   * Whether a save is running.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly pending: WritableSignal<boolean> = signal<boolean>(false);

  /**
   * Property errors
   * @readonly
   *
   * @description
   * Errors of the service.
   *
   * @type {WritableSignal<readonly ServerFieldError[]>}
   */
  public readonly errors: WritableSignal<readonly ServerFieldError[]> = signal<
    readonly ServerFieldError[]
  >([]);

  /**
   * Property sent
   * @readonly
   *
   * @description
   * Values that the form sent.
   *
   * @type {SkillsFormValues[]}
   */
  public readonly sent: SkillsFormValues[] = [];

  /**
   * Property requests
   * @readonly
   *
   * @description
   * Requests for the groups of the site.
   *
   * @type {string[]}
   */
  public readonly requests: string[] = [];

  /**
   * Property form
   * @readonly
   *
   * @description
   * The form.
   *
   * @type {Signal<SkillsFormComponent>}
   */
  public readonly form: Signal<SkillsFormComponent> =
    viewChild.required<SkillsFormComponent>(SkillsFormComponent);
  // #endregion
}

/**
 * Interface Opened
 *
 * @description
 * Harness of the rendered form.
 */
interface Opened {
  readonly host: HostComponent;
  readonly root: HTMLElement;
  readonly settle: () => Promise<void>;
}

/**
 * Function open
 *
 * @description
 * Renders the form with stored groups.
 *
 * @param {SkillGroupDraft[]} groups - Stored groups.
 *
 * @returns {Promise<Opened>} Harness.
 */
async function open(groups: SkillGroupDraft[]): Promise<Opened> {
  TestBed.configureTestingModule({
    providers: [{ provide: LOCALE_ID, useValue: 'fr' }, provideRouter([])],
  });
  const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
  const root: HTMLElement = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  fixture.componentInstance.values.set({ groups });
  const settle = async (): Promise<void> => {
    await fixture.whenStable();
  };
  await settle();
  return { host: fixture.componentInstance, root, settle };
}

/**
 * Function rows
 *
 * @description
 * Buttons that unfold the rows, in their order.
 *
 * @param {HTMLElement} root - Form.
 *
 * @returns {HTMLButtonElement[]} Buttons.
 */
const rows = (root: HTMLElement): HTMLButtonElement[] => [
  ...root.querySelectorAll<HTMLButtonElement>('li [data-slot="collapsible-trigger"]'),
];

/**
 * Function names
 *
 * @description
 * Names of the rows, in their order.
 *
 * @param {HTMLElement} root - Form.
 *
 * @returns {(string | undefined)[]} Names.
 */
const names = (root: HTMLElement): (string | undefined)[] =>
  rows(root).map((row: HTMLButtonElement): string | undefined => row.textContent?.trim());

/**
 * Function opened
 *
 * @description
 * Names of the unfolded rows.
 *
 * @param {HTMLElement} root - Form.
 *
 * @returns {(string | undefined)[]} Names.
 */
const opened = (root: HTMLElement): (string | undefined)[] =>
  names(root).filter(
    (_name: string | undefined, index: number): boolean =>
      rows(root)[index]?.getAttribute('aria-expanded') === 'true',
  );

/**
 * Function part
 *
 * @description
 * Element of a row, by the end of its id.
 *
 * @param {HTMLElement} root - Form.
 * @param {number} index - Place of the row.
 * @param {string} name - End of the id.
 *
 * @returns {HTMLElement} The element.
 */
function part(root: HTMLElement, index: number, name: string): HTMLElement {
  const row: Element | null | undefined = rows(root)[index]?.closest('li');
  const found: HTMLElement | null | undefined = row?.querySelector<HTMLElement>(
    `#${row.id}-${name}`,
  );
  if (!found) throw new Error(`${name} missing in row ${index}`);
  return found;
}

/**
 * Function button
 *
 * @description
 * Button of the form or of the open dialog, by its text.
 *
 * @param {ParentNode} root - Where to look.
 * @param {string} label - Text of the button.
 *
 * @returns {HTMLButtonElement} The button.
 */
function button(root: ParentNode, label: string): HTMLButtonElement {
  const found: HTMLButtonElement | undefined = [
    ...root.querySelectorAll<HTMLButtonElement>('button'),
  ].find((candidate: HTMLButtonElement): boolean => candidate.textContent?.trim() === label);
  if (!found) throw new Error(`${label} missing`);
  return found;
}

/**
 * Function type
 *
 * @description
 * Types a text into a field.
 *
 * @param {Opened} form - Harness.
 * @param {HTMLElement} field - Field.
 * @param {string} value - Text.
 *
 * @returns {Promise<void>} Completion.
 */
async function type(form: Opened, field: HTMLElement, value: string): Promise<void> {
  (field as HTMLInputElement).value = value;
  field.dispatchEvent(new Event('input'));
  await form.settle();
}

/**
 * Function answerDiscard
 *
 * @description
 * Asks to give the changes up, then answers the dialog.
 *
 * @param {Opened} form - Harness.
 * @param {string} answer - Text of the button of the dialog.
 *
 * @returns {Promise<void>} Completion.
 */
async function answerDiscard(form: Opened, answer: string): Promise<void> {
  button(form.root, 'Abandonner').click();
  await form.settle();
  const panel: HTMLElement | null = document.querySelector('[role="alertdialog"]');
  if (!panel) throw new Error('dialog missing');
  [...panel.querySelectorAll<HTMLButtonElement>('button')]
    .find((choice: HTMLButtonElement): boolean => choice.textContent?.includes(answer) ?? false)
    ?.click();
  await vi.waitFor((): void => expect(document.querySelector('[role="alertdialog"]')).toBeNull());
  await form.settle();
}

describe('SkillsFormComponent', (): void => {
  afterEach((): void => document.body.replaceChildren());

  it('sums up a folded group by its name, its usage and six logos at most', async (): Promise<void> => {
    const { root } = await open([
      group('Interfaces', [
        'angular',
        'react',
        'vue',
        'svelte',
        'html',
        'css',
        'typescript',
        'rxjs',
      ]),
      group('Services', ['nestjs']),
    ]);
    expect(names(root)).toEqual(['Interfaces', 'Services']);
    expect(opened(root)).toEqual([]);
    const [first, second] = [0, 1].map(
      (index: number): HTMLElement | null => part(root, index, 'techs-names').parentElement,
    );
    expect(first?.querySelectorAll('content-tech-icon')).toHaveLength(6);
    expect(first?.textContent).toContain('+2');
    expect(second?.querySelectorAll('content-tech-icon')).toHaveLength(1);
    expect(second?.textContent).not.toContain('+');
    expect(
      rows(root)[0]
        ?.getAttribute('aria-describedby')
        ?.split(' ')
        .map((id: string): string | undefined => root.querySelector(`#${id}`)?.textContent?.trim()),
    ).toEqual([
      'Usage de Interfaces.',
      'Angular, React, Vue.js, Svelte, HTML, CSS, TypeScript, RxJS',
    ]);
  });

  it('unfolds a row without folding the others', async (): Promise<void> => {
    const form: Opened = await open([group('Interfaces'), group('Services')]);
    const [first, second] = rows(form.root);
    first?.click();
    second?.click();
    await form.settle();
    expect(opened(form.root)).toEqual(['Interfaces', 'Services']);
    expect(
      form.root.querySelector(`#${first?.getAttribute('aria-controls')}`)?.textContent,
    ).toMatch(/Domaine[\s\S]*Usage[\s\S]*Technologies[\s\S]*Supprimer le groupe/);
    first?.click();
    await form.settle();
    expect(opened(form.root)).toEqual(['Services']);
    expect(form.host.form().dirty()).toBe(false);
  });

  it('opens a new group with the focus in its French name, until there are six', async (): Promise<void> => {
    const form: Opened = await open(
      ['Un', 'Deux', 'Trois', 'Quatre'].map((name: string): SkillGroupDraft => group(name)),
    );
    button(form.root, 'Ajouter un groupe').click();
    await form.settle();
    expect(names(form.root).at(-1)).toBe('Nouveau groupe');
    expect(opened(form.root)).toEqual(['Nouveau groupe']);
    expect(document.activeElement).toBe(part(form.root, 4, 'domain-fr'));
    expect(form.host.form().dirty()).toBe(true);
    // The row takes the name as it is typed.
    await type(form, part(form.root, 4, 'domain-fr'), 'Cinq');
    expect(names(form.root).at(-1)).toBe('Cinq');
    button(form.root, 'Ajouter un groupe').click();
    await form.settle();
    expect(rows(form.root)).toHaveLength(6);
    expect(button(form.root, 'Ajouter un groupe').disabled).toBe(true);
    expect(form.root.textContent).toContain('6 / 6');
  });

  it('refuses an incomplete group: it opens the rows in error and focuses the first field', async (): Promise<void> => {
    const form: Opened = await open([
      group('Interfaces'),
      { ...group('Services'), usage: { fr: 'Des services.', en: ' ' } },
      group('Outils', []),
    ]);
    form.host.form().submit();
    await form.settle();
    expect(form.host.sent).toEqual([]);
    expect(opened(form.root)).toEqual(['Services', 'Outils']);
    expect(document.activeElement).toBe(part(form.root, 1, 'usage-en'));
    expect(part(form.root, 2, 'techs-error').textContent).toContain(
      'Ajoutez au moins une technologie.',
    );
    // Folded again, the row says that something is left to correct, in place of its usage.
    rows(form.root)[1]?.click();
    await form.settle();
    expect(part(form.root, 1, 'summary').textContent?.trim()).toBe('À corriger');
    await type(form, part(form.root, 1, 'usage-en'), 'Services.');
    expect(part(form.root, 1, 'summary').textContent?.trim()).toBe('Des services.');
  });

  it('moves a group with the arrows of its grip, which keeps the focus, and sends the new order', async (): Promise<void> => {
    const form: Opened = await open([group('Interfaces'), group('Services'), group('Outils')]);
    rows(form.root)[0]?.click();
    await form.settle();
    const grip: HTMLElement = part(form.root, 0, 'handle');
    grip.focus();
    grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await form.settle();
    expect(names(form.root)).toEqual(['Services', 'Interfaces', 'Outils']);
    expect(document.activeElement).toBe(part(form.root, 1, 'handle'));
    // The row stays open where it goes.
    expect(opened(form.root)).toEqual(['Interfaces']);
    form.host.form().submit();
    expect(form.host.sent).toEqual([
      { groups: [group('Services'), group('Interfaces'), group('Outils')] },
    ]);
  });

  it('gives the focus to the next group after a removal, then to the button that adds one', async (): Promise<void> => {
    const form: Opened = await open([group('Interfaces'), group('Services'), group('Outils')]);
    const remove = async (index: number): Promise<void> => {
      const row: Element | null | undefined = rows(form.root)[index]?.closest('li');
      if (row) button(row, 'Supprimer le groupe').click();
      await form.settle();
    };
    await remove(1);
    expect(names(form.root)).toEqual(['Interfaces', 'Outils']);
    expect(document.activeElement).toBe(rows(form.root)[1]);
    expect(form.root.querySelector('form > [role="status"]')?.textContent).toBe(
      'Groupe «\u00a0Services\u00a0» supprimé.',
    );
    await remove(1);
    expect(document.activeElement).toBe(rows(form.root)[0]);
    await remove(0);
    expect(document.activeElement).toBe(button(form.root, 'Ajouter un groupe'));
    // An empty list can be saved: the page says what the site does then.
    expect(form.root.textContent).toContain('Sans groupe, le site reprend');
    form.host.form().submit();
    expect(form.host.sent).toEqual([{ groups: [] }]);
  });

  it('names the groups that it offers by what the site shows for now', async (): Promise<void> => {
    const form: Opened = await open([]);
    button(form.root, 'Reprendre les groupes actuels').click();
    expect(form.host.requests).toEqual(['site']);
    // Emptied but not saved: the site still shows the stored groups.
    form.host.values.set({ groups: [group('Interfaces')] });
    await form.settle();
    button(form.root, 'Supprimer le groupe').click();
    await form.settle();
    expect(button(form.root, 'Reprendre ces groupes')).toBeDefined();
  });

  it('fills an empty list with groups to save, and never replaces one', async (): Promise<void> => {
    const form: Opened = await open([]);
    form.host.form().fill([group('Interfaces', ['angular'], ''), group('Services', ['go'], '')]);
    await form.settle();
    expect(names(form.root)).toEqual(['Interfaces', 'Services']);
    expect(opened(form.root)).toEqual([]);
    expect(document.activeElement).toBe(rows(form.root)[0]);
    expect(form.host.form().dirty()).toBe(true);
    form.host.form().fill([group('Outils')]);
    await form.settle();
    expect(names(form.root)).toEqual(['Interfaces', 'Services']);
  });

  it('shows an error of the service on its field, its row open, until the text changes', async (): Promise<void> => {
    const form: Opened = await open([group('Interfaces'), group('Services')]);
    await type(form, part(form.root, 0, 'domain-fr'), 'Interfaces web');
    form.host.form().submit();
    form.host.errors.set([{ field: 'groups.1.usage.en', message: 'Texte refusé.' }]);
    await form.settle();
    expect(opened(form.root)).toEqual(['Services']);
    expect(document.activeElement).toBe(part(form.root, 1, 'usage-en'));
    expect(form.root.textContent).toContain('Texte refusé.');
    await type(form, part(form.root, 1, 'usage-en'), 'Another text.');
    expect(form.root.textContent).not.toContain('Texte refusé.');
  });

  it('keeps a new group open under the save that names it', async (): Promise<void> => {
    const form: Opened = await open([group('Interfaces')]);
    button(form.root, 'Ajouter un groupe').click();
    await form.settle();
    const field: HTMLElement = part(form.root, 1, 'domain-fr');
    form.host.values.set({ groups: [group('Interfaces'), group('Services')] });
    await form.settle();
    expect(names(form.root)).toEqual(['Interfaces', 'Services']);
    expect(opened(form.root)).toEqual(['Services']);
    // The same field: the text being typed keeps its caret.
    expect(part(form.root, 1, 'domain-fr')).toBe(field);
    expect(form.host.form().dirty()).toBe(false);
  });

  it('moves no technology while a save is running', async (): Promise<void> => {
    const form: Opened = await open([group('Interfaces', ['angular', 'react'])]);
    form.host.pending.set(true);
    await form.settle();
    form.root
      .querySelector('[data-slot="tech-picker-move"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    form.host.pending.set(false);
    await form.settle();
    form.host.form().submit();
    expect(form.host.sent[0]?.groups[0]?.techs).toEqual(['angular', 'react']);
  });

  it('restores the stored groups once the owner confirms', async (): Promise<void> => {
    const form: Opened = await open([group('Interfaces'), group('Services')]);
    button(form.root, 'Supprimer le groupe').click();
    await form.settle();
    expect(form.root.querySelector('[role="status"]')?.textContent).toContain('Interfaces');
    await answerDiscard(form, 'Continuer la modification');
    expect(names(form.root)).toEqual(['Services']);
    await answerDiscard(form, 'Abandonner');
    expect(names(form.root)).toEqual(['Interfaces', 'Services']);
    expect(form.host.form().dirty()).toBe(false);
    // The removal is no longer true.
    expect(form.root.querySelector('[role="status"]')?.textContent).toBe('');
  });

  it('starts afresh after a refused save is given up: no error before a field is left', async (): Promise<void> => {
    const form: Opened = await open([group('Interfaces')]);
    await type(form, part(form.root, 0, 'domain-fr'), 'Interfaces web');
    form.host.form().submit();
    form.host.errors.set([
      { field: 'groups.0.domain.fr', message: 'Texte refusé.' },
      // This one had not changed: giving up the changes does not correct it.
      { field: 'groups.0.techs', message: 'Technologie refusée.' },
    ]);
    await form.settle();
    expect(form.root.querySelectorAll('[aria-invalid="true"]')).toHaveLength(2);
    await answerDiscard(form, 'Abandonner');
    expect(form.root.textContent).not.toContain('Technologie refusée.');
    await type(form, part(form.root, 0, 'domain-fr'), '');
    expect(form.root.querySelector('[aria-invalid="true"]')).toBeNull();
  });
});
