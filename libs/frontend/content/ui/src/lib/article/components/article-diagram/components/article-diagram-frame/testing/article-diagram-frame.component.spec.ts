import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { CODE_COPY_FEEDBACK_MS } from '@internal/content-web-ui/lib/article/components/article-code/constants/article-code.constants';
import { ArticleDiagramFrameComponent } from '@internal/content-web-ui/lib/article/components/article-diagram/components/article-diagram-frame/article-diagram-frame.component';
import type { DiagramSize } from '@internal/content-web-ui/lib/article/components/article-diagram/models/diagram-size/diagram-size.interface';

@Component({
  selector: 'content-frame-host',
  imports: [ArticleDiagramFrameComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <content-article-diagram-frame
      [size]="size"
      description="Schéma"
      caption="Deux services."
      source="a -> b"
      copyLabel="Copier le code"
    >
      <ng-template><p data-drawing>Dessin</p></ng-template>
    </content-article-diagram-frame>
  `,
})
class FrameHostComponent {
  protected readonly size: DiagramSize = { width: 320, height: 160 };
}

async function mount(): Promise<ComponentFixture<FrameHostComponent>> {
  const fixture: ComponentFixture<FrameHostComponent> = TestBed.createComponent(FrameHostComponent);
  await fixture.whenStable();
  return fixture;
}

function press(fixture: ComponentFixture<FrameHostComponent>, label: string): void {
  const root: HTMLElement = fixture.nativeElement;
  root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)?.click();
}

describe('ArticleDiagramFrameComponent', (): void => {
  afterEach((): void => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('draws the content in the page, then also in the dialog that enlarges it', async (): Promise<void> => {
    const fixture: ComponentFixture<FrameHostComponent> = await mount();
    expect(document.querySelectorAll('[data-drawing]')).toHaveLength(1);
    press(fixture, 'Agrandir le schéma');
    await fixture.whenStable();
    const dialog: Element | null = document.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute('aria-label')).toBe('Deux services.');
    expect(dialog?.querySelector('[data-drawing]')).not.toBeNull();
  });

  it.each([
    ['says that the source is copied', vi.fn().mockResolvedValue(undefined), /copié/i],
    [
      'says that the browser refused',
      vi.fn().mockRejectedValue(new Error('Denied')),
      /impossible|échou|échec/i,
    ],
  ])(
    '%s, for a moment',
    async (_label: string, writeText: () => Promise<void>, message: RegExp): Promise<void> => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      const fixture: ComponentFixture<FrameHostComponent> = await mount();
      const root: HTMLElement = fixture.nativeElement;
      const status = (): string => root.querySelector('[role="status"]')?.textContent ?? '';
      expect(status()).toBe('');
      press(fixture, 'Copier le code');
      await vi.waitFor((): void => {
        fixture.detectChanges();
        expect(status()).toMatch(message);
      });
      expect(writeText).toHaveBeenCalledExactlyOnceWith('a -> b');
      vi.advanceTimersByTime(CODE_COPY_FEEDBACK_MS);
      fixture.detectChanges();
      expect(status()).toBe('');
    },
  );
});
