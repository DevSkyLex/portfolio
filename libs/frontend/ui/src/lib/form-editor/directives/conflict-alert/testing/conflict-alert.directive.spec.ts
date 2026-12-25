import { ChangeDetectionStrategy, Component, signal, type WritableSignal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ConflictAlertDirective } from '@internal/ui/lib/form-editor/directives/conflict-alert/conflict-alert.directive';

/**
 * Component ConflictAlertTestComponent
 * @class ConflictAlertTestComponent
 *
 * @description
 * An editor with its conflict alert above the form, as the edit pages lay them out.
 */
@Component({
  selector: 'ui-conflict-alert-test',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConflictAlertDirective],
  template: `
    <button type="button" id="elsewhere">Ailleurs</button>
    <div>
      @if (conflict()) {
        <div uiConflictAlert id="alert">
          <button type="button" id="reload">Recharger</button>
        </div>
      }
      <form id="form" tabindex="-1"><button type="button" id="save">Enregistrer</button></form>
    </div>
  `,
})
class ConflictAlertTestComponent {
  // #region Properties
  /**
   * Property conflict
   * @readonly
   *
   * @description
   * Whether the last write met another version.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly conflict: WritableSignal<boolean> = signal<boolean>(false);
  // #endregion
}

/**
 * Function conflicted
 *
 * @description
 * Renders the editor, focuses its save button, then shows the conflict of that save.
 *
 * @returns {Promise<ComponentFixture<ConflictAlertTestComponent>>} Fixture with the alert shown.
 */
async function conflicted(): Promise<ComponentFixture<ConflictAlertTestComponent>> {
  const fixture: ComponentFixture<ConflictAlertTestComponent> = TestBed.createComponent(
    ConflictAlertTestComponent,
  );
  await fixture.whenStable();
  focus('save');
  fixture.componentInstance.conflict.set(true);
  await fixture.whenStable();
  return fixture;
}

/**
 * Function focus
 *
 * @description
 * Focuses an element of the editor.
 *
 * @param {string} id - Element id.
 *
 * @returns {void}
 */
function focus(id: string): void {
  document.getElementById(id)?.focus();
}

/**
 * Component ConflictAlertNestedTestComponent
 * @class ConflictAlertNestedTestComponent
 *
 * @description
 * The same editor with the alert wrapped, as on its tile: the form is not a sibling of the alert.
 */
@Component({
  selector: 'ui-conflict-alert-nested-test',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConflictAlertDirective],
  template: `
    <form id="other" tabindex="-1"></form>
    <div>
      <div>
        @if (conflict()) {
          <div>
            <div uiConflictAlert id="alert">
              <button type="button" id="reload">Recharger</button>
            </div>
          </div>
        }
      </div>
      <form id="form" tabindex="-1"></form>
    </div>
  `,
})
class ConflictAlertNestedTestComponent {
  // #region Properties
  /**
   * Property conflict
   * @readonly
   *
   * @description
   * Whether the last write met another version.
   *
   * @type {WritableSignal<boolean>}
   */
  public readonly conflict: WritableSignal<boolean> = signal<boolean>(true);
  // #endregion
}

describe('ConflictAlertDirective', (): void => {
  it('takes the focus when it arrives, one Tab before its button', async (): Promise<void> => {
    await conflicted();
    expect(document.activeElement?.id).toBe('alert');
    expect(document.activeElement?.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement?.classList).toContain('outline-none');
  });

  it('hands the focus over to the form when it leaves with its button', async (): Promise<void> => {
    const fixture: ComponentFixture<ConflictAlertTestComponent> = await conflicted();
    focus('reload');
    fixture.componentInstance.conflict.set(false);
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('form');
  });

  it('leaves alone a focus moved elsewhere', async (): Promise<void> => {
    const fixture: ComponentFixture<ConflictAlertTestComponent> = await conflicted();
    focus('elsewhere');
    fixture.componentInstance.conflict.set(false);
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('elsewhere');
  });

  it('finds the nearest form from inside a wrapper', async (): Promise<void> => {
    const fixture: ComponentFixture<ConflictAlertNestedTestComponent> = TestBed.createComponent(
      ConflictAlertNestedTestComponent,
    );
    await fixture.whenStable();
    focus('reload');
    fixture.componentInstance.conflict.set(false);
    await fixture.whenStable();
    expect(document.activeElement?.id).toBe('form');
  });
});
