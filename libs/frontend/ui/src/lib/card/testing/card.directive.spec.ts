import { Component } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { CARD_IMPORTS } from '@internal/ui/lib/card/constants/card.imports';

/**
 * Class HostComponent
 * @class HostComponent
 *
 * @description
 * Fixture uses native article, heading, paragraph, link, content and footer elements to check semantic preservation and card layout.
 */
@Component({
  imports: [CARD_IMPORTS],
  template: `<article uiCard variant="outline" aria-labelledby="card-title">
    <header uiCardHeader>
      <h3 uiCardTitle id="card-title">Library Trails</h3>
      <p uiCardDescription>Plateforme de mobilité</p>
      <a uiCardAction href="/projets/library-trails">Voir</a>
    </header>
    <div uiCardContent>Contenu</div>
    <footer uiCardFooter class="justify-end">Pied</footer>
  </article>`,
})
class HostComponent {}

/**
 * Component SizeHostComponent
 * @class SizeHostComponent
 *
 * @description
 * A dense outline card whose content holds a table, flush or inset, beside a card of the default size.
 */
@Component({
  imports: [CARD_IMPORTS],
  template: `<div uiCard variant="outline" size="sm" id="dense">
      <div uiCardHeader><h2 uiCardTitle>Messages</h2></div>
      <div uiCardContent id="flush" flush><table></table></div>
      <div uiCardContent id="inset" [flush]="false">Contenu</div>
      <div uiCardFooter>Pied</div>
    </div>
    <div uiCard id="default"><h2 uiCardTitle>Titre</h2></div>`,
})
class SizeHostComponent {}

describe('Card', () => {
  it('gives the card and its parts one inset, 24 px or 20 px in a dense page', async () => {
    const fixture: ComponentFixture<SizeHostComponent> = TestBed.createComponent(SizeHostComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const dense: HTMLElement = root.querySelector('#dense') as HTMLElement;
    const plain: HTMLElement = root.querySelector('#default') as HTMLElement;
    expect(dense.getAttribute('data-size')).toBe('sm');
    expect(plain.getAttribute('data-size')).toBe('md');
    for (const name of ['[--card-space:1.25rem]', '@max-[640px]:[--card-space:1rem]']) {
      expect(dense.classList).toContain(name);
    }
    expect(plain.classList).toContain('[--card-space:1.5rem]');
    for (const card of [dense, plain]) {
      expect(card.classList).toContain('py-(--card-space)');
      expect(card.classList).toContain('gap-(--card-space)');
    }
    for (const slot of ['card-header', 'card-footer']) {
      expect(dense.querySelector(`[data-slot="${slot}"]`)?.classList).toContain(
        'px-(--card-space)',
      );
    }
    expect(dense.querySelector('h2')?.classList).toContain('group-data-[size=sm]/card:text-base/6');
  });

  it('draws the outline variant as a border without a ground', async () => {
    const fixture: ComponentFixture<SizeHostComponent> = TestBed.createComponent(SizeHostComponent);
    await fixture.whenStable();
    const dense: HTMLElement = fixture.nativeElement.querySelector('#dense');
    expect(dense.classList).toContain('border');
    expect(dense.classList).toContain('border-border');
    expect(dense.className).not.toMatch(/(^|\s)(bg-surface\S*|grain|shadow\S*)(\s|$)/);
  });

  it('runs a flush content to the edges, its edge cells taking the inset', async () => {
    const fixture: ComponentFixture<SizeHostComponent> = TestBed.createComponent(SizeHostComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const flush: HTMLElement = root.querySelector('#flush') as HTMLElement;
    const inset: HTMLElement = root.querySelector('#inset') as HTMLElement;
    expect(flush.classList).not.toContain('px-(--card-space)');
    for (const name of [
      'last:-mb-(--card-space)',
      '[&_tr>:first-child]:ps-(--card-space)',
      '[&_tr>:last-child]:pe-(--card-space)',
    ]) {
      expect(flush.classList).toContain(name);
    }
    expect(inset.classList).toContain('px-(--card-space)');
    expect(inset.classList).not.toContain('last:-mb-(--card-space)');
  });

  it('keeps the native elements, so headings and landmarks stay meaningful', async () => {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const card: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card"]');
    expect(card.tagName).toBe('ARTICLE');
    expect(card.querySelector('h3')?.dataset['slot']).toBe('card-title');
    expect(card.getAttribute('aria-labelledby')).toBe('card-title');
  });

  it('lays out the header in two columns only when it holds an action', async () => {
    const fixture: ComponentFixture<HostComponent> = TestBed.createComponent(HostComponent);
    await fixture.whenStable();
    const card: HTMLElement = fixture.nativeElement.querySelector('[data-slot="card"]');
    expect(card.className).toContain('border-border');
    const header: HTMLElement | null = card.querySelector<HTMLElement>('[data-slot="card-header"]');
    expect(header?.className).toContain(
      'has-[[data-slot=card-action]]:grid-cols-[minmax(0,1fr)_auto]',
    );
    const footer: HTMLElement | null = card.querySelector<HTMLElement>('[data-slot="card-footer"]');
    expect(footer?.className).toContain('justify-end');
  });
});
