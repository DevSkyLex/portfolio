import '@angular/localize/init';
import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';

setupTestBed({ zoneless: true });

// jsdom has no layout, no `scrollIntoView` and no `scrollTo`: the parts of a form scroll to a field in error or to an
// alert, and another page of messages starts at its first row.
Element.prototype.scrollIntoView = (): void => undefined;
window.scrollTo = (): void => undefined;
