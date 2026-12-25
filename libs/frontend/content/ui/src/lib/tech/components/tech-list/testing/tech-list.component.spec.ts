import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TechListComponent } from '@internal/content-web-ui/lib/tech/components/tech-list/tech-list.component';

/** Renders a list with the given inputs. */
async function render(inputs: Readonly<Record<string, unknown>>): Promise<HTMLElement> {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture: ComponentFixture<TechListComponent> = TestBed.createComponent(TechListComponent);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  await fixture.whenStable();
  return fixture.nativeElement;
}

/** Text of each item, without the spaces of the template. */
function items(host: HTMLElement): string[] {
  return [...host.querySelectorAll('li')].map((item: Element): string =>
    item.textContent.replace(/\s+/g, ' ').trim(),
  );
}

describe('TechListComponent', (): void => {
  it('names every technology after its logo, in the order given', async (): Promise<void> => {
    const host: HTMLElement = await render({ techs: ['angular', 'postgres', 'cobol'] });
    // An alias takes the name of the catalogue; a key outside of it keeps its own.
    expect(items(host)).toEqual(['Angular', 'PostgreSQL', 'cobol']);
    expect(host.querySelectorAll('li > content-tech-icon:first-child')).toHaveLength(3);
    expect(host.querySelector('a')).toBeNull();
  });

  it('names a tag as the owner does', async (): Promise<void> => {
    const host: HTMLElement = await render({
      techs: ['angular', 'accessibility'],
      names: new Map<string, string>([['accessibility', 'Accessibilité']]),
    });
    expect(items(host)).toEqual(['Angular', 'Accessibilité']);
  });

  it('links a technology to the publications that use it', async (): Promise<void> => {
    const links: NodeListOf<HTMLAnchorElement> = (
      await render({ techs: ['django', 'cobol'], linked: new Set<string>(['django']) })
    ).querySelectorAll('a');
    expect(
      [...links].map((link: HTMLAnchorElement): (string | null)[] => [
        link.textContent,
        link.getAttribute('href'),
      ]),
    ).toEqual([['Django', '/articles?tag=django']]);
  });

  it('writes the language of a technology beside its name', async (): Promise<void> => {
    expect(
      items(
        await render({
          techs: ['django', 'nestjs'],
          languages: new Map<string, string>([['django', 'Python']]),
        }),
      ),
    ).toEqual(['Django Python', 'NestJS']);
  });

  it('takes the type of its place', async (): Promise<void> => {
    const list = (host: HTMLElement): DOMTokenList | undefined =>
      host.querySelector('ul')?.classList;
    expect(list(await render({ techs: ['angular'] }))).toContain('text-small');
    TestBed.resetTestingModule();
    expect(list(await render({ techs: ['angular'], size: 'lg' }))).toContain('text-body');
  });

  it('makes a link of a whole row', async (): Promise<void> => {
    const inputs: Readonly<Record<string, unknown>> = {
      techs: ['django', 'cobol'],
      linked: new Set<string>(['django']),
    };
    const wide = (host: HTMLElement): (boolean | undefined)[] =>
      [...host.querySelectorAll('li')].map((item: Element): boolean | undefined =>
        item.classList.contains('relative')
          ? item.querySelector('a')?.classList.contains('after:inset-0')
          : false,
      );
    expect(wide(await render({ ...inputs, layout: 'rows' }))).toEqual([true, undefined]);
    TestBed.resetTestingModule();
    expect(wide(await render(inputs))).toEqual([false, false]);
  });

  it('colours the logo of the lit technology, and carries the key of each', async (): Promise<void> => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture: ComponentFixture<TechListComponent> = TestBed.createComponent(TechListComponent);
    fixture.componentRef.setInput('techs', ['angular', 'postgres']);
    fixture.componentRef.setInput('lit', 'postgresql');
    await fixture.whenStable();
    const icons: HTMLElement[] = [
      ...fixture.nativeElement.querySelectorAll('li > content-tech-icon'),
    ];
    expect(icons.map((icon: HTMLElement): string => icon.style.color)).toEqual([
      '',
      'rgb(65, 105, 225)',
    ]);
    expect(icons.map((icon: HTMLElement): unknown => icon.parentElement?.dataset['tech'])).toEqual([
      'angular',
      'postgres',
    ]);
  });

  it('makes each name a button that says which key is down', async (): Promise<void> => {
    const host: HTMLElement = await render({
      techs: ['angular', 'postgres', 'sql'],
      pressable: true,
      pressed: 'postgresql',
    });
    expect(
      [...host.querySelectorAll('li > button')].map((name: Element): (string | null)[] => [
        name.textContent.trim(),
        name.getAttribute('aria-pressed'),
      ]),
    ).toEqual([
      ['Angular', 'false'],
      ['PostgreSQL', 'true'],
    ]);
    // Without a logo there is no key.
    expect(host.querySelector('li > span')?.textContent).toBe('SQL');
  });
});
