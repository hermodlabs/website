// All option schedules remain readable without JavaScript. With scripting,
// choosing a matrix column keeps its matching schedule in view below the ontology.
document.querySelectorAll('[data-practice-structure]').forEach(structure => {
  const controls = [...structure.querySelectorAll('[data-trace-option]')];
  const panels = [...structure.querySelectorAll('[data-trace-panel]')];
  const select = (id, announce = false) => {
    if (!panels.some(panel => panel.dataset.tracePanel === id)) return;
    controls.forEach(control => {
      control.setAttribute('aria-pressed', String(control.dataset.traceOption === id));
    });
    panels.forEach(panel => { panel.hidden = panel.dataset.tracePanel !== id; });
    structure.querySelectorAll('[data-trace-column]').forEach(cell => {
      cell.classList.toggle('practice-basis__cell--selected', cell.dataset.traceColumn === id);
    });
    if (announce) {
      const control = controls.find(item => item.dataset.traceOption === id);
      structure.querySelector('[data-trace-announcement]').textContent = `${control.firstChild.textContent.trim()}: matching schedule shown below the ontology illustration.`;
    }
  };
  controls.forEach(control => {
    control.hidden = false;
    control.addEventListener('click', () => select(control.dataset.traceOption, true));
  });
  structure.querySelectorAll('.practice-trace__fallback').forEach(link => { link.hidden = true; });
  // A deep link to an option must reveal that option rather than a hidden panel.
  const fromHash = () => {
    const target = panels.find(panel => `#${panel.id}` === window.location.hash);
    if (target) select(target.dataset.tracePanel);
  };
  select(structure.dataset.defaultOption);
  fromHash();
  window.addEventListener('hashchange', fromHash);
});
