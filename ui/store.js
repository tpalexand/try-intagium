// The store's own click handler populates #scraped before this view opens.
(() => {
  const byId = id => document.getElementById(id);
  const report = byId('store-report');
  if (!report || typeof HTMLDialogElement === 'undefined') return;

  const de = document.documentElement.lang === 'de';
  const label = (en, german) => de ? german : en;
  const shop = byId('shop');
  const run = byId('scrape');
  const tableBody = byId('scraped');
  const fields = Array.from(tableBody.closest('table').tHead.rows[0].cells, cell => cell.textContent);
  const note = byId('scrape-note');
  const reopen = byId('scrape-done');
  const dialog = document.createElement('dialog');
  dialog.id = 'scraper-dialog';
  dialog.setAttribute('aria-labelledby', 'scraper-title');
  dialog.setAttribute('aria-describedby', 'scraper-count scrape-note');
  dialog.innerHTML = `
    <div class="report-head">
      <div>
        <p id="scraper-count"></p>
        <h2 id="scraper-title">${label('Scraper results', 'Scraper-Ergebnisse')}</h2>
      </div>
      <button type="button" class="report-close" autofocus aria-label="${label('Close results', 'Ergebnisse schließen')}">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 4l12 12M4 16L16 4"/></svg>
      </button>
    </div>
    <div class="report-body">
      <div class="report-compare">
        <select aria-label="${label('Compare product', 'Produkt vergleichen')}"></select>
        <table aria-label="${label('Shop and scraper comparison', 'Vergleich von Shop und Scraper')}">
          <thead><tr>
            <th scope="col">${label('Field', 'Feld')}</th>
            <th scope="col">${label('With shop font', 'Mit Shopschrift')}</th>
            <th scope="col">${label('Scraper output', 'Scraper-Text')}</th>
          </tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <details>
        <summary>${label('All scraped data', 'Alle ausgelesenen Daten')}</summary>
      </details>
    </div>`;
  const content = dialog.querySelector('.report-body');
  const compare = dialog.querySelector('.report-compare');
  const select = compare.querySelector('select');
  const details = dialog.querySelector('details');
  content.prepend(note);
  details.append(report.querySelector('.col'));
  document.body.append(dialog);

  // The same text is rendered twice. Only the shop column uses the current shop font.
  function showProduct() {
    const row = tableBody.rows[select.selectedIndex];
    const body = compare.querySelector('tbody');
    body.replaceChildren();
    fields.slice(1).forEach((field, index) => {
      const tr = body.insertRow();
      const head = document.createElement('th');
      head.scope = 'row';
      head.textContent = field;
      tr.append(head);
      const value = row.cells[index + 1].textContent;
      tr.insertCell().textContent = value;
      tr.insertCell().textContent = value;
    });
  }

  function updateButton() {
    reopen.textContent = label('View results', 'Ergebnisse') + ' (' + tableBody.rows.length + ')';
  }

  function openReport() {
    updateButton();
    const count = tableBody.rows.length;
    const product = count === 1 ? label('product', 'Produkt') : label('products', 'Produkte');
    byId('scraper-count').textContent = count + ' ' + product + ' · ' + byId('stand').textContent;
    note.textContent = count
      ? label('Product names stay readable. The scraper picks up the substitute characters behind the prices, stock and delivery times.',
              'Produktnamen bleiben lesbar. Für Preise, Bestände und Lieferzeiten erhält der Scraper nur Ersatzzeichen.')
      : label('No products match. Clear the search or change the store filters, then run the scraper again.',
              'Keine Treffer. Leeren Sie die Suche oder ändern Sie die Filter und starten Sie den Scraper erneut.');
    compare.hidden = details.hidden = !count;
    details.open = false;
    select.replaceChildren();
    for (const row of tableBody.rows) {
      select.add(new Option(row.cells[0].textContent));
      // Reuse the localized table headers for the stacked mobile view.
      for (const cell of row.cells) cell.dataset.field = fields[cell.cellIndex];
    }
    if (count) {
      compare.style.setProperty('--vf', shop.style.getPropertyValue('--vf'));
      showProduct();
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  for (const button of [run, reopen]) {
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-controls', dialog.id);
    button.addEventListener('click', openReport);
  }
  select.addEventListener('change', showProduct);
  dialog.querySelector('.report-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
  window.addEventListener('hashchange', () => {
    if (dialog.open && location.hash !== '#results') dialog.close();
  });

  // Keep the action within reach while the shopper is browsing a long product list.
  if ('IntersectionObserver' in window) {
    const dock = run.cloneNode(true);
    dock.id = 'run-in-shop';
    dock.hidden = true;
    dock.setAttribute('aria-label', label('Run the scraper on displayed products', 'Scraper für angezeigte Produkte starten'));
    document.querySelector('.bar').append(dock);
    dock.addEventListener('click', () => run.click());
    const observer = new IntersectionObserver(() => {
      dock.hidden = byId('store').hidden || run.getBoundingClientRect().bottom > 0 || shop.getBoundingClientRect().bottom <= 0;
    });
    observer.observe(run);
    observer.observe(shop);
  }

  // A new delivery refreshes the original output. Changes to the visible
  // product list require a new run before the user can reopen those results.
  byId('reload').addEventListener('click', updateButton);
  byId('s-q').addEventListener('input', () => { reopen.hidden = true; });
  shop.addEventListener('change', event => {
    if (event.target.matches('.s-filter input, #s-sort')) reopen.hidden = true;
  });
})();
