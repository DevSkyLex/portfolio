import { NgTemplateOutlet } from '@angular/common';
import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  inject,
  input,
  type InputSignal,
} from '@angular/core';
import type { SiteContentService } from '@vfortin/content-web-data-access';
import {
  AccordionContentComponent,
  AccordionDirective,
  AccordionItemDirective,
  AccordionTriggerDirective,
} from '@vfortin/ui';
import { bindPunctuation } from '@internal/content-web-feature/lib/ui/utils/bind-punctuation/bind-punctuation.utils';

/** Published questions, as the public content projection exposes them. */
type FaqEntries = ReturnType<SiteContentService['faq']>;

/** Heading levels a question can take: right under a page title, or under a section title. */
type QuestionLevel = 2 | 3;

/**
 * Size of a question at each level: a page holds only questions, a section keeps them smaller. The button is
 * 13 px wider than the list on each side (12 px and its border): the focus ring stands clear of the words,
 * which stay in line with the answer. Under the pointer the question keeps its ink and the plus takes it.
 */
const QUESTION_CLASSES: Readonly<Record<QuestionLevel, string>> = {
  2: 'group/faq -mx-[13px] w-[calc(100%+26px)] px-3 py-6 font-display text-d3 hover:text-fg @max-[768px]:py-5 @max-[768px]:text-[19px]/7',
  3: 'group/faq -mx-[13px] w-[calc(100%+26px)] px-3 py-5 font-display text-[19px]/7 font-[560] tracking-[-0.015em] hover:text-fg',
};

/**
 * Component FaqListComponent
 * @class FaqListComponent
 *
 * @description
 * Questions as one accordion (one answer open at a time, closable), each answer plain text whose line
 * breaks are kept. The host is a block: the home page observes it to hydrate the list on approach.
 */
@Component({
  selector: 'content-faq-list',
  imports: [
    AccordionContentComponent,
    AccordionDirective,
    AccordionItemDirective,
    AccordionTriggerDirective,
    NgTemplateOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block' },
  template: `
    <div class="border-t border-border" uiAccordion type="single" collapsible>
      @for (entry of entries(); track entry.id) {
        <div uiAccordionItem [value]="entry.id">
          @if (headingLevel() === 2) {
            <h2><ng-container [ngTemplateOutlet]="question" /></h2>
          } @else {
            <h3><ng-container [ngTemplateOutlet]="question" /></h3>
          }
          <!-- Declared inside the item: its trigger takes the item it opens from there. -->
          <ng-template #question>
            <button uiAccordionTrigger [class]="questionClasses[headingLevel()]">
              <span>{{ bind(entry.question) }}</span>
              <!-- Plus that turns into a minus: the vertical bar folds away when the answer opens. -->
              <span
                class="relative grid h-7 w-3.5 shrink-0 place-items-center text-fg-muted transition-colors duration-(--dur-pop) ease-orbit group-hover/faq:text-fg group-data-[state=open]/faq:text-fg motion-reduce:transition-none"
                aria-hidden="true"
              >
                <span class="absolute h-[1.5px] w-3.5 rounded-full bg-current"></span>
                <span
                  class="absolute h-3.5 w-[1.5px] rounded-full bg-current transition-transform duration-(--dur-roll) ease-orbit group-data-[state=open]/faq:scale-y-0 motion-reduce:transition-none"
                ></span>
              </span>
            </button>
          </ng-template>
          <ui-accordion-content>
            <!--
              Plain text whose line breaks are its only structure: bound as text, so no template
              whitespace reaches the pre-line rendering.
            -->
            <p
              class="max-w-[62ch] pb-3 text-body text-pretty whitespace-pre-line text-fg-muted"
              [textContent]="entry.answer"
            ></p>
          </ui-accordion-content>
        </div>
      }
    </div>
  `,
})
export class FaqListComponent {
  // #region Properties
  /** Questions in editorial order. */
  public readonly entries: InputSignal<FaqEntries> = input.required<FaqEntries>();

  /** Level of the questions in the outline of the page; it also sets their size. */
  public readonly headingLevel: InputSignal<QuestionLevel> = input.required<QuestionLevel>();

  protected readonly questionClasses: typeof QUESTION_CLASSES = QUESTION_CLASSES;

  protected readonly bind: typeof bindPunctuation = bindPunctuation;
  // #endregion

  // #region Constructor
  /**
   * Constructor
   * @constructor
   *
   * @description
   * Fills the list in the task that creates it. The home page defers it above the contact: Angular creates
   * the view of a deferred block at once but fills it in the next scheduled pass, up to a frame later, and
   * the contact would move up by the height of the questions, then down again.
   */
  public constructor() {
    const application: ApplicationRef = inject<ApplicationRef>(ApplicationRef);
    queueMicrotask((): void => {
      if (!application.destroyed) application.tick();
    });
  }
  // #endregion
}
