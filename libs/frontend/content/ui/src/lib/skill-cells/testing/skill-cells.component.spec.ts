import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { SkillColumn } from '@vfortin/content-web-model';
import type { SkillProof } from '@internal/content-web-ui/lib/skill-cells/models/skill-proof/skill-proof.interface';
import { SkillCellsComponent } from '@internal/content-web-ui/lib/skill-cells/skill-cells.component';

const ROWS: readonly SkillColumn[] = [
  {
    id: 'back',
    domain: 'Back-end',
    techs: [
      { key: 'django', language: 'Python' },
      { key: 'cobol', language: null },
    ],
    usage: 'API.',
  },
  { id: 'mobile', domain: 'Mobile', techs: [{ key: 'flutter', language: null }], usage: '' },
];

/** Renders the cells of the rows, with the inputs given besides them. */
async function render(inputs: Readonly<Record<string, unknown>> = {}): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture: ComponentFixture<SkillCellsComponent> =
    TestBed.createComponent(SkillCellsComponent);
  fixture.componentRef.setInput('rows', ROWS);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  return fixture.nativeElement;
}

/** Texts of an element, without the spaces of the template. */
function text(element: Element | null | undefined): string {
  return (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Address of each link. */
function hrefs(host: HTMLElement): (string | null)[] {
  return [...host.querySelectorAll('a')].map((link: HTMLAnchorElement): string | null =>
    link.getAttribute('href'),
  );
}

describe('SkillCellsComponent', (): void => {
  it('gives each row its heading, its usage and its technologies with their language', async (): Promise<void> => {
    const cells: Element[] = [...(await render()).querySelectorAll('li:has(> h3)')];
    expect(cells.map((cell: Element): string => text(cell.querySelector('h3')))).toEqual([
      'Back-end',
      'Mobile',
    ]);
    expect(
      cells.map((cell: Element): string[] => [...cell.querySelectorAll('li')].map(text)),
    ).toEqual([['Django Python', 'cobol'], ['Flutter']]);
    // The second row has no usage: no empty paragraph stands in its place.
    expect(
      cells.map((cell: Element): string[] => [...cell.querySelectorAll('p')].map(text)),
    ).toEqual([['API.'], []]);
  });

  it('links the technologies that publications use', async (): Promise<void> => {
    expect(hrefs(await render())).toEqual([]);
    TestBed.resetTestingModule();
    expect(hrefs(await render({ linked: new Set<string>(['django']) }))).toEqual([
      '/articles?tag=django',
    ]);
  });

  it('links a row to the publication that proves it', async (): Promise<void> => {
    const host: HTMLElement = await render({
      proofs: new Map<string, SkillProof>([
        ['mobile', { title: 'Movah', link: ['/articles', 'movah'] }],
      ]),
    });
    expect(hrefs(host)).toEqual(['/articles/movah']);
    expect(text(host.querySelector('a'))).toBe('Voir Movah');
    expect(text(host.querySelector('a')?.closest('li')?.querySelector('h3'))).toBe('Mobile');
  });

  it('reads a row in the order it is shown on a phone, its publication last', async (): Promise<void> => {
    const host: HTMLElement = await render({
      linked: new Set<string>(['django']),
      proofs: new Map<string, SkillProof>([
        ['back', { title: 'Atlas', link: ['/articles', 'atlas'] }],
      ]),
    });
    expect(hrefs(host)).toEqual(['/articles?tag=django', '/articles/atlas']);
    const lines: Element[] = [...(host.querySelector('li')?.children ?? [])];
    expect(lines.map((line: Element): string => line.localName)).toEqual([
      'h3',
      'p',
      'content-tech-list',
      'p',
    ]);
    expect(text(lines.at(-1))).toBe('Voir Atlas');
  });
});
