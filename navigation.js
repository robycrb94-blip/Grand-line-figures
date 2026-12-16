
(() => {
  const $ = selector => document.querySelector(selector);
  const main = document.querySelector('main');
  const toggle = $('#menu-toggle');
  if (!main || !toggle) return;

  const makeView = (id, active = false) => {
    const section = document.createElement('section');
    section.id = `view-${id}`;
    section.className = `app-view${active ? ' active' : ''}`;
    return section;
  };

  const radarView = makeView('radar', true);
  const calculatorView = makeView('calculator');
  const archiveView = makeView('archive');
  const calendarView = makeView('calendar');
  const collectionView = makeView('collection');

  ['.hero', 'main > nav', '.filters', '#character-controls', '#status', '#feed', '.foot'].forEach(selector => {
    const element = $(selector);
    if (element) radarView.appendChild(element);
  });

  const calculator = $('#price-calculator');
  if (calculator) calculatorView.appendChild(calculator);
  else calculatorView.innerHTML = '<div class="coming-soon"><h2>Calcolatore non disponibile</h2><p>Ricarica la pagina per riprovare.</p></div>';

  archiveView.innerHTML = `
    <div class="section-heading">
      <p class="eyebrow">ONE PIECE FIGURE DATABASE</p>
      <h1>Archivio figure</h1>
      <p>Un catalogo in crescita di figure ufficiali e statue resin. Cerca un personaggio, esplora i produttori e aggiungi i pezzi alla tua collezione.</p>
    </div>
    <div id="catalog-app" class="catalog-shell">
      <div class="catalog-toolbar">
        <input id="catalog-search" type="search" placeholder="Cerca nome, personaggio o linea..." aria-label="Cerca nell'archivio">
        <select id="catalog-producer" aria-label="Filtra produttore">
          <option value="all">Tutti i produttori</option>
          <option>Bandai</option><option>Banpresto</option><option>MegaHouse</option><option>Figuarts</option><option>Jimei Palace</option><option>Altro</option>
        </select>
        <select id="catalog-kind" aria-label="Filtra tipologia">
          <option value="all">Ufficiali e resin</option><option value="Ufficiale">Ufficiali</option><option value="Resin">Resin / indipendenti</option>
        </select>
        <button id="catalog-add" type="button">＋ Aggiungi figure</button>
      </div>
      <div class="catalog-summary"><span id="catalog-count">Caricamento catalogo...</span><span id="catalog-source-note">Catalogo iniziale basato sulle segnalazioni del Radar: non è ancora un archivio storico completo. I dati mancanti non vengono inventati.</span></div>
      <div id="catalog-grid" class="catalog-grid"><div class="catalog-empty">Caricamento archivio...</div></div>
    </div>`;

  calendarView.innerHTML = `
    <div class="section-heading"><p class="eyebrow">COLLECTOR PLANNER</p><h1>Calendario uscite</h1><p>Uno spazio dedicato alle date di uscita e ai prossimi preordini.</p></div>
    <div class="coming-soon"><div class="coming-icon">📅</div><h2>Calendario in preparazione</h2><p>Lo attiveremo quando le date potranno essere organizzate con informazioni verificate.</p></div>`;

  collectionView.innerHTML = `
    <div class="section-heading"><p class="eyebrow">MY COLLECTION</p><h1>La mia collezione</h1><p>Le tue figure possedute e quelle che desideri acquistare. I dati restano salvati su questo dispositivo.</p></div>
    <div id="collection-app" class="catalog-shell">
      <div class="collection-tabs">
        <button type="button" class="collection-tab active" data-collection-tab="owned">Possedute <span id="owned-count">0</span></button>
        <button type="button" class="collection-tab" data-collection-tab="wishlist">Lista desideri <span id="wishlist-count">0</span></button>
      </div>
      <div id="collection-grid" class="catalog-grid"><div class="catalog-empty">La tua collezione è vuota. Apri l'Archivio e aggiungi le prime figure.</div></div>
      <p class="local-storage-note">Salvataggio locale: la collezione non viene sincronizzata con altri dispositivi e può andare persa cancellando i dati del browser.</p>
    </div>`;

  main.append(radarView, calculatorView, archiveView, calendarView, collectionView);

  const overlay = document.createElement('div');
  overlay.id = 'menu-overlay';
  document.body.appendChild(overlay);

  const drawer = document.createElement('aside');
  drawer.id = 'side-menu';
  drawer.setAttribute('aria-label', 'Menu principale');
  drawer.innerHTML = `
    <div class="drawer-heading"><div><div class="drawer-title">GRAND LINE FIGURES</div><span class="drawer-subtitle">ONE PIECE COLLECTOR RADAR</span></div><button class="drawer-close" id="drawer-close" type="button" aria-label="Chiudi menu">×</button></div>
    <div class="drawer-label">NAVIGAZIONE</div>
    <button class="drawer-link active" data-view="radar"><span class="drawer-icon">⌕</span><span>Radar</span></button>
    <button class="drawer-link" data-view="archive"><span class="drawer-icon">▤</span><span>Archivio figure</span></button>
    <button class="drawer-link" data-view="collection"><span class="drawer-icon">♜</span><span>La mia collezione</span></button>
    <button class="drawer-link" data-view="calculator"><span class="drawer-icon">€</span><span>Calcolatore</span></button>
    <button class="drawer-link" data-view="calendar"><span class="drawer-icon">▦</span><span>Calendario</span></button>
    <div class="drawer-footer">GRAND LINE FIGURES<br>Il tuo archivio per il mondo One Piece.</div>`;
  document.body.appendChild(drawer);

  const links = [...drawer.querySelectorAll('[data-view]')];

  function openMenu() {
    drawer.classList.add('open');
    overlay.classList.add('open');
    document.body.classList.add('menu-open');
    toggle.setAttribute('aria-expanded', 'true');
  }

  function closeMenu() {
    drawer.classList.remove('open');
    overlay.classList.remove('open');
    document.body.classList.remove('menu-open');
    toggle.setAttribute('aria-expanded', 'false');
  }

  function showView(name) {
    const views = {
      radar: radarView,
      archive: archiveView,
      collection: collectionView,
      calculator: calculatorView,
      calendar: calendarView
    };

    Object.entries(views).forEach(([key, element]) => {
      element.classList.toggle('active', key === name);
    });

    links.forEach(link => {
      const active = link.dataset.view === name;
      link.classList.toggle('active', active);
      link.setAttribute('aria-current', active ? 'page' : 'false');
    });

    closeMenu();
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (name === 'collection') window.dispatchEvent(new CustomEvent('glf:collection-open'));
    if (name === 'archive') window.dispatchEvent(new CustomEvent('glf:archive-open'));
  }

  toggle.addEventListener('click', openMenu);
  $('#drawer-close').addEventListener('click', closeMenu);
  overlay.addEventListener('click', closeMenu);
  links.forEach(link => link.addEventListener('click', () => showView(link.dataset.view)));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenu();
  });
})();
