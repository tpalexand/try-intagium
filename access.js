/* Signed access demo. Real ML-KEM-768 and ML-DSA-65 (noble-post-quantum, MIT) and AES-256-GCM (Web Crypto) run in this
   browser, with keys made for this visit. It demonstrates the principle; it is not INTAGIUM's production framework. */
(async function () {
  var root = document.getElementById('access-demo');
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var el = function (tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  if (!window.pqc || !window.crypto || !crypto.subtle) {
    $('acc-doc').textContent = 'This demo needs a current browser on a secure (https) page. The cryptography could not be started here.';
    return;
  }
  var KEM = pqc.ml_kem768, DSA = pqc.ml_dsa65, enc = new TextEncoder(), dec = new TextDecoder();
  var hex = function (b) { return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); };
  var rnd = function (n) { return crypto.getRandomValues(new Uint8Array(n)); };
  var aesKey = function (raw) { return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); };
  var aesEnc = async function (raw, iv, data) { return new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await aesKey(raw), data)); };
  var aesDec = async function (raw, iv, data) { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, await aesKey(raw), data)); };
  var sha = async function (data) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', data))); };

  var OWNER = 'jh', EXPIRES = '31 March 2027';
  var PEOPLE = [
    { id: 'jh', name: 'Jana Holm', role: 'Managing director, Nordkant', note: 'Owner of the document' },
    { id: 'fb', name: 'Felix Brandt', role: 'Lawyer for Nordkant' },
    { id: 'ma', name: 'Maren Albrecht', role: 'CEO, Albrecht' },
    { id: 'tr', name: 'Tobias Reuter', role: 'Lawyer for Albrecht' },
    { id: 'ik', name: 'Ines Kovac', role: 'External auditor', note: 'Access until ' + EXPIRES },
    { id: 'xx', name: 'No key', role: 'Anyone else who gets the file', outsider: true }
  ];
  var by = {}; PEOPLE.forEach(function (p, i) { by[p.id] = p; p.n = i + 1; p.initials = p.outsider ? '?' : p.name.split(' ').map(function (w) { return w[0]; }).join(''); });
  var PARTS = [
    { id: 'purpose', title: '1. Purpose', text: 'The Parties exchange confidential information to evaluate the acquisition of the Albrecht valve business by Nordkant, project name Kormoran.', view: ['jh', 'fb', 'ma', 'tr'], edit: ['jh'] },
    { id: 'conf', title: '2. Confidentiality', text: 'Each Party keeps the other Party\'s confidential information secret, uses it for the Purpose only and discloses it only to employees and advisers who need to know it.', view: ['jh', 'fb', 'ma', 'tr', 'ik'], edit: ['fb', 'tr'] },
    { id: 'term', title: '3. Term', text: 'The obligations under clause 2 continue for five years after the end of the negotiations.', view: ['jh', 'fb', 'ma', 'tr', 'ik'], edit: ['fb', 'tr'] },
    { id: 'penalty', title: '4. Contractual penalty', text: 'For each culpable breach of clause 2 the breaching Party pays EUR 250,000, in total no more than EUR 1,500,000.', view: ['jh', 'fb', 'ma', 'tr'], edit: ['fb', 'tr'] },
    { id: 'price', title: '5. Indicative purchase price', text: 'EUR 18.4 million, subject to due diligence.', view: ['jh', 'fb', 'ma'], edit: ['jh', 'ma'] },
    { id: 'excl', title: '6. Exclusivity', text: 'Nordkant negotiates exclusively until 31 March 2027.', view: ['jh', 'fb', 'ma', 'tr'], edit: ['jh', 'ma'] }
  ];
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
    if (!DSA.verify(part.policySig, policyBytes(part), by[OWNER].dsa.publicKey)) return 'The list of rights is not signed by the owner.';
    if (h.signer !== OWNER && part.edit.indexOf(h.signer) === -1) return by[h.signer].name + ' is not allowed to change this part.';
    if (!DSA.verify(h.sig, await signedBytes(part, h.v, h.signer, h.ct, h.iv), by[h.signer].dsa.publicKey)) return 'The stored data does not match the signature. It was changed outside the rules.';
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
  say('ok', 'Jana Holm sealed 6 parts. Each part has its own key, wrapped once per permitted reader with ML-KEM-768, and carries her ML-DSA-65 signature. Making 5 key pairs took ' + keyMs + ' ms in your browser.');

  var avatar = function (pid, small) { var a = el('span', 'acc-av p' + by[pid].n + (small ? ' small' : ''), by[pid].initials); a.title = by[pid].name; return a; };

  async function save(part, text) {
    var p = by[me];
    if (p.outsider) { say('no', 'Without a key there is nothing to sign with. The change is not accepted.'); return; }
    var t = performance.now(), cand = await seal(part, text, me), ms = Math.round(performance.now() - t);
    if (me !== OWNER && part.edit.indexOf(me) === -1) {
      var valid = DSA.verify(cand.sig, await signedBytes(part, cand.v, me, cand.ct, cand.iv), p.dsa.publicKey);
      say('no', p.name + ' signed a change to “' + part.title + '”. The signature is ' + (valid ? 'genuine' : 'invalid') + ', but this key is not on the edit list of the part. Every reader rejects the change; the part stays at version ' + part.head.v + '.');
      return;
    }
    part.head = cand; part.backup = null;
    say('ok', p.name + ' changed “' + part.title + '”. New key, re-sealed for ' + part.view.length + ' readers, signed with ML-DSA-65 (' + cand.sig.length + ' bytes) in ' + ms + ' ms. Now version ' + cand.v + '.');
  }

  async function render() {
    // first impression: the same sealed document through three keys
    var simple = $('acc-simple');
    if (simple) {
      simple.textContent = '';
      var views = [['jh', 'Jana, managing director', 'Her own document'], ['ik', 'Ines, external auditor', 'Checks the standard clauses'], ['xx', 'Anyone else', 'Got the file by mistake or by theft']];
      for (var s3 = 0; s3 < views.length; s3++) {
        var card = el('div', 's-card'), top = el('div', 's-who'), tx = el('span'), paper = el('div', 's-doc'), n = 0;
        top.appendChild(avatar(views[s3][0])); tx.appendChild(el('strong', '', views[s3][1])); tx.appendChild(el('small', '', views[s3][2])); top.appendChild(tx);
        paper.appendChild(el('b', '', 'Mutual Non-Disclosure Agreement'));
        for (var k = 0; k < PARTS.length; k++) {
          var row = el('div'), txt = (await check(PARTS[k])) ? null : await open(PARTS[k], views[s3][0]);
          row.appendChild(el('i', '', PARTS[k].title));
          if (txt == null) row.appendChild(el('span', 'bar')); else { n++; row.appendChild(el('span', '', txt)); }
          paper.appendChild(row);
        }
        card.appendChild(top); card.appendChild(paper);
        card.appendChild(el('p', 's-sum' + (n ? '' : ' none'), n === PARTS.length ? 'Reads everything.' : n ? 'Reads ' + n + ' of ' + PARTS.length + ' parts. Price, penalty and deal stay sealed.' : 'Reads nothing. The file is useless to them.'));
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
    doc.appendChild(el('h3', 'acc-title', 'Mutual Non-Disclosure Agreement'));
    doc.appendChild(el('p', 'acc-sub', 'Nordkant Fittings GmbH and Albrecht Anlagenbau AG (both invented). Viewed as: ' + by[me].name + '.'));
    var readable = 0;
    for (var i = 0; i < PARTS.length; i++) {
      (function (part, problem, text) {
        var box = el('article', 'acc-part' + (problem ? ' bad' : text == null ? ' closed' : ' open'));
        var head = el('header'); head.appendChild(el('h4', '', part.title));
        var meta = el('div', 'acc-meta');
        var v = el('span', 'acc-list'); v.appendChild(el('em', '', 'View')); part.view.forEach(function (r) { v.appendChild(avatar(r, true)); }); meta.appendChild(v);
        var e = el('span', 'acc-list'); e.appendChild(el('em', '', 'Edit')); part.edit.forEach(function (r) { e.appendChild(avatar(r, true)); }); meta.appendChild(e);
        head.appendChild(meta); box.appendChild(head);
        var canEdit = !by[me].outsider && (me === OWNER || part.edit.indexOf(me) !== -1);
        if (problem) {
          box.appendChild(el('p', 'acc-alert', 'Rejected: ' + problem));
          var fix = el('button', 'quiet', 'Restore the signed version'); fix.type = 'button';
          fix.addEventListener('click', function () { part.head.ct = part.backup; part.backup = null; say('ok', 'The signed version of “' + part.title + '” is back. The signature matches again.'); render(); });
          box.appendChild(fix);
        } else if (editing === part.id) {
          var ta = el('textarea'); ta.value = text == null ? '' : text; ta.id = 'acc-edit-' + part.id; ta.setAttribute('aria-label', 'New text for ' + part.title);
          var row = el('div', 'row'), ok = el('button', '', 'Sign and save'), no = el('button', 'quiet', 'Cancel'); ok.type = no.type = 'button';
          ok.addEventListener('click', async function () { editing = null; await save(part, ta.value); render(); });
          no.addEventListener('click', function () { editing = null; render(); });
          row.appendChild(ok); row.appendChild(no); box.appendChild(ta); box.appendChild(row);
        } else {
          if (text == null) box.appendChild(el('p', 'acc-sealed', me === 'ik' && later && part.head.caps.ik ? 'Sealed. Access for this key ended on ' + EXPIRES + '.' : 'Sealed. This key does not open this part.'));
          else { readable++; box.appendChild(el('p', 'acc-text', text)); }
          var foot = el('footer');
          foot.appendChild(el('span', 'acc-sig', '✓ Signed by ' + by[part.head.signer].name + ' · ML-DSA-65 · version ' + part.head.v));
          var acts = el('span', 'acc-acts'), ed = el('button', canEdit ? '' : 'quiet', canEdit ? 'Edit' : 'Try to change it anyway'); ed.type = 'button';
          ed.addEventListener('click', function () { editing = part.id; render(); });
          var tam = el('button', 'quiet', 'Tamper with the stored data'); tam.type = 'button';
          tam.addEventListener('click', function () { part.backup = part.head.ct.slice(); part.head.ct[0] ^= 1; say('no', 'Someone changed one bit of the stored data of “' + part.title + '” without signing. Every reader notices: the ML-DSA signature no longer matches.'); render(); });
          acts.appendChild(ed); acts.appendChild(tam); foot.appendChild(acts); box.appendChild(foot);
        }
        doc.appendChild(box);
      })(PARTS[i], await check(PARTS[i]), await open(PARTS[i], me));
    }
    $('acc-count').textContent = by[me].name + ' can read ' + readable + ' of ' + PARTS.length + ' parts.';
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
            part[kind] = PEOPLE.filter(function (q) { return set.indexOf(q.id) !== -1; }).map(function (q) { return q.id; });
            if (kind === 'edit' && c.checked && part.view.indexOf(p.id) === -1) part.view = PEOPLE.filter(function (q) { return q.id === p.id || part.view.indexOf(q.id) !== -1; }).map(function (q) { return q.id; });
            if (kind === 'view' && !c.checked) part.edit = part.edit.filter(function (x) { return x !== p.id; });
            var text = await open(part, OWNER); signPolicy(part); part.head = await seal(part, text, OWNER);
            say('ok', 'Jana Holm ' + (c.checked ? 'gave ' + p.name + ' the right to ' : 'withdrew from ' + p.name + ' the right to ') + kind + ' “' + part.title + '”. She signed the new list of rights and sealed the part again with a new key. What was already read cannot be taken back.');
            render();
          });
          l.appendChild(c); l.appendChild(document.createTextNode(kind === 'view' ? ' V' : ' E')); td.appendChild(l);
        });
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
    $('acc-rights-note').textContent = me === OWNER ? 'You are acting as the owner: tick or untick a right. V is view, E is edit.' : 'Only the owner, Jana Holm, can change rights. Switch to her to try it. V is view, E is edit.';
    // log
    var list = $('acc-log'); list.textContent = '';
    log.forEach(function (x) { list.appendChild(el('li', x.kind, x.text)); });
  }
  $('acc-later').addEventListener('change', function (e) {
    later = e.target.checked;
    say(later ? 'no' : 'ok', later ? 'The date is now 1 April 2027. The auditor\'s access ended on ' + EXPIRES + '. In this browser demo the page applies the date; in production the service that releases keys does.' : 'Back to today. The auditor\'s access is valid until ' + EXPIRES + '.');
    render();
  });
  render();
})();
