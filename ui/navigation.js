// Hash navigation keeps the active keys, edits, store filters and typed text in memory.
(() => {
  const de = document.documentElement.lang === 'de';
  const site = document.title;
  const screens = Array.from(document.querySelectorAll('main > .screen'));
  const picker = document.querySelector('.picker');
  const menuButton = picker.querySelector('summary');
  const languageLinks = document.querySelectorAll('.lang a');
  const active = (node, yes) => yes ? node.setAttribute('aria-current', 'page') : node.removeAttribute('aria-current');

  const readers = document.querySelectorAll('.readers button');
  const workspace = document.querySelectorAll('.workspace-switch button');
  readers.forEach((button, index) => {
    button.addEventListener('click', () => {
      readers.forEach(other => other.setAttribute('aria-pressed', other === button));
      document.getElementById('acc-simple').dataset.reader = index;
    });
  });
  function showPanel(id) {
    for (const button of workspace) {
      const panel = document.getElementById(button.getAttribute('aria-controls'));
      panel.hidden = panel.id !== id;
      button.setAttribute('aria-pressed', !panel.hidden);
    }
  }
  workspace.forEach(button => button.addEventListener('click', () => showPanel(button.getAttribute('aria-controls'))));

  function render() {
    const hash = location.hash.slice(1);
    // Keep old in-page links working, including links inside the demo itself.
    const target = document.getElementById(hash || 'start');
    const screen = (hash === 'results' ? document.getElementById('store') : target?.closest('.screen')) || screens[0];
    const heading = screen.querySelector('h1');
    screens.forEach(item => { item.hidden = item !== screen; });
    picker.open = false;
    document.querySelectorAll('.navigation a').forEach(link => active(link, link.hash === '#' + screen.id));
    picker.classList.toggle('selected', !!screen.querySelector('.position'));
    languageLinks.forEach(link => { link.hash = location.hash; });
    document.title = screen === screens[0] ? site : heading.textContent + ' · ' + site;
    if (location.hash || document.activeElement !== document.body) heading.focus({preventScroll: true});
    window.scrollTo(0, 0);
    if (hash === 'results') {
      document.getElementById('scrape').click();
    } else if (target && target !== screen && screen.contains(target)) {
      const panel = target.closest('#contract, #permissions');
      if (panel) showPanel(panel.id);
      for (let node = target; node && node !== screen; node = node.parentElement) {
        if (node.tagName === 'DETAILS') node.open = true;
      }
      target.scrollIntoView({block: 'start'});
    }
  }

  window.addEventListener('hashchange', render);
  document.addEventListener('click', event => {
    if (!picker.contains(event.target)) picker.open = false;
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.closest('.shop') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.hash === location.hash) {
      event.preventDefault();
      render();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && picker.open) {
      picker.open = false;
      menuButton.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!picker.contains(event.target)) picker.open = false;
  });

  for (const button of document.querySelectorAll('.share')) {
    const label = button.querySelector('span');
    const original = label.textContent;
    const hash = '#' + button.closest('.screen').id;
    let timer;
    button.addEventListener('click', async () => {
      const url = new URL(hash, location.href).href;
      try {
        await navigator.clipboard.writeText(url);
        label.textContent = de ? 'Kopiert' : 'Copied';
      } catch {
        label.textContent = hash;
      }
      clearTimeout(timer);
      timer = setTimeout(() => { label.textContent = original; }, 1800);
    });
  }

  // Compact the shop's filter list on narrow screens without recreating any inputs.
  const filters = document.querySelector('.s-filter');
  const disclosure = document.createElement('details');
  const summary = document.createElement('summary');
  disclosure.className = 'filter-panel';
  summary.textContent = de ? 'Produktfilter' : 'Filter products';
  filters.before(disclosure);
  disclosure.append(summary, filters);
  const narrow = matchMedia('(max-width: 59rem)');
  function setFilterMode() { disclosure.open = !narrow.matches; }
  narrow.addEventListener('change', setFilterMode);
  setFilterMode();

  document.querySelector('main').classList.add('ready');
  render();
})();
