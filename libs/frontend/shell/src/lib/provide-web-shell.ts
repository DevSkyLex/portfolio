import { DOCUMENT, ViewportScroller, isPlatformBrowser } from '@angular/common';
import {
  type EnvironmentProviders,
  DestroyRef,
  PLATFORM_ID,
  inject,
  makeEnvironmentProviders,
  provideEnvironmentInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  provideClientHydration,
  withEventReplay,
  withI18nSupport,
  withIncrementalHydration,
} from '@angular/platform-browser';
import {
  NavigationEnd,
  NavigationError,
  Router,
  Scroll,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';
import { provideContentSnapshotLoader, provideSiteOrigin } from '@vfortin/content-web-data-access';
import { authInterceptor } from '@vfortin/identity-web-data-access/http';
import { provideApiHttp } from '@vfortin/web-http';
import { APP_ROUTES } from '@internal/web-shell/lib/app.routes';
import { AUDIENCE_MEASUREMENT } from '@internal/web-shell/lib/consent/tokens/audience-measurement/audience-measurement.token';
import type { WebShellOptions } from '@internal/web-shell/lib/models/web-shell-options/web-shell-options.interface';
import { keepPlace } from '@internal/web-shell/lib/utils/keep-place/keep-place.utils';

/**
 * Function provideWebShell
 *
 * @description
 * Registers application infrastructure. Public content is loaded by its route guard, while
 * successful navigation controls the progressive-enhancement marker (D18, D32).
 *
 * @param {WebShellOptions} options - Browser data source required by the shell.
 *
 * @returns {EnvironmentProviders} Root providers for the web shell.
 */
export function provideWebShell(options: WebShellOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideZonelessChangeDetection(),
    provideRouter(
      APP_ROUTES,
      withComponentInputBinding(),
      withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'enabled' }),
    ),
    // i18n support: without it Angular skips hydration of every component holding an i18n block (the
    // site layout, so the whole page), re-rendering it in the browser (D53).
    provideClientHydration(withEventReplay(), withIncrementalHydration(), withI18nSupport()),
    provideApiHttp([authInterceptor]),
    provideContentSnapshotLoader(options.contentSnapshot),
    // Origin of the canonical, alternate and sharing addresses (D42).
    provideSiteOrigin(),
    // GA4 measurement id of the build (D48): empty, no consent banner and no Google request.
    {
      provide: AUDIENCE_MEASUREMENT,
      useValue: options.audienceMeasurement ?? { ga4MeasurementId: '' },
    },
    provideEnvironmentInitializer(() => {
      if (!isPlatformBrowser(inject<object>(PLATFORM_ID))) return;
      const document: Document = inject<Document>(DOCUMENT);
      const root: HTMLElement = document.documentElement;
      const router: Router = inject<Router>(Router);
      // Router anchor scrolling uses window coordinates and needs the same margin as native links.
      inject<ViewportScroller>(ViewportScroller).setOffset((): [number, number] => {
        const fragment: string | null = router.routerState.snapshot.root.fragment;
        const anchor: HTMLElement | null = fragment ? document.getElementById(fragment) : null;
        const margin: string | undefined = anchor
          ? document.defaultView?.getComputedStyle(anchor).scrollMarginTop
          : undefined;
        return [0, Number.parseFloat(margin ?? '') || 0];
      });
      if (document.defaultView) keepPlace(document.defaultView);
      const destroyRef: DestroyRef = inject<DestroyRef>(DestroyRef);
      router.events.pipe(takeUntilDestroyed(destroyRef)).subscribe((event): void => {
        if (event instanceof NavigationEnd) {
          root.setAttribute('data-app', '');
        } else if (event instanceof NavigationError) {
          // A failed public chunk must not leave prerendered reveal states hidden indefinitely.
          root.removeAttribute('data-app');
          root.removeAttribute('data-js');
        } else if (
          event instanceof Scroll &&
          event.routerEvent instanceof NavigationEnd &&
          !event.position &&
          !event.anchor &&
          event.scrollBehavior !== 'manual'
        ) {
          // At once: a glide would show the new page from the place of the last one, and spend its arrivals (D60).
          document.defaultView?.scrollTo({ top: 0, behavior: 'instant' });
        }
      });
    }),
  ]);
}
