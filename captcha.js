// Browser-only demo. A private-use font changes what text extraction returns.
// Both the font and the local verification logic remain inspectable.
(() => {
  const section = document.getElementById('captcha');
  const get = name => document.getElementById('captcha-' + name);
  const display = get('display');
  const input = get('answer');
  const placeholder = input.placeholder;
  const result = get('result');
  const motion = get('motion');
  const verify = get('verify');
  const refresh = get('new');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const text = (en, de) => document.documentElement.lang === 'de' ? de : en;

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const layerCount = 6;
  const noise = 0.3;
  const cells = Array.from({length: 10}, (_, index) => {
    const span = document.createElement('span');
    const glyph = document.createTextNode('–');
    span.append(glyph);
    display.append(span);
    return {glyph, layers: new Array(layerCount), target: index % layerCount};
  });

  // A nonzero offset always gives a different layer or letter.
  function other(index, count) {
    return (index + 1 + Math.floor(Math.random() * (count - 1))) % count;
  }

  // Keep the reference and the live layers in the same private-use alphabet.
  function newCode(symbols) {
    const values = new Uint32Array(cells.length);
    const split = symbols.length / 2; // Uppercase, then lowercase.
    let indices;
    do {
      crypto.getRandomValues(values);
      indices = Array.from(values, n => n % symbols.length);
    } while (indices.every(i => i < split) || indices.every(i => i >= split));
    return indices.map(i => symbols[i]).join('');
  }

  let challenge = null;
  let frame = null;
  let paused = reduced.matches;
  let phase = 'idle';

  function draw() {
    // Swap each target and replace all five decoys on every browser frame.
    const {symbols, code} = challenge;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      const letter = symbols.indexOf(code[i]);
      cell.target = other(cell.target, layerCount);
      for (let j = 0; j < layerCount; j++) {
        cell.layers[j] = j === cell.target ? code[i] : symbols[other(letter, symbols.length)];
      }
      const selected = Math.random() < noise ? other(cell.target, layerCount) : cell.target;
      const next = cell.layers[selected];
      if (cell.glyph.data !== next) {
        // Keep a live selection anchored after the last glyph. Replacing the
        // text node's entire value moves its selection endpoint to offset zero.
        cell.glyph.insertData(0, next);
        cell.glyph.deleteData(1, 1);
      }
    }
    frame = requestAnimationFrame(draw);
  }

  function clearFeedback() {
    input.removeAttribute('aria-invalid');
    result.textContent = '';
  }

  async function start(focusInput = false) {
    if (phase === 'loading') return;
    phase = 'loading';
    sync();
    try {
      const {face, symbols} = createCaptchaFont();
      await face.load();
      const code = newCode(symbols);
      document.fonts.add(face);
      display.style.fontFamily = face.family + ', var(--mono)';
      challenge = {face, symbols, code};
      phase = 'live';
    } catch {
      phase = 'error';
      result.textContent = text('The display font could not load. Try a new challenge.',
        'Die Schrift konnte nicht geladen werden. Fordern Sie einen neuen Code an.');
    }
    sync();
    if (focusInput && !section.hidden && !document.hidden) {
      (challenge ? input : refresh).focus({preventScroll: true});
    }
  }

  function sync() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    if (section.hidden || document.hidden) return;
    if (phase === 'idle' && !paused) {
      start();
      return;
    }

    const solved = phase === 'solved';
    const states = {
      idle: text('Ready', 'Bereit'),
      loading: text('Preparing code', 'Code wird erstellt'),
      error: text('Code unavailable', 'Code nicht verfügbar'),
      live: paused ? text('Paused', 'Pausiert') : text('Live code', 'Live-Code'),
      solved: text('Verified', 'Geprüft')
    };
    get('state').textContent = states[phase];
    motion.hidden = phase !== 'idle' && phase !== 'live';
    motion.textContent = phase === 'idle' ? text('Start challenge', 'Code starten')
      : paused ? text('Resume', 'Fortsetzen') : text('Pause', 'Anhalten');
    input.disabled = !challenge;
    input.readOnly = solved;
    input.placeholder = solved ? '••••• •••••' : placeholder;
    verify.disabled = !challenge;
    verify.hidden = solved;
    refresh.hidden = phase === 'idle' || phase === 'loading';
    refresh.classList.toggle('quiet', !solved && phase !== 'error');
    if (phase === 'live' && !paused) {
      draw();
    } else {
      // Only show tokens when their font is loaded, including after verification.
      cells.forEach((cell, i) => { cell.glyph.data = solved ? challenge.code[i] : '–'; });
    }
  }

  get('form').addEventListener('submit', event => {
    event.preventDefault();
    if (phase !== 'live') return;
    const value = input.value.trim();
    const valid = /^[A-Za-z]{5} ?[A-Za-z]{5}$/.test(value);
    const entered = valid && Array.from(value.replace(' ', ''), c => challenge.symbols[alphabet.indexOf(c)]).join('');
    if (entered !== challenge.code) {
      input.setAttribute('aria-invalid', 'true');
      result.textContent = valid
        ? text('That code didn’t match. Check the letters and try again.', 'Der Code stimmt nicht. Prüfen Sie die Buchstaben und versuchen Sie es erneut.')
        : text('Enter two groups of five letters, with or without a space.', 'Geben Sie zweimal fünf Buchstaben mit oder ohne Leerzeichen ein.');
      input.focus();
      return;
    }
    phase = 'solved';
    input.value = '';
    input.removeAttribute('aria-invalid');
    result.textContent = text('Correct. You matched all 10 letters.', 'Richtig. Alle 10 Buchstaben stimmen.');
    sync();
    refresh.focus({preventScroll: true});
  });

  input.addEventListener('input', clearFeedback);
  refresh.addEventListener('click', () => {
    if (phase === 'loading') return;
    if (challenge) {
      document.fonts.delete(challenge.face);
      display.style.removeProperty('font-family');
      challenge = null;
    }
    input.value = '';
    clearFeedback();
    if (reduced.matches && paused) {
      phase = 'idle';
      sync();
      motion.focus({preventScroll: true});
    } else {
      paused = false;
      start(true);
    }
  });
  motion.addEventListener('click', () => {
    paused = !paused;
    sync();
  });
  reduced.addEventListener('change', event => {
    if (event.matches && phase !== 'solved') {
      paused = true;
      sync();
    }
  });

  // navigation.js toggles the section when the visitor switches tests.
  new MutationObserver(sync).observe(section, {attributes: true, attributeFilter: ['hidden']});
  document.addEventListener('visibilitychange', sync);
  sync();
})();
