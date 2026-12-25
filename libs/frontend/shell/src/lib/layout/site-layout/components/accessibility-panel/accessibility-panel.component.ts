import {
  type Signal,
  type TemplateRef,
  type WritableSignal,
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { lucideChevronDown } from '@ng-icons/lucide';
import { SiteLinksService } from '@vfortin/content-web-data-access';
import {
  ButtonDirective,
  type DialogRef,
  type MenuSelectOption,
  MotionService,
  RadioGroupDirective,
  RadioGroupItemComponent,
  SheetCloseDirective,
  SheetDescriptionDirective,
  SheetService,
  SheetTitleDirective,
} from '@vfortin/ui';
import { AccessibilityService } from '@internal/web-shell/lib/accessibility/accessibility.service';
import type { AccessibilitySettings } from '@internal/web-shell/lib/accessibility/models/accessibility-settings/accessibility-settings.interface';
import { SettingSwitchComponent } from '@internal/web-shell/lib/layout/site-layout/components/accessibility-panel/components/setting-switch/setting-switch.component';
import { THEME_OPTIONS } from '@internal/web-shell/lib/theme/constants/theme.constants';
import type { ThemeMode } from '@internal/web-shell/lib/theme/models/theme-mode/theme-mode.type';
import { ThemeService } from '@internal/web-shell/lib/theme/theme.service';
import { holdPlace } from '@internal/web-shell/lib/layout/site-layout/components/accessibility-panel/utils/hold-place/hold-place.utils';

/**
 * Component AccessibilityPanelComponent
 * @class AccessibilityPanelComponent
 *
 * @description
 * Accessibility settings of the public site (D60), in a panel beside the page, so that the reader sees what each one
 * changes: it applies at once. The layout loads it with the first request (`AccessibilityService.open`), which opens it;
 * closed, the focus goes back to the button that asked for it.
 */
@Component({
  selector: 'app-accessibility-panel',
  imports: [
    ButtonDirective,
    NgIcon,
    RadioGroupDirective,
    RadioGroupItemComponent,
    SettingSwitchComponent,
    SheetCloseDirective,
    SheetDescriptionDirective,
    SheetTitleDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './accessibility-panel.component.html',
})
export class AccessibilityPanelComponent {
  // #region Properties
  protected readonly accessibility: AccessibilityService =
    inject<AccessibilityService>(AccessibilityService);

  protected readonly settings: Signal<AccessibilitySettings> = this.accessibility.settings;

  protected readonly motion: MotionService = inject<MotionService>(MotionService);

  protected readonly theme: ThemeService = inject<ThemeService>(ThemeService);

  protected readonly links: SiteLinksService = inject<SiteLinksService>(SiteLinksService);

  protected readonly themes: readonly MenuSelectOption<ThemeMode>[] = THEME_OPTIONS;

  protected readonly chevron: string = lucideChevronDown;

  protected readonly sizes: readonly {
    readonly value: NonNullable<AccessibilitySettings['text']> | null;
    readonly label: string;
  }[] = [
    { value: null, label: $localize`:@@accessibility.sizeNormal:Normale` },
    { value: '125', label: $localize`:@@accessibility.sizeLarge:Grande` },
    { value: '150', label: $localize`:@@accessibility.sizeExtraLarge:Très grande` },
  ];

  /** The keys that the site really answers to. */
  protected readonly keys: readonly { readonly name: string; readonly use: string }[] = [
    {
      name: $localize`:@@accessibility.keyTab:Tab`,
      use: $localize`:@@accessibility.keyTabUse:Aller au lien ou au bouton suivant`,
    },
    {
      name: $localize`:@@accessibility.keyShiftTab:Maj + Tab`,
      use: $localize`:@@accessibility.keyShiftTabUse:Revenir au précédent`,
    },
    {
      name: $localize`:@@accessibility.keyEnter:Entrée`,
      use: $localize`:@@accessibility.keyEnterUse:Suivre un lien, activer un bouton`,
    },
    {
      name: $localize`:@@accessibility.keySpace:Espace`,
      use: $localize`:@@accessibility.keySpaceUse:Activer un bouton, cocher une case`,
    },
    {
      name: $localize`:@@accessibility.keyArrows:Flèches`,
      use: $localize`:@@accessibility.keyArrowsUse:Choisir dans une liste`,
    },
    {
      name: $localize`:@@accessibility.keyEscape:Échap`,
      use: $localize`:@@accessibility.keyEscapeUse:Fermer un menu ou ce panneau`,
    },
  ];

  /**
   * Said to screen readers and shown when everything goes back to the design: the switches say their own state. It leaves
   * with the next change, so that another reset says it again.
   */
  protected readonly notice: Signal<string> = computed<string>((): string =>
    this.restored() && !this.accessibility.changed() && this.theme.mode() === 'dark'
      ? $localize`:@@accessibility.resetDone:Réglages par défaut rétablis.`
      : '',
  );

  protected readonly group: string = 'flex flex-col gap-4 border-t border-border pt-5';

  protected readonly heading: string = 'font-sans text-[1rem]/6 font-semibold text-fg';

  protected readonly label: string = 'text-[0.9375rem]/[1.375rem] font-medium text-fg';

  private readonly panel: Signal<TemplateRef<unknown>> =
    viewChild.required<TemplateRef<unknown>>('panel');

  private readonly sheets: SheetService = inject<SheetService>(SheetService);

  private readonly document: Document = inject<Document>(DOCUMENT);

  private readonly restored: WritableSignal<boolean> = signal<boolean>(false);

  private opened: DialogRef<unknown> | null = null;
  // #endregion

  // #region Constructor
  public constructor() {
    let answered: number = 0;
    effect((): void => {
      const requests: number = this.accessibility.requests();
      if (requests <= answered) return;
      answered = requests;
      untracked((): void => this.open());
    });
  }
  // #endregion

  // #region Methods
  protected reset(): void {
    this.accessibility.reset();
    this.theme.set('dark');
    this.restored.set(true);
  }

  private open(): void {
    if (this.opened) return;
    this.restored.set(false);
    const opener: HTMLElement | null = this.accessibility.opener;
    const restorePlace: () => void = holdPlace(this.document, opener);
    const opened: DialogRef<unknown> = this.sheets.open(this.panel(), {
      backdropClass: 'bg-scrim/45',
      restoreFocus: opener ?? true,
    });
    this.opened = opened;
    opened.closed.subscribe((): void => {
      this.opened = null;
      // The size of the text decides whether the page has a menu button: the one that opened the panel may be gone. The
      // browser takes the focus away from a hidden button one frame late.
      const active: Element | null = this.document.activeElement;
      if (active === this.document.body || !active?.getClientRects().length) {
        this.document.getElementById('content')?.focus({ preventScroll: true });
      }
      restorePlace();
    });
  }
  // #endregion
}
