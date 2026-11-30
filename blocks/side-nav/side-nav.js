/**
 * Left-hand help navigation. The page carries no links of its own: the block
 * loads the library list and the current book's full tree from <prefix>/nav/,
 * opens the path to the current page, and marks the current link.
 *
 * Content model: one row with two cells.
 *   1. The book key (for example "ba"). Empty: the book is taken from the page URL.
 *   2. The URL prefix the help pages are served under (for example "/en/sandbox/help/help").
 *      Empty: "/help".
 */

const DEFAULT_PREFIX = '/help';

/**
 * Book key for a help page: <prefix>/<book>/... or <prefix>/catalog/<book>.
 * @param {string} pathname
 * @param {string} prefix URL prefix of the help pages
 * @returns {string} the book key, or '' when the page is not in a book
 */
export function bookFromPath(pathname, prefix = DEFAULT_PREFIX) {
  if (!pathname.startsWith(`${prefix}/`)) return '';
  const parts = pathname.slice(prefix.length).split('/').filter(Boolean);
  if (parts[0] === 'catalog') return parts[1] || '';
  return parts.length >= 2 ? parts[0] : '';
}

/**
 * Strip a trailing slash and .html so links and the browser path compare equal.
 * @param {string} path
 * @returns {string}
 */
function normalize(path) {
  return path.replace(/\.html$/, '').replace(/\/+$/, '');
}

/**
 * Fetch a navigation fragment and return its <nav> element.
 * @param {string} path fragment path without the .plain.html suffix
 * @returns {Promise<HTMLElement|null>}
 */
export async function loadNav(path) {
  try {
    const response = await fetch(`${path}.plain.html`);
    if (!response.ok) return null;
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    return doc.querySelector('nav');
  } catch {
    return null;
  }
}

/**
 * Replace a book's link in the library list with that book's full tree.
 * @returns {boolean} true when the tree was inserted
 */
export function insertBook(library, bookNav, book) {
  const item = library.querySelector(`a[href$="/catalog/${book}"]`)?.closest('li');
  const bookItem = bookNav?.querySelector(':scope > ul > li');
  if (!item || !bookItem) return false;
  item.replaceWith(bookItem);
  return true;
}

/**
 * Mark the link for the current page and open every <details> above it.
 * @returns {HTMLAnchorElement|null} the current link, if the page is in the tree
 */
export function highlightCurrent(root, pathname) {
  const current = normalize(pathname);
  const link = [...root.querySelectorAll('a[href]')].find((anchor) => normalize(anchor.pathname) === current);
  if (!link) return null;
  link.setAttribute('aria-current', 'page');
  let details = link.closest('details');
  while (details) {
    details.open = true;
    details = details.parentElement?.closest('details') ?? null;
  }
  return link;
}

export default async function decorate(block) {
  const [bookCell, prefixCell] = block.querySelectorAll(':scope > div > div');
  const prefix = prefixCell?.textContent.trim().replace(/\/+$/, '') || DEFAULT_PREFIX;
  const book = bookCell?.textContent.trim() || bookFromPath(window.location.pathname, prefix);
  block.textContent = '';

  const library = await loadNav(`${prefix}/nav/library`);
  if (!library) return;

  const inserted = book ? insertBook(library, await loadNav(`${prefix}/nav/${book}`), book) : false;
  block.append(library);

  const current = highlightCurrent(library, window.location.pathname);
  if (!current && inserted) {
    // A catalog page has no current link; still show the book's top level.
    library.querySelector('details')?.setAttribute('open', '');
  }
}
