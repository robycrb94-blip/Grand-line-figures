
(() => {
  const $ = selector => document.querySelector(selector);

  const main = document.querySelector('main');
  const header = document.querySelector('header');
  const toggle = $('#menu-toggle');

  if (!main || !header || !toggle) return;

  // Crea le quattro sezioni principali
  const radarView = document.createElement('section');
  radarView.id = 'view-radar';
  radarView.className = 'app-view active';

  const calculatorView = document.createElement('section');
  calculatorView.id = 'view-calculator';
  calculatorView.className = 'app-view';

  const calendarView = document.createElement('section');
  calendarView.id = 'view-calendar';
  calendarView.className = 'app-view';

  const collectionView = document.createElement('section');
  collectionView.id = 'view-collection';
  collectionView.className = 'app-view';

  // Sposta gli elementi esistenti senza ricrearli
  const radarElements = [
    '.hero',
    'main > nav',
    '.filters',
    '#character-controls',
    '#status',
    '#feed',
    '.foot'
  ];

  radarElements.forEach(selector => {
    const element = $(selector);
    if (element) radarView.appendChild(element);
  });

  // Sposta il calcolatore nella sua pagina indipendente
  const calculator = $('#price-calculator');

  if (calculator) {
    calculatorView.appendChild(calculator);
  } else {
    calculatorView.innerHTML = `
      <div class="coming-soon">
        <h2>Calcolatore non disponibile</h2>
        <p>Ricarica la pagina per riprovare.</p>
      </div>
    `;
  }

  // Calendario: sezione predisposta, senza dati inventati
  calendarView.innerHTML = `
    <div class="section-heading">
      <p class="eyebrow">COLLECTOR PLANNER</p>
      <h1>Calendario uscite</h1>
      <p>Uno spazio dedicato alle date di uscita e ai prossimi preordini.</p>
    </div>

    <div class="coming-soon">
      <div class="coming-icon">📅</div>
      <h2>Calendario in preparazione</h2>
      <p>
        La sezione sarà attivata quando potremo organizzare
        le date delle figure con informazioni verificate.
      </p>
    </div>
  `;

  // Collezione: sezione predisposta
  collectionView.innerHTML = `
    <div class="section-heading">
      <p class="eyebrow">MY COLLECTION</p>
      <h1>La mia collezione</h1>
      <p>Il tuo spazio personale per catalogare le figure One Piece.</p>
    </div>

    <div class="coming-soon">
      <div class="coming-icon">🏴‍☠️</div>
      <h2>Collezione in preparazione</h2>
      <p>
        Qui potrai organizzare le tue figure, segnare quelle possedute
        e tenere traccia di quelle che desideri acquistare.
      </p>
    </div>
  `;

  // Inserisce le sezioni nella pagina
  main.appendChild(radarView);
  main.appendChild(calculatorView);
  main.appendChild(calendarView);
  main.appendChild(collectionView);

  // Overlay
  const overlay = document.createElement('div');
  overlay.id = 'menu-overlay';
  document.body.appendChild(overlay);

  // Menu laterale
  const drawer = document.createElement('aside');
  drawer.id = 'side-menu';
  drawer.setAttribute('aria-label', 'Menu principale');

  drawer.innerHTML = `
    <div class="drawer-heading">
      <div>
        <div class="drawer-title">GRAND LINE FIGURES</div>
        <span class="drawer-subtitle">ONE PIECE COLLECTOR RADAR</span>
      </div>
      <button class="drawer-close" id="drawer-close"
        type="button" aria-label="Chiudi menu">×</button>
    </div>

    <div class="drawer-label">NAVIGAZIONE</div>

    <button class="drawer-link active" data-view="radar">
      <span class="drawer-icon">⌕</span>
      <span>Radar</span>
    </button>

    <button class="drawer-link" data-view="calculator">
      <span class="drawer-icon">€</span>
      <span>Calcolatore</span>
    </button>

    <button class="drawer-link" data-view="calendar">
      <span class="drawer-icon">▦</span>
      <span>Calendario</span>
    </button>

    <button class="drawer-link" data-view="collection">
      <span class="drawer-icon">♜</span>
      <span>Collezione</span>
    </button>

    <div class="drawer-footer">
      GRAND LINE FIGURES<br>
      Il tuo radar per il mondo One Piece.
    </div>
  `;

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
      calculator: calculatorView,
      calendar: calendarView,
      collection: collectionView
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
  }

  toggle.addEventListener('click', openMenu);

  $('#drawer-close').addEventListener('click', closeMenu);
  overlay.addEventListener('click', closeMenu);

  links.forEach(link => {
    link.addEventListener('click', () => {
      showView(link.dataset.view);
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMenu();
  });
})();
