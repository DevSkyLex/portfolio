import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  type InputSignal,
  type Signal,
} from '@angular/core';
import type { ArticleTerm } from '@vfortin/content-web-model';
import { TechIconComponent } from '@internal/content-web-ui/lib/tech/components/tech-icon/tech-icon.component';
import { publicationTags } from '@internal/content-web-ui/lib/tech/utils/publication-tags/publication-tags.utils';
import { techDefinition } from '@internal/content-web-ui/lib/tech/utils/tech-definition/tech-definition.utils';

/**
 * Class TechTagsComponent
 * @class TechTagsComponent
 *
 * @description
 * Renders tags as bordered pills with decorative catalogue icons when available.
 */
@Component({
  selector: 'content-tech-tags',
  imports: [TechIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <ul class="flex flex-wrap gap-2" role="list">
      @for (tag of terms(); track tag.key) {
        <li
          class="inline-flex h-7 items-center gap-1.5 rounded-full border border-border px-2.5 text-[13px]/4 text-fg-muted"
        >
          <content-tech-icon class="size-3.5" [tech]="tag.key" />
          {{ tag.label }}
        </li>
      }
    </ul>
  `,
})
export class TechTagsComponent {
  // #region Properties
  /** Explicit article tags take precedence over technology keys from older snapshots. */
  public readonly tags: InputSignal<readonly ArticleTerm[] | undefined> =
    input<readonly ArticleTerm[]>();

  /**
   * Property techs
   * @readonly
   *
   * @description
   * Technology keys rendered in the order provided by the caller.
   *
   * @type {InputSignal<readonly string[]>}
   */
  public readonly techs: InputSignal<readonly string[]> = input<readonly string[]>([]);

  /** Pills to show: the article's own tags first, then the technologies they do not name. */
  protected readonly terms: Signal<readonly ArticleTerm[]> = computed(() => {
    const tags: readonly ArticleTerm[] | undefined = this.tags();
    return tags === undefined
      ? this.techs().map((key) => ({ key, label: techDefinition(key).label }))
      : publicationTags(tags, this.techs());
  });
  // #endregion
}
