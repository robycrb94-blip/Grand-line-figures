
(() => {
  'use strict';

  const $ = selector => document.querySelector(selector);
  const STORAGE_KEY = 'glf-personal-collection-v1';
  const MANUAL_KEY = 'glf-manual-catalog-v1';

  let catalog = [];
  let activeCollectionTab = 'owned';
  let catalogReady = false;

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));
  }

  function safeImage(url) {
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) return '';
      if (/search-btn\.png|search\.png|placeholder/i.test(parsed.pathname)) return '';
      return parsed.href;
    } catch {
      return '';
    }
  }

  function formatEuro(value) {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0
    }).format(value);
  }

  function validMarketValue(value) {
    const number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : null;
  }

  function readCollection() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');

      return {
        owned: Array.isArray(saved.owned) ? saved.owned : [],
        wishlist: Array.isArray(saved.wishlist) ? saved.wishlist : []
      };
    } catch {
      return {
        owned: [],
        wishlist: []
      };
    }
  }

  function saveCollection(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    updateCollectionCounts();
  }

  function normalizeItem(item, source = 'catalog') {
    return {
      id: String(item.id || `manual-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`),
      title: String(item.title || 'Figure senza nome'),
      character: String(item.character || ''),
      producer: String(item.producer || 'Altro'),
      line: String(item.line || ''),
      year: String(item.year || ''),
      kind: String(item.kind || 'Ufficiale'),
      image_url: safeImage(item.image_url || ''),
      url: String(item.url || ''),
      description: String(item.description || ''),
      market_value_eur: validMarketValue(item.market_value_eur),
      market_value_updated_at: String(item.market_value_updated_at || ''),
      market_value_source: String(item.market_value_source || ''),
      market_value_note: String(item.market_value_note || ''),
      source,
      manual: Boolean(item.manual)
    };
  }

  function getCollection() {
    return readCollection();
  }

  function isIn(list, id) {
    return list.some(item => item === id);
  }

  function setStatus(id, status) {
    const data = getCollection();

    data.owned = data.owned.filter(value => value !== id);
    data.wishlist = data.wishlist.filter(value => value !== id);

    if (status === 'owned') data.owned.push(id);
    if (status === 'wishlist') data.wishlist.push(id);

    saveCollection(data);
    renderCatalog();
    renderCollection();
  }

  function removeFromCollection(id) {
    const data = getCollection();

    data.owned = data.owned.filter(value => value !== id);
    data.wishlist = data.wishlist.filter(value => value !== id);

    saveCollection(data);
    renderCatalog();
    renderCollection();
  }

  function getCatalogStatus(item) {
    const data = getCollection();

    if (isIn(data.owned, item.id)) return 'owned';
    if (isIn(data.wishlist, item.id)) return 'wishlist';

    return '';
  }

  function getProducerFromFeed(item) {
    return typeof getManufacturer === 'function'
      ? getManufacturer(item)
      : 'Altro';
  }

  function getCharacterFromFeed(item) {
    return typeof getCharacter === 'function'
      ? getCharacter(item)
      : '';
  }

  function getLineFromFeed(item) {
    return typeof getLine === 'function'
      ? getLine(item)
      : '';
  }

  function getYearFromFeed(item) {
    const match = `${item.title || ''} ${item.description || ''}`.match(/20\d{2}/);
    return match ? match[0] : '';
  }

  function feedToCatalog(item) {
    return normalizeItem({
      id: `feed-${item.id}`,
      title: item.title,
      character: getCharacterFromFeed(item),
      producer: getProducerFromFeed(item),
      line: getLineFromFeed(item),
      year: getYearFromFeed(item),
      kind: item.kind || 'Ufficiale',
      image_url: item.image_url,
      url: item.url,
      description: item.description,
      market_value_eur: item.market_value_eur,
      market_value_updated_at: item.market_value_updated_at,
      market_value_source: item.market_value_source,
      market_value_note: item.market_value_note
    }, 'radar');
  }

  async function loadCatalog() {
    const grid = $('#catalog-grid');

    if (!grid) return;

    try {
      const [catalogResponse, feedResponse] = await Promise.all([
        fetch('./data/catalog.json?' + Date.now()),
        fetch('./data/feed.json?' + Date.now())
      ]);

      let curated = [];
      let feedItems = [];

      if (catalogResponse.ok) {
        const data = await catalogResponse.json();
        curated = Array.isArray(data.items) ? data.items : [];
      }

      if (feedResponse.ok) {
        const data = await feedResponse.json();
        feedItems = Array.isArray(data.items) ? data.items : [];
      }

      const combined = [
        ...curated.map(item => normalizeItem(item)),
        ...feedItems
          .filter(item => !['leak', 'rumor'].includes(item.type))
          .map(feedToCatalog)
      ];

      const unique = new Map();

      combined.forEach(item => {
        const key = item.url || `${item.title.toLowerCase()}-${item.producer}`;

        if (!unique.has(key)) {
          unique.set(key, item);
        } else {
          const existing = unique.get(key);

          if (!existing.market_value_eur && item.market_value_eur) {
            unique.set(key, {
              ...existing,
              market_value_eur: item.market_value_eur,
              market_value_updated_at: item.market_value_updated_at,
              market_value_source: item.market_value_source,
              market_value_note: item.market_value_note
            });
          }
        }
      });

      catalog = [...unique.values()];
      catalogReady = true;

      renderCatalog();
      renderCollection();

    } catch (error) {
      console.error('Errore caricamento catalogo:', error);

      catalog = [];
      catalogReady = true;

      grid.innerHTML = `
        <div class="catalog-empty">
          Non riesco a caricare il catalogo.
          Controlla la connessione e riprova.
        </div>
      `;

      updateCollectionCounts();
      renderCollectionSummary([]);
    }
  }

  function filteredCatalog() {
    const query = ($('#catalog-search')?.value || '')
      .trim()
      .toLowerCase();

    const producer = $('#catalog-producer')?.value || 'all';
    const kind = $('#catalog-kind')?.value || 'all';

    return catalog.filter(item => {
      const text = `
        ${item.title}
        ${item.character}
        ${item.producer}
        ${item.line}
      `.toLowerCase();

      if (query && !text.includes(query)) return false;
      if (producer !== 'all' && item.producer !== producer) return false;
      if (kind !== 'all' && item.kind !== kind) return false;

      return true;
    });
  }

  function cardHTML(item, collectionMode = false) {
    const image = item.image_url ? `
      <img
        src="${escapeHTML(item.image_url)}"
        alt="${escapeHTML(item.title)}"
        loading="lazy"
        onerror="this.style.display='none';this.nextElementSibling.hidden=false"
      >
    ` : '';

    if (collectionMode) {
      const value = item.market_value_eur
        ? `<strong class="collection-market-value">${formatEuro(item.market_value_eur)}</strong>`
        : '<strong class="collection-market-missing">Valore non disponibile</strong>';

      return `
        <article class="catalog-card collection-card">
          <div class="catalog-image">
            ${image}
            <div class="catalog-no-image" ${item.image_url ? 'hidden' : ''}>
              IMMAGINE NON DISPONIBILE
            </div>
          </div>

          <div class="collection-card-body">
            <h3>${escapeHTML(item.title)}</h3>
            ${value}

            <button
              type="button"
              class="catalog-remove"
              data-remove="${escapeHTML(item.id)}"
            >
              RIMUOVI
            </button>
          </div>
        </article>
      `;
    }

    const status = getCatalogStatus(item);

    const statusLabel =
      status === 'owned'
        ? 'GIÀ POSSEDUTA'
        : status === 'wishlist'
          ? 'IN LISTA DESIDERI'
          : '';

    return `
      <article class="catalog-card">
        <div class="catalog-image">
          ${image}

          <div class="catalog-no-image" ${item.image_url ? 'hidden' : ''}>
            ANTEPRIMA NON DISPONIBILE
          </div>
        </div>

        <div class="catalog-card-body">
          <div class="catalog-tags">
            <span>${escapeHTML(item.producer)}</span>
            <span>${escapeHTML(item.kind)}</span>
          </div>

          <h3>${escapeHTML(item.title)}</h3>

          <p class="catalog-character">
            ${escapeHTML(item.character || 'Personaggio non identificato')}
          </p>

          <p class="catalog-line">
            ${escapeHTML(item.line || 'Linea non specificata')}
            ${item.year ? ' · ' + escapeHTML(item.year) : ''}
          </p>

          ${statusLabel ? `<div class="catalog-state">${statusLabel}</div>` : ''}

          <button
            type="button"
            class="catalog-details"
            data-catalog-details="${escapeHTML(item.id)}"
          >
            VEDI SCHEDA
          </button>

          <div class="catalog-actions">
            <button
              type="button"
              data-set-owned="${escapeHTML(item.id)}"
            >
              ${status === 'owned' ? '✓ Posseduta' : '＋ Posseduta'}
            </button>

            <button
              type="button"
              data-set-wishlist="${escapeHTML(item.id)}"
            >
              ${status === 'wishlist' ? '✓ Desiderata' : '♡ Desideri'}
            </button>
          </div>
        </div>
      </article>
    `;
  }

  function bindCardActions(root) {
    root.querySelectorAll('[data-set-owned]').forEach(button => {
      button.addEventListener('click', () => {
        setStatus(button.dataset.setOwned, 'owned');
      });
    });

    root.querySelectorAll('[data-set-wishlist]').forEach(button => {
      button.addEventListener('click', () => {
        setStatus(button.dataset.setWishlist, 'wishlist');
      });
    });

    root.querySelectorAll('[data-remove]').forEach(button => {
      button.addEventListener('click', () => {
        removeFromCollection(button.dataset.remove);
      });
    });

    root.querySelectorAll('[data-catalog-details]').forEach(button => {
      button.addEventListener('click', () => {
        openCatalogDetails(button.dataset.catalogDetails);
      });
    });
  }

  function renderCatalog() {
    const grid = $('#catalog-grid');

    if (!grid) return;

    const items = filteredCatalog();
    const count = $('#catalog-count');

    if (count) {
      count.textContent = `${items.length} figure nel catalogo`;
    }

    if (!items.length) {
      grid.innerHTML = `
        <div class="catalog-empty">
          Nessuna figure trovata con questi filtri.
        </div>
      `;
      return;
    }

    grid.innerHTML = items.map(item => cardHTML(item)).join('');
    bindCardActions(grid);
  }

  function updateCollectionCounts() {
    const data = getCollection();

    if ($('#owned-count')) {
      $('#owned-count').textContent = data.owned.length;
    }

    if ($('#wishlist-count')) {
      $('#wishlist-count').textContent = data.wishlist.length;
    }
  }

  function renderCollectionSummary(items) {
    const grid = $('#collection-grid');
    const shell = $('#collection-app');

    if (!grid || !shell) return;

    let panel = $('#collection-value-summary');

    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'collection-value-summary';
      panel.className = 'collection-value-summary';
      shell.insertBefore(panel, grid);
    }

    if (activeCollectionTab !== 'owned') {
      panel.hidden = true;
      return;
    }

    panel.hidden = false;

    const known = items.filter(item => item.market_value_eur !== null);
    const total = known.reduce((sum, item) => sum + item.market_value_eur, 0);
    const missing = items.length - known.length;

    panel.innerHTML = `
      <span class="collection-total-label">
        VALORE DI MERCATO STIMATO
      </span>

      <strong class="collection-total-value">
        ${known.length ? formatEuro(total) : 'In aggiornamento'}
      </strong>

      <span class="collection-total-note">
        ${known.length} figure con stima
        ${missing ? ` · ${missing} senza quotazione verificata` : ''}
      </span>

      <span class="collection-total-disclaimer">
        Stima indicativa dell'usato in buone condizioni;
        non è una valutazione di vendita garantita.
      </span>
    `;
  }

  function renderCollection() {
    const grid = $('#collection-grid');

    if (!grid) return;

    const data = getCollection();

    updateCollectionCounts();

    const ids = activeCollectionTab === 'owned'
      ? data.owned
      : data.wishlist;

    const items = ids
      .map(id => catalog.find(item => item.id === id))
      .filter(Boolean);

    if (!catalogReady) {
      grid.innerHTML = `
        <div class="catalog-empty">
          Caricamento collezione...
        </div>
      `;
      return;
    }

    renderCollectionSummary(items);

    if (!items.length) {
      grid.innerHTML = activeCollectionTab === 'owned'
        ? `
          <div class="catalog-empty">
            Non hai ancora aggiunto figure possedute.
            Vai nell'Archivio e premi "Posseduta".
          </div>
        `
        : `
          <div class="catalog-empty">
            La lista desideri è vuota.
            Nell'Archivio premi "Desideri" sulle figure
            che vuoi acquistare.
          </div>
        `;

      return;
    }

    grid.innerHTML = items
      .map(item => cardHTML(item, true))
      .join('');

    bindCardActions(grid);
  }

  function openCatalogDetails(id) {
    const item = catalog.find(entry => entry.id === id);

    if (!item) return;

    $('#catalog-modal')?.remove();

    const modal = document.createElement('div');
    modal.id = 'catalog-modal';
    modal.className = 'catalog-modal';

    const marketValue = item.market_value_eur
      ? `
        <div>
          <small>Valore di mercato stimato</small>
          <b>${formatEuro(item.market_value_eur)}</b>
        </div>
      `
      : `
        <div>
          <small>Valore di mercato stimato</small>
          <b>Non ancora disponibile</b>
        </div>
      `;

    modal.innerHTML = `
      <div class="catalog-modal-panel">
        <button type="button" class="catalog-modal-close">
          CHIUDI ✕
        </button>

        <p class="eyebrow">
          GRAND LINE FIGURES · ARCHIVIO
        </p>

        <h2>${escapeHTML(item.title)}</h2>

        ${item.image_url
          ? `
            <img
              class="catalog-modal-image"
              src="${escapeHTML(item.image_url)}"
              alt="${escapeHTML(item.title)}"
            >
          `
          : `
            <div class="catalog-no-image">
              ANTEPRIMA NON DISPONIBILE
            </div>
          `
        }

        <div class="catalog-detail-grid">
          <div>
            <small>Personaggio</small>
            <b>${escapeHTML(item.character || 'Non disponibile')}</b>
          </div>

          <div>
            <small>Produttore</small>
            <b>${escapeHTML(item.producer)}</b>
          </div>

          <div>
            <small>Linea</small>
            <b>${escapeHTML(item.line || 'Non disponibile')}</b>
          </div>

          <div>
            <small>Anno</small>
            <b>${escapeHTML(item.year || 'Non disponibile')}</b>
          </div>

          <div>
            <small>Tipologia</small>
            <b>${escapeHTML(item.kind)}</b>
          </div>

          ${marketValue}
        </div>

        ${item.market_value_note
          ? `<p class="catalog-description">${escapeHTML(item.market_value_note)}</p>`
          : ''
        }

        <p class="catalog-description">
          ${escapeHTML(item.description || 'Nessuna descrizione disponibile.')}
        </p>

        <div class="catalog-actions">
          <button type="button" id="modal-owned">
            ＋ Posseduta
          </button>

          <button type="button" id="modal-wishlist">
            ♡ Desideri
          </button>
        </div>

        ${item.url
          ? `
            <a
              class="catalog-source"
              href="${escapeHTML(item.url)}"
              target="_blank"
              rel="noopener"
            >
              APRI FONTE ORIGINALE ↗
            </a>
          `
          : ''
        }

        ${item.market_value_source
          ? `
            <a
              class="catalog-source"
              href="${escapeHTML(item.market_value_source)}"
              target="_blank"
              rel="noopener"
            >
              FONTE DELLA QUOTAZIONE ↗
            </a>
          `
          : ''
        }
      </div>
    `;

    document.body.appendChild(modal);

    modal.querySelector('.catalog-modal-close').onclick = () => {
      modal.remove();
    };

    modal.addEventListener('click', event => {
      if (event.target === modal) modal.remove();
    });

    modal.querySelector('#modal-owned').onclick = () => {
      setStatus(item.id, 'owned');
      modal.remove();
    };

    modal.querySelector('#modal-wishlist').onclick = () => {
      setStatus(item.id, 'wishlist');
      modal.remove();
    };
  }

  function openAddForm() {
    $('#catalog-add-modal')?.remove();

    const modal = document.createElement('div');
    modal.id = 'catalog-add-modal';
    modal.className = 'catalog-modal';

    modal.innerHTML = `
      <form class="catalog-modal-panel" id="catalog-manual-form">
        <button type="button" class="catalog-modal-close">
          CHIUDI ✕
        </button>

        <p class="eyebrow">INSERIMENTO PERSONALE</p>
        <h2>Aggiungi una figure</h2>

        <p class="catalog-description">
          Questa voce sarà identificata come inserimento manuale
          e non come dato verificato da una fonte.
        </p>

        <label>
          Nome della figure *
          <input
            name="title"
            required
            maxlength="180"
            placeholder="Es. Portrait.Of.Pirates Luffy"
          >
        </label>

        <label>
          Personaggio
          <input
            name="character"
            maxlength="80"
            placeholder="Es. Luffy"
          >
        </label>

        <label>
          Produttore
          <select name="producer">
            <option>Altro</option>
            <option>Bandai</option>
            <option>Banpresto</option>
            <option>MegaHouse</option>
            <option>Figuarts</option>
            <option>Jimei Palace</option>
          </select>
        </label>

        <label>
          Linea
          <input
            name="line"
            maxlength="100"
            placeholder="Es. Portrait.Of.Pirates"
          >
        </label>

        <label>
          Anno
          <input
            name="year"
            inputmode="numeric"
            maxlength="4"
            placeholder="Es. 2024"
          >
        </label>

        <label>
          Tipologia
          <select name="kind">
            <option>Ufficiale</option>
            <option>Resin</option>
          </select>
        </label>

        <label>
          Link immagine (facoltativo)
          <input
            name="image_url"
            type="url"
            placeholder="https://..."
          >
        </label>

        <label>
          Link fonte (facoltativo)
          <input
            name="url"
            type="url"
            placeholder="https://..."
          >
        </label>

        <label>
          Note
          <input
            name="description"
            maxlength="500"
            placeholder="Edizione, scala, dettagli..."
          >
        </label>

        <button type="submit" class="catalog-submit">
          SALVA NEL CATALOGO
        </button>
      </form>
    `;

    document.body.appendChild(modal);

    modal.querySelector('.catalog-modal-close').onclick = () => {
      modal.remove();
    };

    modal.addEventListener('click', event => {
      if (event.target === modal) modal.remove();
    });

    modal.querySelector('form').addEventListener('submit', event => {
      event.preventDefault();

      const form = new FormData(event.currentTarget);

      const item = normalizeItem({
        id: `manual-${Date.now()}`,
        title: form.get('title'),
        character: form.get('character'),
        producer: form.get('producer'),
        line: form.get('line'),
        year: form.get('year'),
        kind: form.get('kind'),
        image_url: form.get('image_url'),
        url: form.get('url'),
        description: form.get('description'),
        manual: true
      }, 'manual');

      catalog.unshift(item);
      saveManualItems();

      modal.remove();
      renderCatalog();

      alert(
        'Figure aggiunta al catalogo su questo dispositivo. ' +
        'La stima di mercato sarà mostrata quando sarà verificata.'
      );
    });
  }

  function saveManualItems() {
    localStorage.setItem(
      MANUAL_KEY,
      JSON.stringify(catalog.filter(item => item.manual))
    );
  }

  function loadManualItems() {
    try {
      const saved = JSON.parse(localStorage.getItem(MANUAL_KEY) || '[]');

      return Array.isArray(saved)
        ? saved.map(item => normalizeItem({
            ...item,
            manual: true
          }, 'manual'))
        : [];
    } catch {
      return [];
    }
  }

  function setup() {
    $('#catalog-search')?.addEventListener('input', renderCatalog);
    $('#catalog-producer')?.addEventListener('change', renderCatalog);
    $('#catalog-kind')?.addEventListener('change', renderCatalog);
    $('#catalog-add')?.addEventListener('click', openAddForm);

    document.querySelectorAll('[data-collection-tab]').forEach(button => {
      button.addEventListener('click', () => {
        activeCollectionTab = button.dataset.collectionTab;

        document.querySelectorAll('[data-collection-tab]').forEach(tab => {
          tab.classList.toggle('active', tab === button);
        });

        renderCollection();
      });
    });

    window.addEventListener('glf:collection-open', renderCollection);
    window.addEventListener('glf:archive-open', renderCatalog);

    loadCatalog().then(() => {
      const manualItems = loadManualItems();
      const known = new Set(catalog.map(item => item.id));

      manualItems.forEach(item => {
        if (!known.has(item.id)) {
          catalog.unshift(item);
        }
      });

      renderCatalog();
      renderCollection();
    });
  }

  function installCollectionStyles() {
    if ($('#glf-collection-market-styles')) return;

    const style = document.createElement('style');
    style.id = 'glf-collection-market-styles';

    style.textContent = `
      .collection-value-summary {
        margin: 0 0 20px;
        padding: 20px;
        background: #191b20;
        border: 1px solid #713039;
        border-radius: 13px;
        display: flex;
        flex-direction: column;
        gap: 7px;
      }

      .collection-total-label {
        font-size: 10px;
        font-weight: 900;
        letter-spacing: 1.6px;
        color: #ff818b;
      }

      .collection-total-value {
        font-size: clamp(28px, 8vw, 40px);
        font-weight: 900;
        color: #fff;
        font-variant-numeric: tabular-nums;
      }

      .collection-total-note,
      .collection-total-disclaimer {
        font-size: 11px;
        color: #aeb1ba;
        line-height: 1.5;
      }

      .collection-card .catalog-image {
        height: 220px;
      }

      .collection-card-body {
        padding: 12px;
        display: flex;
        flex-direction: column;
        gap: 9px;
      }

      .collection-card-body h3 {
        margin: 0;
        color: #fff;
        font-size: 13px;
        line-height: 1.4;
      }

      .collection-market-value {
        font-size: 17px;
        color: #ff818b;
        font-variant-numeric: tabular-nums;
      }

      .collection-market-missing {
        font-size: 12px;
        color: #aeb1ba;
        font-weight: 600;
      }

      .collection-card .catalog-remove {
        margin-top: 0;
      }

      @media (max-width: 600px) {
        .collection-card .catalog-image {
          height: 165px;
        }

        .collection-card-body {
          padding: 9px;
        }

        .collection-card-body h3 {
          font-size: 11px;
        }

        .collection-market-value {
          font-size: 15px;
        }
      }
    `;

    document.head.appendChild(style);
  }

  installCollectionStyles();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setup);
  } else {
    setup();
  }
})();
