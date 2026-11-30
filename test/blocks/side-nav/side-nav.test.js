/* global describe it beforeEach afterEach */
import { readFile } from '@web/test-runner-commands';
import { expect } from '@esm-bundle/chai';

const { default: decorate, bookFromPath, insertBook, highlightCurrent } = await import('../../../blocks/side-nav/side-nav.js');

const BIVARIATE_OVERVIEW = '/help/ba/ba-bivariate/overview-of-the-bivariate-platform';

function parseNav(text) {
  return new DOMParser().parseFromString(text, 'text/html').querySelector('nav');
}

function summaryNamed(root, name) {
  return [...root.querySelectorAll('details')]
    .find((details) => details.querySelector(':scope > summary').textContent.trim() === name);
}

describe('Side Nav block', () => {
  describe('bookFromPath', () => {
    it('takes the book from a topic page path', () => {
      expect(bookFromPath(BIVARIATE_OVERVIEW)).to.equal('ba');
    });

    it('takes the book from a catalog page path', () => {
      expect(bookFromPath('/help/catalog/ug')).to.equal('ug');
    });

    it('returns an empty key for the landing page and other paths', () => {
      expect(bookFromPath('/help/index')).to.equal('');
      expect(bookFromPath('/en/other')).to.equal('');
    });
  });

  describe('with the generated Basic Analysis fragments', () => {
    let library;
    let bookNav;

    beforeEach(async () => {
      library = parseNav(await readFile({ path: './fixtures/library.html' }));
      bookNav = parseNav(await readFile({ path: './fixtures/ba.html' }));
    });

    it('replaces the book link with the book tree and keeps the other books as links', () => {
      expect(insertBook(library, bookNav, 'ba')).to.be.true;
      expect(library.querySelector('a[href="/help/catalog/ba"]')).to.be.null;
      expect(library.querySelector('a[href="/help/catalog/ug"]')).to.not.be.null;
      expect(summaryNamed(library, 'Bivariate Analysis')).to.not.be.undefined;
    });

    it('does nothing when the book is unknown', () => {
      expect(insertBook(library, bookNav, 'nope')).to.be.false;
    });

    it('marks the current page and opens every branch above it only', () => {
      insertBook(library, bookNav, 'ba');
      const link = highlightCurrent(library, BIVARIATE_OVERVIEW);

      expect(link.textContent).to.equal('Overview of the Bivariate Platform');
      expect(link.getAttribute('aria-current')).to.equal('page');
      expect(summaryNamed(library, 'Basic Analysis').open).to.be.true;
      expect(summaryNamed(library, 'Bivariate Analysis').open).to.be.true;
      expect(summaryNamed(library, 'Distributions').open).to.be.false;
    });

    it('returns null when the page is not in the tree', () => {
      insertBook(library, bookNav, 'ba');
      expect(highlightCurrent(library, '/help/ug/ug-create')).to.be.null;
    });
  });

  describe('decorate', () => {
    let originalFetch;
    const fixtures = {};

    beforeEach(async () => {
      fixtures['/help/nav/library.plain.html'] = await readFile({ path: './fixtures/library.html' });
      fixtures['/help/nav/ba.plain.html'] = await readFile({ path: './fixtures/ba.html' });
      originalFetch = window.fetch;
      window.fetch = async (url) => (fixtures[url]
        ? new Response(fixtures[url])
        : new Response('', { status: 404 }));
    });

    afterEach(() => {
      window.fetch = originalFetch;
    });

    it('uses the book named in the authored row when given', async () => {
      const block = document.createElement('div');
      block.className = 'side-nav';
      block.innerHTML = '<div><div><div>ba</div></div></div>';
      document.body.append(block);

      await decorate(block);

      expect(block.querySelector('nav')).to.not.be.null;
      expect(block.querySelector('a[href="/help/catalog/ba"]')).to.be.null;
      expect(summaryNamed(block, 'Basic Analysis')).to.not.be.undefined;
      block.remove();
    });

    it('leaves the block empty when the library cannot be loaded', async () => {
      delete fixtures['/help/nav/library.plain.html'];
      const block = document.createElement('div');
      block.className = 'side-nav';
      block.innerHTML = '<div><div><div>ba</div></div></div>';
      document.body.append(block);

      await decorate(block);

      expect(block.querySelector('nav')).to.be.null;
      block.remove();
    });
  });
});
