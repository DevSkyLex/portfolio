import '@angular/compiler';
import '@angular/localize/init';
import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';

setupTestBed({ zoneless: true });

// jsdom has no layout and no `scrollIntoView`: the parts of a form scroll to a field in error or to an alert.
Element.prototype.scrollIntoView = (): void => undefined;
