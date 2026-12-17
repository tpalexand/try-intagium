/* Signed access demo. Real ML-KEM-768 and ML-DSA-65 (noble-post-quantum, MIT) and AES-256-GCM (Web Crypto) run in this
   browser, with keys made for this visit. It demonstrates the principle; it is not INTAGIUM's production framework.
   Texts come in English and German: L(en, de) picks by the page's language. */
(async function () {
  var root = document.getElementById('access-demo');
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  var DE = document.documentElement.lang === 'de', L = function (en, de) { return DE ? de : en; };
  if (!window.pqc || !window.crypto || !crypto.subtle) {
    $('acc-doc').textContent = L('This demo needs a current browser on a secure (https) page. The cryptography could not be started here.',
      'Diese Demo braucht einen aktuellen Browser auf einer sicheren Seite (https). Die Kryptografie ließ sich hier nicht starten.');
    return;
  }
  var KEM = pqc.ml_kem768, DSA = pqc.ml_dsa65, enc = new TextEncoder(), dec = new TextDecoder();
  var hex = function (b) { return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); };
  var rnd = function (n) { return crypto.getRandomValues(new Uint8Array(n)); };
  var aesKey = function (raw) { return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); };
  var aesEnc = async function (raw, iv, data) { return new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await aesKey(raw), data)); };
  var aesDec = async function (raw, iv, data) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, await aesKey(raw), data)); };
  var sha = async function (data) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', data))); };

  var OWNER = 'jh', EXPIRES = L('31 March 2027', '31. März 2027');
  var PEOPLE = [
    { id: 'jh', name: 'Jana Holm', role: L('Managing director, Nordkant', 'Geschäftsführerin, Nordkant'), note: L('Owner of the document', 'Eigentümerin des Dokuments') },
    { id: 'fb', name: 'Felix Brandt', role: L('Lawyer for Nordkant', 'Anwalt von Nordkant') },
    { id: 'ma', name: 'Maren Albrecht', role: L('CEO, Albrecht', 'Vorständin, Albrecht') },
    { id: 'tr', name: 'Tobias Reuter', role: L('Lawyer for Albrecht', 'Anwalt von Albrecht') },
    { id: 'ik', name: 'Ines Kovac', role: L('External auditor', 'Externe Prüferin'), note: L('Access until ', 'Zugriff bis ') + EXPIRES },
    { id: 'xx', name: L('No key', 'Kein Schlüssel'), role: L('Anyone else who gets the file', 'Jeder andere, der die Datei bekommt'), outsider: true }
  ];
  var by = {}; PEOPLE.forEach(function (p, i) { by[p.id] = p; p.n = i + 1; p.initials = p.outsider ? '?' : p.name.split(' ').map(function (w) { return w[0]; }).join(''); });
  var PARTS = [
    { id: 'purpose', title: L('1. Purpose', '1. Zweck'), view: ['jh', 'fb', 'ma', 'tr'], edit: ['jh'],
      text: L('The Parties exchange confidential information to evaluate the acquisition of the Albrecht valve business by Nordkant, project name Kormoran.',
              'Die Parteien tauschen vertrauliche Informationen aus, um den Erwerb des Ventilgeschäfts von Albrecht durch Nordkant zu prüfen, Projektname Kormoran.') },
    { id: 'conf', title: L('2. Confidentiality', '2. Vertraulichkeit'), view: ['jh', 'fb', 'ma', 'tr', 'ik'], edit: ['fb', 'tr'],
      text: L('Each Party keeps the other Party\'s confidential information secret, uses it for the Purpose only and discloses it only to employees and advisers who need to know it.',
              'Jede Partei hält die vertraulichen Informationen der anderen geheim, nutzt sie nur für den Zweck und gibt sie nur an Mitarbeiter und Berater weiter, die sie kennen müssen.') },
    { id: 'term', title: L('3. Term', '3. Laufzeit'), view: ['jh', 'fb', 'ma', 'tr', 'ik'], edit: ['fb', 'tr'],
      text: L('The obligations under clause 2 continue for five years after the end of the negotiations.', 'Die Pflichten aus Ziffer 2 gelten fünf Jahre über das Ende der Verhandlungen hinaus.') },
    { id: 'penalty', title: L('4. Contractual penalty', '4. Vertragsstrafe'), view: ['jh', 'fb', 'ma', 'tr'], edit: ['fb', 'tr'],
      text: L('For each culpable breach of clause 2 the breaching Party pays EUR 250,000, in total no more than EUR 1,500,000.',
              'Für jeden schuldhaften Verstoß gegen Ziffer 2 zahlt die verletzende Partei 250.000 EUR, insgesamt höchstens 1.500.000 EUR.') },
    { id: 'price', title: L('5. Indicative purchase price', '5. Indikativer Kaufpreis'), view: ['jh', 'fb', 'ma'], edit: ['jh', 'ma'],
      text: L('EUR 18.4 million, subject to due diligence.', '18,4 Mio. EUR, vorbehaltlich der Due Diligence.') },
    { id: 'excl', title: L('6. Exclusivity', '6. Exklusivität'), view: ['jh', 'fb', 'ma', 'tr'], edit: ['jh', 'ma'],
      text: L('Nordkant negotiates exclusively until 31 March 2027.', 'Nordkant verhandelt exklusiv bis zum 31. März 2027.') }
  ];
  var q = function (t) { return L('“' + t + '”', '„' + t + '“'); };
  var me = 'jh', later = false, editing = null, log = [];
  var say = function (kind, text) { log.unshift({ kind: kind, text: text }); log = log.slice(0, 7); };

  // keys for this visit
  var t0 = performance.now();
  PEOPLE.forEach(function (p) { if (!p.outsider) { p.kem = KEM.keygen(); p.dsa = DSA.keygen(); } });
  var keyMs = Math.round(performance.now() - t0);

  var policyBytes = function (part) { return enc.encode(JSON.stringify([part.id, part.pv, part.view, part.edit])); };
  var signedBytes = async function (part, v, signer, ct, iv) { return enc.encode(JSON.stringify([part.id, v, signer, await sha(ct), hex(iv), part.pv])); };

  // seal one part: new content key, one ML-KEM capsule per reader, ML-DSA signature of the person who seals
  async function seal(part, text, signer) {
    var key = rnd(32), iv = rnd(12), v = (part.head ? part.head.v : 0) + 1;
    var ct = await aesEnc(key, iv, enc.encode(text)), caps = {};
    for (var i = 0; i < part.view.length; i++) {
      var r = by[part.view[i]], kem = KEM.encapsulate(r.kem.publicKey), wiv = rnd(12);
      caps[r.id] = { ct: kem.cipherText, iv: wiv, key: await aesEnc(kem.sharedSecret, wiv, key) };
    }
    return { v: v, iv: iv, ct: ct, caps: caps, signer: signer, sig: DSA.sign(await signedBytes(part, v, signer, ct, iv), by[signer].dsa.secretKey) };
  }
  function signPolicy(part) { part.pv = (part.pv || 0) + 1; part.policySig = DSA.sign(policyBytes(part), by[OWNER].dsa.secretKey); }
  // what every reader checks before trusting a part
  async function check(part) {
    var h = part.head;
    if (!DSA.verify(part.policySig, policyBytes(part), by[OWNER].dsa.publicKey)) return L('The list of rights is not signed by the owner.', 'Die Liste der Rechte ist nicht von der Eigentümerin signiert.');
    if (h.signer !== OWNER && part.edit.indexOf(h.signer) === -1) return by[h.signer].name + L(' is not allowed to change this part.', ' darf diesen Teil nicht ändern.');
    if (!DSA.verify(h.sig, await signedBytes(part, h.v, h.signer, h.ct, h.iv), by[h.signer].dsa.publicKey))
      return L('The stored data does not match the signature. It was changed outside the rules.', 'Die gespeicherten Daten passen nicht zur Signatur. Sie wurden an den Regeln vorbei geändert.');
    return '';
  }
  async function open(part, pid) {
    var p = by[pid], cap = part.head.caps[pid];
    if (p.outsider || !cap) return null;
    if (pid === 'ik' && later) return null;
    try {
      var key = await aesDec(KEM.decapsulate(cap.ct, p.kem.secretKey), cap.iv, cap.key);
      return dec.decode(await aesDec(key, part.head.iv, part.head.ct));
    } catch (e) { return null; }
  }

  for (var i = 0; i < PARTS.length; i++) { signPolicy(PARTS[i]); PARTS[i].head = await seal(PARTS[i], PARTS[i].text, OWNER); delete PARTS[i].text; }
  say('ok', L('Jana Holm sealed 6 parts. Each part has its own key, wrapped once per permitted reader with ML-KEM-768, and carries her ML-DSA-65 signature. Making 5 key pairs took ' + keyMs + ' ms in your browser.',
              'Jana Holm hat 6 Teile versiegelt. Jeder Teil hat einen eigenen Schlüssel, je berechtigtem Leser einmal mit ML-KEM-768 verpackt, und trägt ihre ML-DSA-65-Signatur. Das Erzeugen von 5 Schlüsselpaaren dauerte in Ihrem Browser ' + keyMs + ' ms.'));

  var avatar = function (pid, small) { var a = el('span', 'acc-av p' + by[pid].n + (small ? ' small' : ''), by[pid].initials); a.title = by[pid].name; return a; };

  async function save(part, text) {
    var p = by[me];
    if (p.outsider) { say('no', L('Without a key there is nothing to sign with. The change is not accepted.', 'Ohne Schlüssel gibt es nichts, womit sich signieren ließe. Die Änderung wird nicht angenommen.')); return; }
    var t = performance.now(), cand = await seal(part, text, me), ms = Math.round(performance.now() - t);
    if (me !== OWNER && part.edit.indexOf(me) === -1) {
      var valid = DSA.verify(cand.sig, await signedBytes(part, cand.v, me, cand.ct, cand.iv), p.dsa.publicKey);
      say('no', L(p.name + ' signed a change to ' + q(part.title) + '. The signature is ' + (valid ? 'genuine' : 'invalid') + ', but this key is not on the edit list of the part. Every reader rejects the change; the part stays at version ' + part.head.v + '.',
                  p.name + ' hat eine Änderung an ' + q(part.title) + ' signiert. Die Signatur ist ' + (valid ? 'echt' : 'ungültig') + ', aber dieser Schlüssel steht nicht auf der Bearbeiterliste des Teils. Jeder Leser weist die Änderung zurück; der Teil bleibt bei Version ' + part.head.v + '.'));
      return;
    }
    part.head = cand; part.backup = null;
    say('ok', L(p.name + ' changed ' + q(part.title) + '. New key, re-sealed for ' + part.view.length + ' readers, signed with ML-DSA-65 (' + cand.sig.length + ' bytes) in ' + ms + ' ms. Now version ' + cand.v + '.',
                p.name + ' hat ' + q(part.title) + ' geändert. Neuer Schlüssel, für ' + part.view.length + ' Leser neu versiegelt, mit ML-DSA-65 signiert (' + cand.sig.length + ' Bytes) in ' + ms + ' ms. Jetzt Version ' + cand.v + '.'));
  }

  async function render() {
    // first impression: the same sealed document through three keys
    var simple = $('acc-simple');
    if (simple) {
      simple.textContent = '';
      var views = [['jh', L('Jana, managing director', 'Jana, Geschäftsführerin'), L('Her own document', 'Ihr eigenes Dokument')],
                   ['ik', L('Ines, external auditor', 'Ines, externe Prüferin'), L('Checks the standard clauses', 'Prüft die Standardklauseln')],
                   ['xx', L('Anyone else', 'Jeder andere'), L('Got the file by mistake or by theft', 'Hat die Datei versehentlich oder durch Diebstahl')]];
      for (var s3 = 0; s3 < views.length; s3++) {
        var card = el('div', 's-card'), top = el('div', 's-who'), tx = el('span'), paper = el('div', 's-doc'), n = 0;
        top.appendChild(avatar(views[s3][0])); tx.appendChild(el('strong', '', views[s3][1])); tx.appendChild(el('small', '', views[s3][2])); top.appendChild(tx);
        paper.appendChild(el('b', '', L('Mutual Non-Disclosure Agreement', 'Gegenseitige Vertraulichkeitsvereinbarung')));
        for (var k = 0; k < PARTS.length; k++) {
          var row = el('div'), txt = (await check(PARTS[k])) ? null : await open(PARTS[k], views[s3][0]);
          row.appendChild(el('i', '', PARTS[k].title));
          if (txt == null) row.appendChild(el('span', 'bar')); else { n++; row.appendChild(el('span', '', txt)); }
          paper.appendChild(row);
        }
        card.appendChild(top); card.appendChild(paper);
        card.appendChild(el('p', 's-sum' + (n ? '' : ' none'), n === PARTS.length ? L('Reads everything.', 'Liest alles.')
          : n ? L('Reads ' + n + ' of ' + PARTS.length + ' parts. Price, penalty and deal stay sealed.', 'Liest ' + n + ' von ' + PARTS.length + ' Teilen. Preis, Vertragsstrafe und Vorhaben bleiben versiegelt.')
          : L('Reads nothing. The file is useless to them.', 'Liest nichts. Die Datei ist für sie wertlos.')));
        simple.appendChild(card);
      }
    }
    // people
    var who = $('acc-people'); who.textContent = '';
    PEOPLE.forEach(function (p) {
      var b = el('button', 'acc-person' + (p.id === me ? ' on' : '')); b.type = 'button'; b.setAttribute('aria-pressed', p.id === me);
      b.appendChild(avatar(p.id));
      var t = el('span', 'acc-who'); t.appendChild(el('strong', '', p.name)); t.appendChild(el('small', '', p.role + (p.note ? ' · ' + p.note : ''))); b.appendChild(t);
      b.addEventListener('click', function () { me = p.id; editing = null; render(); });
      who.appendChild(b);
    });
    // document
    var doc = $('acc-doc'); doc.textContent = '';
    doc.appendChild(el('h3', 'acc-title', L('Mutual Non-Disclosure Agreement', 'Gegenseitige Vertraulichkeitsvereinbarung')));
    doc.appendChild(el('p', 'acc-sub', L('Nordkant Fittings GmbH and Albrecht Anlagenbau AG (both invented). Viewed as: ', 'Nordkant Fittings GmbH und Albrecht Anlagenbau AG (beide erfunden). Ansicht als: ') + by[me].name + '.'));
    var readable = 0;
    for (var i = 0; i < PARTS.length; i++) {
      (function (part, problem, text) {
        var box = el('article', 'acc-part' + (problem ? ' bad' : text == null ? ' closed' : ' open'));
        var head = el('header'); head.appendChild(el('h4', '', part.title));
        var meta = el('div', 'acc-meta');
        var v = el('span', 'acc-list'); v.appendChild(el('em', '', L('View', 'Lesen'))); part.view.forEach(function (r) { v.appendChild(avatar(r, true)); }); meta.appendChild(v);
        var e = el('span', 'acc-list'); e.appendChild(el('em', '', L('Edit', 'Ändern'))); part.edit.forEach(function (r) { e.appendChild(avatar(r, true)); }); meta.appendChild(e);
        head.appendChild(meta); box.appendChild(head);
        var canEdit = !by[me].outsider && (me === OWNER || part.edit.indexOf(me) !== -1);
        if (problem) {
          box.appendChild(el('p', 'acc-alert', L('Rejected: ', 'Zurückgewiesen: ') + problem));
          var fix = el('button', 'quiet', L('Restore the signed version', 'Signierte Fassung wiederherstellen')); fix.type = 'button';
          fix.addEventListener('click', function () { part.head.ct = part.backup; part.backup = null;
            say('ok', L('The signed version of ' + q(part.title) + ' is back. The signature matches again.', 'Die signierte Fassung von ' + q(part.title) + ' ist zurück. Die Signatur passt wieder.')); render(); });
          box.appendChild(fix);
        } else if (editing === part.id) {
          var ta = el('textarea'); ta.value = text == null ? '' : text; ta.id = 'acc-edit-' + part.id; ta.setAttribute('aria-label', L('New text for ', 'Neuer Text für ') + part.title);
          var row = el('div', 'row'), ok = el('button', '', L('Sign and save', 'Signieren und speichern')), no = el('button', 'quiet', L('Cancel', 'Abbrechen')); ok.type = no.type = 'button';
          ok.dataset.act = 'save';
          ok.addEventListener('click', async function () { editing = null; await save(part, ta.value); render(); });
          no.addEventListener('click', function () { editing = null; render(); });
          row.appendChild(ok); row.appendChild(no); box.appendChild(ta); box.appendChild(row);
        } else {
          if (text == null) box.appendChild(el('p', 'acc-sealed', me === 'ik' && later && part.head.caps.ik
            ? L('Sealed. Access for this key ended on ' + EXPIRES + '.', 'Versiegelt. Der Zugriff für diesen Schlüssel endete am ' + EXPIRES + '.')
            : L('Sealed. This key does not open this part.', 'Versiegelt. Dieser Schlüssel öffnet diesen Teil nicht.')));
          else { readable++; box.appendChild(el('p', 'acc-text', text)); }
          var foot = el('footer');
          foot.appendChild(el('span', 'acc-sig', L('✓ Signed by ', '✓ Signiert von ') + by[part.head.signer].name + ' · ML-DSA-65 · ' + L('version ', 'Version ') + part.head.v));
          var acts = el('span', 'acc-acts'), ed = el('button', canEdit ? '' : 'quiet', canEdit ? L('Edit', 'Ändern') : L('Try to change it anyway', 'Trotzdem versuchen zu ändern')); ed.type = 'button';
          ed.dataset.act = 'edit';
          ed.addEventListener('click', function () { editing = part.id; render(); });
          var tam = el('button', 'quiet', L('Tamper with the stored data', 'Gespeicherte Daten manipulieren')); tam.type = 'button'; tam.dataset.act = 'tamper';
          tam.addEventListener('click', function () { part.backup = part.head.ct.slice(); part.head.ct[0] ^= 1;
            say('no', L('Someone changed one bit of the stored data of ' + q(part.title) + ' without signing. Every reader notices: the ML-DSA signature no longer matches.',
                        'Jemand hat ein Bit der gespeicherten Daten von ' + q(part.title) + ' geändert, ohne zu signieren. Jeder Leser bemerkt es: Die ML-DSA-Signatur passt nicht mehr.')); render(); });
          acts.appendChild(ed); acts.appendChild(tam); foot.appendChild(acts); box.appendChild(foot);
        }
        doc.appendChild(box);
      })(PARTS[i], await check(PARTS[i]), await open(PARTS[i], me));
    }
    $('acc-count').textContent = L(by[me].name + ' can read ' + readable + ' of ' + PARTS.length + ' parts.', by[me].name + ' kann ' + readable + ' von ' + PARTS.length + ' Teilen lesen.');
    // rights table
    var body = $('acc-rights'); body.textContent = '';
    PARTS.forEach(function (part) {
      var tr = el('tr'); tr.appendChild(el('th', '', part.title)).scope = 'row';
      PEOPLE.forEach(function (p) {
        if (p.outsider) return;
        var td = el('td');
        ['view', 'edit'].forEach(function (kind) {
          var l = el('label', 'acc-chk'), c = el('input'); c.type = 'checkbox'; c.id = 'r-' + part.id + '-' + p.id + '-' + kind;
          c.checked = p.id === OWNER || part[kind].indexOf(p.id) !== -1; c.disabled = me !== OWNER || p.id === OWNER;
          c.addEventListener('change', async function () {
            var set = part[kind].filter(function (x) { return x !== p.id; }); if (c.checked) set.push(p.id);
            part[kind] = PEOPLE.filter(function (z) { return set.indexOf(z.id) !== -1; }).map(function (z) { return z.id; });
            if (kind === 'edit' && c.checked && part.view.indexOf(p.id) === -1) part.view = PEOPLE.filter(function (z) { return z.id === p.id || part.view.indexOf(z.id) !== -1; }).map(function (z) { return z.id; });
            if (kind === 'view' && !c.checked) part.edit = part.edit.filter(function (x) { return x !== p.id; });
            var text = await open(part, OWNER); signPolicy(part); part.head = await seal(part, text, OWNER);
            var de = kind === 'view' ? 'zu lesen' : 'zu ändern';
            say('ok', L('Jana Holm ' + (c.checked ? 'gave ' + p.name + ' the right to ' : 'withdrew from ' + p.name + ' the right to ') + kind + ' ' + q(part.title) + '. She signed the new list of rights and sealed the part again with a new key. What was already read cannot be taken back.',
                        'Jana Holm hat ' + p.name + ' das Recht ' + (c.checked ? 'gegeben' : 'entzogen') + ', ' + q(part.title) + ' ' + de + '. Sie hat die neue Liste der Rechte signiert und den Teil mit einem neuen Schlüssel neu versiegelt. Was schon gelesen wurde, lässt sich nicht zurückholen.'));
            render();
          });
          l.appendChild(c); l.appendChild(document.createTextNode(kind === 'view' ? L(' V', ' L') : L(' E', ' Ä'))); td.appendChild(l);
        });
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    $('acc-rights-note').textContent = me === OWNER
      ? L('You are acting as the owner: tick or untick a right. V is view, E is edit.', 'Sie handeln als Eigentümerin: Setzen oder entfernen Sie ein Häkchen. L steht für Lesen, Ä für Ändern.')
      : L('Only the owner, Jana Holm, can change rights. Switch to her to try it. V is view, E is edit.', 'Nur die Eigentümerin, Jana Holm, kann Rechte ändern. Wechseln Sie zu ihr, um es auszuprobieren. L steht für Lesen, Ä für Ändern.');
    // log
    var list = $('acc-log'); list.textContent = '';
    log.forEach(function (x) { list.appendChild(el('li', x.kind, x.text)); });
  }
  $('acc-later').addEventListener('change', function (e) {
    later = e.target.checked;
    say(later ? 'no' : 'ok', later
      ? L('The date is now 1 April 2027. The auditor\'s access ended on ' + EXPIRES + '. In this browser demo the page applies the date; in production the service that releases keys does.',
          'Das Datum ist jetzt der 1. April 2027. Der Zugriff der Prüferin endete am ' + EXPIRES + '. In dieser Browser-Demo wendet die Seite das Datum an; im Betrieb tut das der Dienst, der die Schlüssel freigibt.')
      : L('Back to today. The auditor\'s access is valid until ' + EXPIRES + '.', 'Zurück zu heute. Der Zugriff der Prüferin gilt bis ' + EXPIRES + '.'));
    render();
  });
  render();
})();
