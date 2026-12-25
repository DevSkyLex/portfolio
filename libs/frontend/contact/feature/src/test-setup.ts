import '@angular/localize/init';
import '@angular/compiler';
import '@analogjs/vitest-angular/setup-snapshots';
import { setupTestBed } from '@analogjs/vitest-angular/setup-testbed';

setupTestBed({ zoneless: true });

// jsdom has no layout and no `scrollIntoView`: a sent message brings its title clear of the header.
Element.prototype.scrollIntoView = (): void => undefined;
