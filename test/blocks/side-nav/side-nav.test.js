/* global describe it beforeEach afterEach */
import { readFile } from '@web/test-runner-commands';
import { expect } from '@esm-bundle/chai';

const {
  default: decorate, bookFromPath, insertBook, highlightCurrent,
} = await import('../../../blocks/side-nav/side-nav.js');

const SITE_PREFIX = '/en/sandbox/help/help';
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

    it('reads the book relative to a custom prefix', () => {
      expect(bookFromPath(`${SITE_PREFIX}/ba/ba-intro`, SITE_PREFIX)).to.equal('ba');
      expect(bookFromPath(`${SITE_PREFIX}/catalog/ug`, SITE_PREFIX)).to.equal('ug');
      expect(bookFromPath(BIVARIATE_OVERVIEW, SITE_PREFIX)).to.equal('');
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
    let fixtures;

    async function fragments(prefix) {
      return {
        [`${prefix}/nav/library.plain.html`]: await readFile({ path: './fixtures/library.html' }),
        [`${prefix}/nav/ba.plain.html`]: await readFile({ path: './fixtures/ba.html' }),
      };
    }

    function blockWith(cells) {
      const block = document.createElement('div');
      block.className = 'side-nav';
      block.innerHTML = `<div>${cells.map((cell) => `<div>${cell}</div>`).join('')}</div>`;
      document.body.append(block);
      return block;
    }

    beforeEach(async () => {
      fixtures = await fragments('/help');
      originalFetch = window.fetch;
      window.fetch = async (url) => (fixtures[url]
        ? new Response(fixtures[url])
        : new Response('', { status: 404 }));
    });

    afterEach(() => {
      window.fetch = originalFetch;
      document.querySelectorAll('.side-nav').forEach((block) => block.remove());
    });

    it('uses the book named in the first cell, with the default prefix', async () => {
      const block = blockWith(['ba']);

      await decorate(block);

      expect(block.querySelector('nav')).to.not.be.null;
      expect(block.querySelector('a[href="/help/catalog/ba"]')).to.be.null;
      expect(summaryNamed(block, 'Basic Analysis')).to.not.be.undefined;
    });

    it('loads fragments from the prefix in the second cell', async () => {
      fixtures = await fragments(SITE_PREFIX);
      const block = blockWith(['ba', SITE_PREFIX]);

      await decorate(block);

      expect(block.querySelector('nav')).to.not.be.null;
      expect(summaryNamed(block, 'Basic Analysis')).to.not.be.undefined;
    });

    it('leaves the block empty when the library cannot be loaded', async () => {
      fixtures = {};
      const block = blockWith(['ba']);

      await decorate(block);

      expect(block.querySelector('nav')).to.be.null;
    });
  });
});
