import { modalOpen } from '@internal/content-web-feature-admin/lib/utils/modal-open/modal-open.utils';

describe('modalOpen', (): void => {
  afterEach((): void => {
    document.body.replaceChildren();
  });

  it('sees a modal panel, not the page nor a plain popup', (): void => {
    document.body.innerHTML = '<main></main><div role="dialog"></div><div role="menu"></div>';
    expect(modalOpen(document)).toBe(false);
    document.body.innerHTML += '<div role="alertdialog" aria-modal="true"></div>';
    expect(modalOpen(document)).toBe(true);
  });

  it('does not count the own panel of the page, unless another one covers it', (): void => {
    document.body.innerHTML = '<div id="own"><div role="dialog" aria-modal="true"></div></div>';
    const own: Element | null = document.querySelector('#own');
    expect(modalOpen(document, own)).toBe(false);
    document.body.insertAdjacentHTML('beforeend', '<div role="dialog" aria-modal="true"></div>');
    expect(modalOpen(document, own)).toBe(true);
  });
});
