import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  lucideBookOpen,
  lucideBriefcase,
  lucideGraduationCap,
  lucideMessageCircleQuestionMark,
} from '@ng-icons/lucide';
import { NgIcon } from '@ng-icons/core';
import { ButtonDirective } from '@vfortin/ui';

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
 * Buttons of the « Tableau de bord » that open a new article, experience, education or question (D51).
 */
@Component({
  selector: 'content-create-shortcuts',
  imports: [ButtonDirective, NgIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="flex flex-wrap gap-2">
      @for (shortcut of shortcuts; track shortcut.path) {
        <li>
          <a
            uiBtn
            variant="secondary"
            size="sm"
            class="pointer-coarse:h-10"
            [routerLink]="shortcut.path"
          >
            <ng-icon [svg]="shortcut.icon" size="16" aria-hidden="true" />
            {{ shortcut.label }}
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
