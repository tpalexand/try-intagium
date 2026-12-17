// Keep the original page and its running demos intact. Show only the chosen topic.
(() => {
  const byId = id => document.getElementById(id);
  const home = byId('start');
  const watermark = byId('watermark');
  const sections = [home, ...document.querySelectorAll('body > section')];
  const topics = new Map();
  const de = document.documentElement.lang === 'de';
  const siteTitle = document.title;
  const picker = document.querySelector('.top .test-picker');
  const menuLinks = document.querySelectorAll('.top a[href^="#"]:not(.logo)');

  // Native disclosure handles Enter/Space. Keep ordinary links and Tab order.
  document.addEventListener('click', event => {
    if (!picker.open) return;
    if (!picker.contains(event.target) || event.target.closest('a')) picker.open = false;
  });
  document.addEventListener('focusin', event => {
    if (!picker.contains(event.target)) picker.open = false;
  });
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && picker.open) {
      picker.open = false;
      picker.querySelector('summary').focus();
    }
  });

  // Each test starts with a .sub heading and continues up to the next heading.
  let topic = watermark;
  for (const block of watermark.querySelector('.wrap').children) {
    if (block.matches('style, script')) continue;
    if (block.matches('.sub[id]')) topic = block;
    topics.set(block, topic);
  }

  function link(id, text) {
    const a = document.createElement('a');
    a.href = '#' + id;
    a.textContent = text;
    return a;
  }

  // Return straight to the existing five choices, particularly on small screens.
  const choices = home.querySelector('.jump');
  choices.id = 'tests';
  for (const start of new Set([...topics.values(), byId('access'), byId('limits'), byId('more')])) {
    start.querySelector('.eyebrow').append(link('tests', de ? '← Alle Tests' : '← All tests'));
  }
  const tests = document.createElement('nav');
  tests.className = 'row';
  for (const start of new Set(topics.values())) {
    if (start === watermark) continue;
    const label = byId('name-' + start.id).textContent;
    tests.append(link(start.id, label));
  }
  watermark.querySelector('.three').after(tests);
  topics.set(tests, watermark);

  function alignBelowHeader(element) {
    const top = element.getBoundingClientRect().top - document.querySelector('.top').offsetHeight - 12;
    window.scrollBy({top, behavior: 'instant'});
  }

  function showTopic(event) {
    picker.open = false;
    const target = byId(location.hash.slice(1)) || home;
    const section = target.closest('section, #start') || home;
    let current = section;
    for (const [block, start] of topics) {
      if (block.contains(target)) current = start;
    }
    for (const page of sections) {
      page.hidden = page !== section && !(section.id === 'limits' && page.id === 'more');
    }
    for (const [block, start] of topics) block.hidden = start !== current;
    for (const a of document.querySelectorAll('.lang a')) a.hash = location.hash;
    const selected = current === home ? choices : current;
    for (const a of menuLinks) {
      if (a.hash === '#' + selected.id) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }

    const title = current.querySelector('h1,h2,h3');
    document.title = current === home ? siteTitle : title.firstChild.textContent.trim() + ' · ' + siteTitle;
    if (event) {
      const focus = target === choices ? choices.querySelector('a') : title;
      if (focus === title) title.tabIndex = -1;
      focus.focus({preventScroll: true});
    }
    if (target === choices) {
      alignBelowHeader(choices.previousElementSibling);
    } else if (target === byId('results')) {
      byId('scrape').click();
    } else if (target !== current && section.contains(target)) {
      const details = target.closest('details');
      if (details) details.open = true;
      alignBelowHeader(target);
    } else {
      window.scrollTo({top: 0, behavior: 'instant'});
    }
  }

  // Put the existing table directly below the controls after the original scraper runs.
  const run = byId('scrape');
  const controls = run.closest('.controls');
  const report = byId('results').closest('.pair');
  run.addEventListener('click', () => {
    if (controls.nextElementSibling !== report) controls.after(report);
    alignBelowHeader(controls);
  });
  window.addEventListener('hashchange', showTopic);
  showTopic();
})();
