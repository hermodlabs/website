(() => {
  const library = document.querySelector('[data-video-library]');
  if (!library) return;
  const controls = library.querySelector('[data-video-controls]');
  const search = library.querySelector('[data-video-search][type="search"]');
  const toggle = library.querySelector('[data-video-group-toggle]');
  const groupedResults = library.querySelector('[data-video-grouped-results]');
  const flatResults = library.querySelector('[data-video-flat-results]');
  const count = library.querySelector('[data-video-result-count]');
  const empty = library.querySelector('[data-video-no-results]');
  const filterSummary = library.querySelector('[data-video-filter-summary]');
  const filterChips = library.querySelector('[data-video-active-filters]');
  const resetButtons = [...library.querySelectorAll('[data-video-reset]')];
  const cards = [...library.querySelectorAll('[data-video-slug]')];
  const groups = [...library.querySelectorAll('[data-series-group]')].map(element => ({
    element,
    id: element.dataset.seriesGroup,
    title: element.dataset.seriesTitle,
    grid: element.querySelector('[data-video-group-grid]'),
    count: element.querySelector('[data-video-group-count]'),
  }));
  if (!controls || !search || !toggle || !groupedResults || !flatResults || !cards.length) return;

  const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().trim();
  const records = cards.map((card, position) => ({
    element: card,
    series: card.dataset.videoSeries || 'standalone',
    patterns: new Set(card.dataset.videoPatterns.split(/\s+/).filter(Boolean)),
    text: normalize(card.dataset.videoSearch),
    order: Number(card.dataset.videoOrder) || 0,
    position,
  }));
  const patternNames = new Map([...library.querySelectorAll('[data-video-filter-pattern]')]
    .map(link => [link.dataset.videoFilterPattern, link.dataset.patternName]));
  const preferenceKey = 'hermod-video-group-by-series';
  const readPreference = () => {
    try { return localStorage.getItem(preferenceKey) !== 'false'; } catch { return true; }
  };
  const savePreference = grouped => {
    try { localStorage.setItem(preferenceKey, String(grouped)); } catch { /* Private browsing can disable storage. */ }
  };
  let state;
  let searchSession = false;
  const readState = () => {
    const params = new URL(window.location.href).searchParams;
    return {
      q: params.get('q') || '',
      series: params.get('series') || '',
      pattern: params.get('pattern') || '',
      grouped: params.get('group') === 'series' ? true : params.get('group') === 'none' ? false : readPreference(),
    };
  };
  const updateUrl = method => {
    const url = new URL(window.location.href);
    for (const name of ['q', 'series', 'pattern']) {
      if (state[name]) url.searchParams.set(name, state[name]);
      else url.searchParams.delete(name);
    }
    // Keep the selected presentation in shared URLs as well as local preferences.
    url.searchParams.set('group', state.grouped ? 'series' : 'none');
    if (url.href !== window.location.href) {
      try { window.history[method]({}, '', url); } catch { /* The library still works in restrictive file previews. */ }
    }
  };
  const videoCount = (number, total) => `${number === total ? number : `${number} of ${total}`} ${total === 1 ? 'video' : 'videos'}`;

  const render = () => {
    search.value = state.q;
    toggle.checked = state.grouped;
    const terms = normalize(state.q).split(/\s+/).filter(Boolean);
    let matches = 0;
    const groupCounts = new Map(groups.map(group => [group.id, 0]));
    for (const record of records) {
      const visible = (!state.series || record.series === state.series)
        && (!state.pattern || record.patterns.has(state.pattern))
        && terms.every(term => record.text.includes(term));
      record.element.hidden = !visible;
      if (visible) {
        matches += 1;
        groupCounts.set(record.series, (groupCounts.get(record.series) || 0) + 1);
      }
    }
    if (state.grouped) {
      // Moving the original cards preserves episode order, links and focusable content.
      for (const record of records) groups.find(group => group.id === record.series)?.grid.append(record.element);
    } else {
      for (const record of [...records].sort((a, b) => a.order - b.order || a.position - b.position)) flatResults.append(record.element);
    }
    for (const record of records) {
      const heading = record.element.querySelector('.video-card-copy h3, .video-card-copy h4');
      const level = state.grouped ? 'h4' : 'h3';
      if (heading && heading.localName !== level) {
        const replacement = document.createElement(level);
        replacement.textContent = heading.textContent;
        heading.replaceWith(replacement);
      }
    }
    groupedResults.hidden = !state.grouped || matches === 0;
    flatResults.hidden = state.grouped || matches === 0;
    for (const group of groups) {
      const visible = groupCounts.get(group.id) || 0;
      const total = records.filter(record => record.series === group.id).length;
      group.element.hidden = visible === 0;
      group.count.textContent = videoCount(visible, total);
    }
    count.textContent = videoCount(matches, records.length);
    empty.hidden = matches !== 0;

    filterChips.replaceChildren();
    for (const [key, label, value] of [
      ['series', 'Series', groups.find(group => group.id === state.series)?.title || state.series],
      ['pattern', 'Pattern', patternNames.get(state.pattern) || state.pattern],
    ]) {
      if (!state[key]) continue;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'video-filter-chip';
      chip.dataset.removeVideoFilter = key;
      chip.textContent = `${label}: ${value} ×`;
      chip.setAttribute('aria-label', `Remove ${label.toLowerCase()} filter: ${value}`);
      filterChips.append(chip);
    }
    const hasFilters = Boolean(state.q || state.series || state.pattern);
    filterChips.hidden = !state.series && !state.pattern;
    filterSummary.hidden = !hasFilters;
    resetButtons.forEach(button => { button.hidden = !hasFilters; });
  };

  state = readState();
  // Record the initial presentation so Back restores it even after a preference change.
  updateUrl('replaceState');
  render();
  controls.hidden = false;
  controls.addEventListener('submit', event => {
    event.preventDefault();
    searchSession = false;
  });
  search.addEventListener('input', () => {
    state.q = search.value;
    updateUrl(searchSession ? 'replaceState' : 'pushState');
    searchSession = true;
    render();
  });
  search.addEventListener('blur', () => { searchSession = false; });
  toggle.addEventListener('change', () => {
    state.grouped = toggle.checked;
    savePreference(state.grouped);
    updateUrl('pushState');
    render();
  });
  library.addEventListener('click', event => {
    const reset = event.target.closest('[data-video-reset]');
    const chip = event.target.closest('[data-remove-video-filter]');
    const filterLink = event.target.closest('a[data-video-filter-series], a[data-video-filter-pattern]');
    if (reset || chip) {
      if (reset) Object.assign(state, { q: '', series: '', pattern: '' });
      else state[chip.dataset.removeVideoFilter] = '';
      searchSession = false;
      updateUrl('pushState');
      render();
      search.focus({ preventScroll: true });
    } else if (filterLink && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      const params = new URL(filterLink.href).searchParams;
      Object.assign(state, { q: params.get('q') || '', series: params.get('series') || '', pattern: params.get('pattern') || '' });
      searchSession = false;
      updateUrl('pushState');
      render();
      search.focus({ preventScroll: true });
      library.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  });
  window.addEventListener('popstate', () => {
    state = readState();
    searchSession = false;
    render();
  });
})();
