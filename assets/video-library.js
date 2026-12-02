(() => {
  const library = document.querySelector('[data-video-library]');
  if (!library) return;
  const controls = library.querySelector('[data-video-controls]');
  const search = library.querySelector('input[data-video-search]');
  const count = library.querySelector('[data-video-result-count]');
  const empty = library.querySelector('[data-video-no-results]');
  const grid = library.querySelector('[data-video-grid]');
  const resets = [...library.querySelectorAll('[data-video-reset]')];
  const cards = [...library.querySelectorAll('[data-video-slug]')];
  if (!controls || !search || !count || !empty || !grid) return;

  const clean = value => value.trim().replace(/\s+/g, ' ');
  const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
  const records = cards.map(card => ({ card, text: normalize(card.dataset.videoSearch || '') }));
  const noun = cards.length === 1 ? 'video' : 'videos';
  let urlTimer;

  const render = () => {
    const query = clean(search.value);
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    let matches = 0;
    for (const { card, text } of records) {
      const visible = terms.every(term => text.includes(term));
      card.hidden = !visible;
      if (visible) matches += 1;
    }
    count.textContent = `${matches === cards.length ? matches : `${matches} of ${cards.length}`} ${noun}`;
    empty.hidden = matches !== 0;
    grid.hidden = matches === 0;
    resets.forEach(button => { button.hidden = !query; });
  };
  const writeUrl = method => {
    const url = new URL(window.location.href);
    for (const key of ['series', 'pattern', 'group']) url.searchParams.delete(key);
    const query = clean(search.value);
    if (query) url.searchParams.set('q', query);
    else url.searchParams.delete('q');
    if (url.href !== window.location.href) {
      try { window.history[method]({}, '', url); } catch { /* Search also works in local file previews. */ }
    }
  };
  const restore = () => {
    window.clearTimeout(urlTimer);
    search.value = clean(new URL(window.location.href).searchParams.get('q') || '');
    render();
    writeUrl('replaceState');
  };

  search.addEventListener('input', () => {
    render();
    window.clearTimeout(urlTimer);
    urlTimer = window.setTimeout(() => writeUrl('pushState'), 250);
  });
  controls.addEventListener('submit', event => {
    event.preventDefault();
    window.clearTimeout(urlTimer);
    render();
    writeUrl('pushState');
  });
  resets.forEach(button => button.addEventListener('click', () => {
    window.clearTimeout(urlTimer);
    search.value = '';
    render();
    writeUrl('pushState');
    search.focus();
  }));
  window.addEventListener('popstate', restore);
  restore();
  controls.hidden = false;
})();
