import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
  type InputSignal,
  type Signal,
  type WritableSignal,
} from '@angular/core';
import type {
  ArchitectureGroup,
  ArchitectureLink,
  ArchitectureNode,
  ArticleArchitecture,
} from '@vfortin/content-web-model';
import { ArchitectureIconComponent } from '@internal/content-web-ui/lib/article/components/article-architecture/components/architecture-icon/architecture-icon.component';
import type { ArchitectureRoute } from '@internal/content-web-ui/lib/article/components/article-architecture/models/architecture-route/architecture-route.interface';
import {
  architectureRoute,
  groupsAround,
} from '@internal/content-web-ui/lib/article/components/article-architecture/utils/architecture-routes/architecture-routes.utils';

/** Ground of a group by its depth, opaque: the plate of its title covers the links that pass under it. */
const GROUP_TONES: readonly string[] = [
  '[--tone:color-mix(in_srgb,var(--ink)_2.5%,var(--surface-raised))]',
  '[--tone:color-mix(in_srgb,var(--ink)_5%,var(--surface-raised))]',
  '[--tone:color-mix(in_srgb,var(--ink)_7.5%,var(--surface-raised))]',
];

/** Outline of a card: a stored element shows a second edge at its foot, like a stack of disks. */
const SHAPE_CLASSES: Readonly<Record<ArchitectureNode['shape'], string>> = {
  card: 'rounded-xl',
  store:
    "rounded-xl after:pointer-events-none after:absolute after:inset-x-0 after:bottom-1 after:h-3 after:rounded-b-xl after:border-b after:border-inherit after:content-['']",
  person: 'rounded-full',
};

interface DrawnGroup extends ArchitectureGroup {
  readonly tone: string;
}

interface DrawnNode extends ArchitectureNode {
  /** Text alternative of its place in the drawing, `null` outside every group. */
  readonly inside: string | null;
  readonly shapeClass: string;
}

interface DrawnLink extends ArchitectureLink {
  readonly route: ArchitectureRoute;
}

/**
 * Component ArchitectureDrawingComponent
 * @class ArchitectureDrawingComponent
 *
 * @description
 * Architecture diagram drawn from the geometry of the content service: HTML cards over one decorative
 * SVG. It fills its parent, whose `1em` is 16 px of the diagram, so its text follows the zoom of the viewer
 * and the size asked by the reader. The links are also a list for those who do not see the drawing, and
 * a card under the pointer lights its own.
 */
@Component({
  selector: 'content-architecture-drawing',
  imports: [ArchitectureIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The boxes are measured: the letter spacing of the page, or the one that the reader asked for (D60), would cut their text.
  host: {
    class:
      'absolute inset-0 block font-sans text-fg [print-color-adjust:exact] **:tracking-normal! **:[word-spacing:0]!',
  },
  template: `
    <svg
      class="absolute inset-0 size-full overflow-visible"
      [attr.viewBox]="'0 0 ' + diagram().width + ' ' + diagram().height"
      aria-hidden="true"
      focusable="false"
    >
      @for (group of groups(); track $index) {
        <rect
          class="fill-(--tone) stroke-border-control stroke-1 forced-colors:fill-[Canvas] forced-colors:stroke-[CanvasText]"
          [class]="group.tone"
          [attr.x]="group.x"
          [attr.y]="group.y"
          [attr.width]="group.width"
          [attr.height]="group.height"
          rx="16"
          vector-effect="non-scaling-stroke"
        />
      }
      @for (link of links(); track $index) {
        <g
          class="transition-colors duration-(--dur-pop) motion-reduce:transition-none forced-colors:text-[CanvasText]"
          [class]="lit(link) ? 'text-brand' : 'text-fg-muted'"
          data-slot="architecture-link"
        >
          <path
            class="fill-none stroke-current"
            [attr.d]="link.route.line"
            [attr.stroke-dasharray]="link.style === 'dashed' ? '4 4' : null"
            stroke-width="1.25"
            vector-effect="non-scaling-stroke"
          />
          <path class="fill-current" [attr.d]="link.route.heads" />
        </g>
      }
    </svg>

    @for (group of groups(); track $index) {
      <div
        class="absolute flex h-[2.75em] items-center"
        [class]="group.tone"
        [style.left.em]="group.x / 16"
        [style.top.em]="group.y / 16"
        [style.width.em]="group.width / 16"
      >
        <!-- The plate is wider than the title, so that a link stops before its letters. -->
        <span
          class="ml-[0.625em] flex max-w-[calc(100%-1.25em)] items-center gap-[0.5em] bg-(--tone) px-[0.375em] text-fg-muted forced-colors:bg-[Canvas]"
        >
          @if (group.icon; as icon) {
            <content-architecture-icon class="size-[1em]" [icon]="icon" />
          }
          <span class="truncate font-mono text-[0.75em]/[1.5]">{{ group.label }}</span>
        </span>
      </div>
    }

    <ul class="contents" role="list">
      @for (node of nodes(); track $index) {
        <li
          class="absolute flex items-center gap-[0.75em] border bg-surface pr-[0.5em] pl-[0.875em] transition-colors duration-(--dur-pop) motion-reduce:transition-none"
          [class]="
            node.shapeClass + ' ' + (active() === $index ? 'border-brand' : 'border-border-control')
          "
          [style.left.em]="node.x / 16"
          [style.top.em]="node.y / 16"
          [style.width.em]="node.width / 16"
          [style.height.em]="node.height / 16"
          (pointerenter)="active.set($index)"
          (pointerleave)="active.set(null)"
        >
          @if (node.icon; as icon) {
            <content-architecture-icon class="size-[1.25em]" [icon]="icon" />
          }
          <span class="flex min-w-0 flex-col">
            <span
              class="line-clamp-2 text-[0.875em]/[1.2] font-medium wrap-break-word in-data-[font=legible]:text-[0.75em]"
              >{{ node.label }}</span
            >
            @if (node.note; as note) {
              <span class="truncate font-mono text-[0.75em]/[1.4] text-fg-muted">{{ note }}</span>
            }
          </span>
          @if (node.inside; as inside) {
            <span class="sr-only">{{ inside }}</span>
          }
        </li>
      }
    </ul>

    @for (link of links(); track $index) {
      @if (link.label; as label) {
        <span
          class="absolute flex h-[1.125em] items-center justify-center"
          [style.left.em]="label.x / 16"
          [style.top.em]="label.y / 16"
          [style.width.em]="label.width / 16"
          aria-hidden="true"
        >
          <span
            class="font-mono text-[0.75em]/none whitespace-nowrap transition-colors duration-(--dur-pop) motion-reduce:transition-none"
            [class]="lit(link) ? 'text-fg' : 'text-fg-muted'"
            >{{ label.text }}</span
          >
        </span>
      }
    }

    @if (links().length) {
      <ul
        class="sr-only"
        role="list"
        aria-label="Liens du schéma"
        i18n-aria-label="@@project.architecture.links"
      >
        @for (link of links(); track $index) {
          <li>{{ sentence(link) }}</li>
        }
      </ul>
    }
  `,
})
export class ArchitectureDrawingComponent {
  public readonly diagram: InputSignal<ArticleArchitecture> = input.required<ArticleArchitecture>();

  /** Index of the card under the pointer. */
  protected readonly active: WritableSignal<number | null> = signal<number | null>(null);
  protected readonly groups: Signal<readonly DrawnGroup[]> = computed((): readonly DrawnGroup[] => {
    const { groups }: ArticleArchitecture = this.diagram();
    return groups
      .map(
        (
          group: ArchitectureGroup,
        ): { readonly depth: number; readonly group: ArchitectureGroup } => ({
          depth: groupsAround(group, groups).length,
          group,
        }),
      )
      .sort(
        (a: { readonly depth: number }, b: { readonly depth: number }): number => a.depth - b.depth,
      )
      .map(({ depth, group }): DrawnGroup => ({
        ...group,
        tone: GROUP_TONES[depth] ?? GROUP_TONES.at(-1) ?? '',
      }));
  });
  protected readonly nodes: Signal<readonly DrawnNode[]> = computed((): readonly DrawnNode[] => {
    const { groups, nodes }: ArticleArchitecture = this.diagram();
    return nodes.map((node: ArchitectureNode): DrawnNode => {
      const group: ArchitectureGroup | undefined = groupsAround(node, groups).at(-1);
      return {
        ...node,
        inside: group ? $localize`:@@project.architecture.inside:dans ${group.label}:group:` : null,
        shapeClass: SHAPE_CLASSES[node.shape],
      };
    });
  });
  protected readonly links: Signal<readonly DrawnLink[]> = computed((): readonly DrawnLink[] => {
    const { links, nodes }: ArticleArchitecture = this.diagram();
    return links.map((link: ArchitectureLink): DrawnLink => ({
      ...link,
      route: architectureRoute(link, nodes),
    }));
  });

  protected lit(link: DrawnLink): boolean {
    const active: number | null = this.active();
    return active !== null && link.route.nodes.includes(active);
  }

  /** Text alternative of a link: « A vers B : libellé ». */
  protected sentence({ ends, from, label, to }: DrawnLink): string {
    const pair: string =
      ends === 'to'
        ? $localize`:@@project.architecture.link.to:${from}:from: vers ${to}:to:`
        : ends === 'both'
          ? $localize`:@@project.architecture.link.both:${from}:from: et ${to}:to:, dans les deux sens`
          : $localize`:@@project.architecture.link.none:${from}:from: relié à ${to}:to:`;
    return label
      ? $localize`:@@project.architecture.link.label:${pair}:link:\u00a0: ${label.text}:label:`
      : pair;
  }
}
