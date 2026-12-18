// Classic scripts keep runtime configuration available on file:// previews too.
document.querySelectorAll('[data-decision-lab-chat-link], [data-decision-lab-link]').forEach((link) => {
  const appKey = link.hasAttribute('data-decision-lab-chat-link') ? 'decisionLabChatUrl' : 'decisionLabUrl';
  const appLocation = window.HERMOD_FEATURE_FLAGS?.[appKey];
  if (typeof appLocation !== 'string' || !appLocation.trim()) return;
  try {
    const siteRoot = new URL(link.dataset.siteRoot, document.baseURI);
    const location = appLocation.trim();
    // Resolve site-relative paths within the deployment, including subpaths.
    const target = new URL(location.startsWith('/') && !location.startsWith('//') ? `.${location}` : location, siteRoot);
    if (!['https:', 'http:'].includes(target.protocol)
      && !(siteRoot.protocol === 'file:' && target.protocol === 'file:')) return;
    if (target.protocol === 'file:' && target.pathname.endsWith('/')) target.pathname += 'index.html';
    link.href = target.href;
    link.hidden = false;
  } catch {
    // No alternate destination: only a valid configured app URL enables links.
  }
});

const menuButton = document.querySelector('.site-header__menu-toggle');
const navigation = document.querySelector('.site-nav');

if (menuButton && navigation) {
  document.documentElement.classList.add('site--enhanced');
  menuButton.hidden = false;

  const setMenu = (open) => {
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.querySelector('span').textContent = open ? '−' : '+';
    navigation.classList.toggle('site-nav--open', open);
  };

  menuButton.addEventListener('click', () => {
    setMenu(menuButton.getAttribute('aria-expanded') !== 'true');
  });
  navigation.addEventListener('click', (event) => {
    if (event.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menuButton.focus();
    }
  });
  window.matchMedia('(min-width: 1281px)').addEventListener('change', () => setMenu(false));
}

// Native disclosures remain expanded without JavaScript. On smaller screens,
// readers can open a compact outline without losing meaningful chapter titles.
const readerDisclosures = [...document.querySelectorAll('.reader-toc__disclosure')];
const compactReader = window.matchMedia('(max-width: 900px)');
const setReaderNavigation = () => {
  readerDisclosures.forEach(details => { details.open = !compactReader.matches; });
};
setReaderNavigation();
compactReader.addEventListener('change', setReaderNavigation);
readerDisclosures.forEach(details => {
  details.addEventListener('click', event => {
    if (compactReader.matches && event.target.closest('a[href^="#"]')) details.open = false;
  });
});

// Preserve links into optional technical detail, including nested disclosures.
const revealAnchor = () => {
  let id;
  try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
  const target = id && document.getElementById(id);
  if (!target) return;
  let revealed = false;
  for (let parent = target.parentElement; parent; parent = parent.parentElement) {
    if (parent instanceof HTMLDetailsElement && !parent.open) {
      parent.open = true;
      revealed = true;
    }
  }
  if (revealed) requestAnimationFrame(() => target.scrollIntoView());
};
revealAnchor();
window.addEventListener('hashchange', revealAnchor);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link) return;
  const target = new URL(link.href, document.baseURI);
  if (target.origin === location.origin && target.pathname === location.pathname
    && target.search === location.search && target.hash === location.hash) requestAnimationFrame(revealAnchor);
});

// Printed copies include optional examples and their supporting records.
let printDisclosures;
window.addEventListener('beforeprint', () => {
  if (printDisclosures) return;
  printDisclosures = [...document.querySelectorAll('details.disclosure:not([open])')];
  printDisclosures.forEach(details => { details.open = true; });
});
window.addEventListener('afterprint', () => {
  if (!printDisclosures) return;
  printDisclosures.forEach(details => { details.open = false; });
  printDisclosures = undefined;
});

// A viewport threshold misses narrow columns beside navigation. Measure each
// scroll region instead, and recheck when images, formulas, or layout resize.
const scrollRegions = document.querySelectorAll('.gantt-scroll, .practice-gantt__scroll, .article-table, .blog-table, .blog-figure__scroll, .math-block, .model-report__scroll, .ontology-graph__scroll, .o-table-scroll');
scrollRegions.forEach((region, index) => {
  const existingHint = region.nextElementSibling;
  let hint = existingHint?.matches('.gantt-figure__hint, .blog-figure__hint, .model-report__hint, .ontology-graph__hint') ? existingHint : null;
  if (!hint) {
    hint = document.createElement('p');
    hint.textContent = region.matches('.math-block') ? 'Scroll to view the full formula ↔' : 'Scroll to view the full table ↔';
    region.after(hint);
  }
  hint.classList.add('scroll-hint');
  if (!hint.id) hint.id = `scroll-hint-${index + 1}`;
  hint.removeAttribute('aria-hidden');
  const describedBy = new Set((region.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
  describedBy.add(hint.id);
  region.setAttribute('aria-describedby', [...describedBy].join(' '));
  const update = () => { hint.hidden = region.scrollWidth <= region.clientWidth + 1; };
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(update);
    observer.observe(region);
    [...region.children].forEach(child => observer.observe(child));
  } else {
    window.addEventListener('resize', update);
  }
  region.querySelectorAll('img').forEach(img => img.addEventListener('load', update));
  document.fonts?.ready.then(update);
  update();
});
