import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  type Signal,
  type WritableSignal,
  DestroyRef,
  Injectable,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { MotionService } from '@vfortin/ui';
import {
  ACCESSIBILITY_STORAGE_KEY,
  ACCESSIBILITY_VALUES,
} from '@internal/web-shell/lib/accessibility/constants/accessibility.constants';
import type { AccessibilitySettings } from '@internal/web-shell/lib/accessibility/models/accessibility-settings/accessibility-settings.interface';

/**
 * Service AccessibilityService
 * @class AccessibilityService
 *
 * @description
 * Keeps how the reader wants the site to look and to move (D60): in the storage of the browser, and nowhere else, since
 * these choices may hint at a disability. The root carries them as attributes that the stylesheets read; what moves by
 * script follows `MotionService`. A setting only adds to what the device asks for.
 */
@Injectable({ providedIn: 'root' })
export class AccessibilityService {
  // #region Properties
  private readonly root: HTMLElement = inject<Document>(DOCUMENT).documentElement;

  /** Null on the server. */
  private readonly view: Window | null = isPlatformBrowser(inject<object>(PLATFORM_ID))
    ? this.root.ownerDocument.defaultView
    : null;

  private readonly motion: MotionService = inject<MotionService>(MotionService);

  private readonly contrast: MediaQueryList | null =
    this.view?.matchMedia?.('(prefers-contrast: more)') ?? null;

  private readonly choices: WritableSignal<AccessibilitySettings> = signal<AccessibilitySettings>(
    this.read(),
  );

  private readonly calls: WritableSignal<number> = signal<number>(0);

  private readonly contrasted: WritableSignal<boolean> = signal<boolean>(
    this.contrast?.matches ?? false,
  );

  /** What the reader chose. */
  public readonly settings: Signal<AccessibilitySettings> = this.choices.asReadonly();

  /** Whether the reader chose anything. */
  public readonly changed: Signal<boolean> = computed<boolean>(
    (): boolean => Object.keys(this.choices()).length > 0,
  );

  /** Whether the device asks for more contrast. */
  public readonly contrastOfDevice: Signal<boolean> = this.contrasted.asReadonly();

  /** How many times the panel was asked for: the layout loads it with the first one. */
  public readonly requests: Signal<number> = this.calls.asReadonly();

  /** Button that asked for the panel last, which gets the focus back: Safari gives none to a button that is pressed. */
  public opener: HTMLElement | null = null;
  // #endregion

  // #region Constructor
  public constructor() {
    const follow = ({ matches }: MediaQueryListEvent): void => this.contrasted.set(matches);
    this.contrast?.addEventListener?.('change', follow);
    inject<DestroyRef>(DestroyRef).onDestroy((): void =>
      this.contrast?.removeEventListener?.('change', follow),
    );
    effect((): void => this.apply());
  }
  // #endregion

  // #region Methods
  /**
   * Method set
   * @method set
   *
   * @description
   * Changes a setting at once and saves it.
   *
   * @param {keyof AccessibilitySettings} setting - Setting to change.
   * @param {string | null} value - One of its values; null goes back to the design.
   */
  public set<K extends keyof AccessibilitySettings>(
    setting: K,
    value: NonNullable<AccessibilitySettings[K]> | null,
  ): void {
    const settings: { -readonly [K in keyof AccessibilitySettings]: AccessibilitySettings[K] } = {
      ...this.choices(),
    };
    if (value === null) delete settings[setting];
    else settings[setting] = value;
    this.save(settings);
  }

  /**
   * Method reset
   * @method reset
   *
   * @description
   * Goes back to the design, and to what the device asks for.
   */
  public reset(): void {
    this.save({});
  }

  /**
   * Method open
   * @method open
   *
   * @description
   * Asks for the panel of the settings.
   *
   * @param {EventTarget | null} opener - Button that asks for it.
   */
  public open(opener: EventTarget | null = null): void {
    this.opener = opener instanceof HTMLElement ? opener : null;
    this.calls.update((count: number): number => count + 1);
  }

  private save(settings: AccessibilitySettings): void {
    this.choices.set(settings);
    // Before the effect: a panel closed right after its last setting looks at the page that it leaves.
    this.apply();
    try {
      if (this.changed())
        this.view?.localStorage.setItem(ACCESSIBILITY_STORAGE_KEY, JSON.stringify(settings));
      else this.view?.localStorage.removeItem(ACCESSIBILITY_STORAGE_KEY);
    } catch {
      // Storage refused (private mode): the settings last for the page only.
    }
  }

  /** Reads what was saved, without the values that the site does not know. */
  private read(): AccessibilitySettings {
    try {
      const saved: unknown = JSON.parse(
        this.view?.localStorage.getItem(ACCESSIBILITY_STORAGE_KEY) ?? '{}',
      );
      return Object.fromEntries(
        Object.entries(saved ?? {}).filter(([setting, value]: [string, unknown]): boolean =>
          Object.entries(ACCESSIBILITY_VALUES).some(
            ([known, values]: [string, readonly string[]]): boolean =>
              known === setting && values.includes(String(value)),
          ),
        ),
      );
    } catch {
      return {};
    }
  }

  private apply(): void {
    const { motion, ...others }: AccessibilitySettings = this.choices();
    const contrast: 'more' | undefined = this.contrasted() ? 'more' : others.contrast;
    if (!this.view) return;
    this.motion.ask(motion === 'less');
    const looks: AccessibilitySettings = { ...others, contrast };
    for (const setting of ['text', 'spacing', 'font', 'contrast', 'links', 'focus'] as const) {
      const value: string | undefined = looks[setting];
      if (value === undefined) this.root.removeAttribute(`data-${setting}`);
      else this.root.setAttribute(`data-${setting}`, value);
    }
  }
  // #endregion
}
