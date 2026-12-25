import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  lucideBookOpen,
  lucideBriefcase,
  lucideGraduationCap,
  lucideMessageCircleQuestionMark,
} from '@ng-icons/lucide';
import { KeyComponent } from '@vfortin/ui';

/** Page that opens a new entry of the site. */
interface CreateShortcut {
  readonly path: string;
  readonly label: string;
  readonly icon: string;
}

/** What the owner adds to the site, each with the icon of its section in the sidebar. */
const CREATE_SHORTCUTS: readonly CreateShortcut[] = [
  {
    path: '/admin/articles/new',
    label: $localize`:@@admin.dashboard.create.article:Article`,
    icon: lucideBookOpen,
  },
  {
    path: '/admin/experiences/new',
    label: $localize`:@@admin.dashboard.create.experience:Expérience`,
    icon: lucideBriefcase,
  },
  {
    path: '/admin/education/new',
    label: $localize`:@@admin.dashboard.create.education:Formation`,
    icon: lucideGraduationCap,
  },
  {
    path: '/admin/faq/new',
    label: $localize`:@@admin.dashboard.create.question:Question`,
    icon: lucideMessageCircleQuestionMark,
  },
];

/**
 * Component CreateShortcutsComponent
 * @class CreateShortcutsComponent
 *
 * @description
 * Keys of the « Tableau de bord » that open a new article, experience, education or question (D51, D59).
 */
@Component({
  selector: 'content-create-shortcuts',
  imports: [KeyComponent, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul
      class="-mx-2 grid grid-cols-2 gap-1 @min-[40rem]/dashboard:grid-cols-4 @min-[60rem]/dashboard:grid-cols-2"
    >
      @for (shortcut of shortcuts; track shortcut.path) {
        <li>
          <a
            class="flex items-center gap-3 rounded-xl p-2 text-[0.9375rem]/5 font-medium text-fg outline-2 -outline-offset-2 outline-transparent focus-visible:outline-accent/55"
            [routerLink]="shortcut.path"
          >
            <ui-key [icon]="shortcut.icon" />
            <span class="min-w-0">{{ shortcut.label }}</span>
          </a>
        </li>
      }
    </ul>
  `,
})
export class CreateShortcutsComponent {
  // #region Properties
  /** Shortcuts, in the order of the sidebar. */
  protected readonly shortcuts: readonly CreateShortcut[] = CREATE_SHORTCUTS;
  // #endregion
}
