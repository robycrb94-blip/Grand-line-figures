
const $ = s => document.querySelector(s);

let all = [];
let tab = 'news';
let archiveStatus = 'Caricamento archivio…';
let selectedCharacter = '';
let manualFx = false;

let favorites = new Set(
  JSON.parse(localStorage.getItem('glf-favs') || '[]')
);

// PERSONAGGI
const CHARACTERS = [
  { name: 'Luffy', patterns: [/luffy/i, /ルフィ/, /モンキー・?D・?ルフィ/i] },
  { name: 'Zoro', patterns: [/zoro/i, /ゾロ/, /ロロノア・?ゾロ/] },
  { name: 'Nami', patterns: [/\bnami\b/i, /ナミ/] },
  { name: 'Usopp', patterns: [/usopp/i, /ウソップ/] },
  { name: 'Sanji', patterns: [/sanji/i, /サンジ/] },
  { name: 'Chopper', patterns: [/chopper/i, /チョッパー/] },
  { name: 'Robin', patterns: [/robin/i, /ニコ・?ロビン/, /ロビン/] },
  { name: 'Franky', patterns: [/franky/i, /フランキー/] },
  { name: 'Brook', patterns: [/brook/i, /ブルック/] },
  { name: 'Jinbe', patterns: [/jinbe/i, /ジンベエ/] },
  { name: 'Shanks', patterns: [/shanks/i, /シャンクス/] },
  { name: 'Ace', patterns: [/portgas[\s.-]*d[\s.-]*ace/i, /ポートガス・?D・?エース/] },
  { name: 'Sabo', patterns: [/\bsabo\b/i, /サボ/] },
  { name: 'Law', patterns: [/trafalgar[\s.-]*law/i, /トラファルガー・?ロー/, /ロー/] },
  { name: 'Kid', patterns: [/eustass[\s.-]*kid/i, /ユースタス・?キッド/, /キッド/] },
  { name: 'Blackbeard', patterns: [/blackbeard/i, /黒ひげ/, /マーシャル・?D・?ティーチ/] },
  { name: 'Whitebeard', patterns: [/whitebeard/i, /白ひげ/, /エドワード・?ニューゲート/] },
  { name: 'Vivi', patterns: [/\bvivi\b/i, /ビビ/, /ネフェルタリ・?ビビ/] },
  { name: 'Koby', patterns: [/\bkoby\b/i, /コビー/] },
  { name: 'Loki', patterns: [/\bloki\b/i, /ロキ/] },
  { name: 'Buggy', patterns: [/\bbuggy\b/i, /バギー/] },
  { name: 'Mihawk', patterns: [/mihawk/i, /ミホーク/] },
  { name: 'Hancock', patterns: [/hancock/i, /ハンコック/, /ボア・?ハンコック/] },
  { name: 'Yamato', patterns: [/\byamato\b/i, /ヤマト/] },
  { name: 'Garp', patterns: [/\bgarp\b/i, /ガープ/] },
  { name: 'Akainu', patterns: [/akainu/i, /赤犬/, /サカズキ/] },
  { name: 'Aokiji', patterns: [/aokiji/i, /青キジ/, /クザン/] },
  { name: 'Kizaru', patterns: [/kizaru/i, /黄猿/, /ボルサリーノ/] },
  { name: 'Vegapunk', patterns: [/vegapunk/i, /ベガパンク/] },
  { name: 'Perona', patterns: [/perona/i, /ペローナ/] },
  { name: 'Enel', patterns: [/\benel\b/i, /エネル/] },
  { name: 'Doflamingo', patterns: [/doflamingo/i, /ドフラミンゴ/] },
  { name: 'Crocodile', patterns: [/crocodile/i, /クロコダイル/] },
  { name: 'Katakuri', patterns: [/katakuri/i, /カタクリ/] },
  { name: 'Reiju', patterns: [/reiju/i, /レイジュ/] },
  { name: 'Rebecca', patterns: [/rebecca/i, /レベッカ/] },
  { name: 'Shirahoshi', patterns: [/shirahoshi/i, /しらほし/] },
  { name: 'Carrot', patterns: [/\bcarrot\b/i, /キャロット/] },
  { name: 'Ulti', patterns: [/\bulti\b/i, /うるティ/] },
  { name: 'King', patterns: [/king the wildfire/i, /キング/] },
  { name: 'Queen', patterns: [/queen the plague/i, /クイーン/] },
  { name: 'Kaido', patterns: [/kaido/i, /カイドウ/] },
  { name: 'Big Mom', patterns: [/big mom/i, /ビッグ・?マム/] },
  { name: 'Roger', patterns: [/gol[\s.-]*d[\s.-]*roger/i, /ゴール・?D・?ロジャー/, /ロジャー/] },
  { name: 'Oden', patterns: [/kozuki[\s.-]*oden/i, /光月おでん/, /おでん/] },
  { name: 'Killer', patterns: [/\bkiller\b/i, /キラー/] },
  { name: 'Tashigi', patterns: [/tashigi/i, /たしぎ/] },
  { name: 'Smoker', patterns: [/\bsmoker\b/i, /スモーカー/] }
];

function getText(item) {
  return [
    item.title || '',
    item.description || '',
    item.source || ''
  ].join(' ');
}

function getCharacter(item) {
  const text = getText(item);

  for (const character of CHARACTERS) {
    if (character.patterns.some(pattern => pattern.test(text))) {
      return character.name;
    }
  }

  return '';
}

// PRODUTTORI
function getManufacturer(item) {
  const text = getText(item).toLowerCase();

  if (/s\.?\s*h\.?\s*figuarts|figuarts|フィギュアーツ/.test(text)) {
    return 'Figuarts';
  }

  if (/banpresto|バンプレスト|バンプレくじ|バンプレ/.test(text)) {
    return 'Banpresto';
  }

  if (/megahouse|mega\s*house|メガハウス|portrait[\s.]*of[\s.]*pirates|p\.?\s*o\.?\s*p\.?/.test(text)) {
    return 'MegaHouse';
  }

  if (/\bbandai\b|bandai spirits|バンダイ/.test(text)) {
    return 'Bandai';
  }

  return 'Altro';
}

// LINEA DELLA FIGURE
function getLine(item) {
  const text = getText(item).toLowerCase();

  const lines = [
    [/portrait[\s.]*of[\s.]*pirates|\bp\.?\s*o\.?\s*p\.?\b/, 'Portrait.Of.Pirates'],
    [/s\.?\s*h\.?\s*figuarts/, 'S.H.Figuarts'],
    [/figuarts zero/, 'Figuarts ZERO'],
    [/variable action heroes/, 'Variable Action Heroes'],
    [/world collectable figure|\bwcf\b/, 'World Collectable Figure'],
    [/look[\s-]*up|るかっぷ/, 'Look Up'],
    [/grandista/, 'Grandista'],
    [/king of artist/, 'King of Artist'],
    [/\bdxf\b/, 'DXF'],
    [/ichiban kuji|一番くじ/, 'Ichiban Kuji'],
    [/the grandline series|grandline series/, 'The Grandline Series']
  ];

  for (const [pattern, name] of lines) {
    if (pattern.test(text)) return name;
  }

  return 'Non identificata';
}

// DATA DI USCITA
function getRelease(item) {
  const text = getText(item);

  let match = text.match(/(20\d{2})年\s*(\d{1,2})月\s*(上旬|中旬|下旬)?/);

  if (match) {
    return `${match[2]}/${match[1]}${match[3] ? ' · ' + match[3] : ''}`;
  }

  match = text.match(/\b(20\d{2})[-/](\d{1,2})\b/);

  if (match) {
    return `${match[2]}/${match[1]}`;
  }

  return 'Non disponibile dalla fonte';
}

// IMMAGINI
function validImage(url) {
  try {
    const u = new URL(url);

    if (!['http:', 'https:'].includes(u.protocol)) return false;

    if (/search-btn\.png|search\.png|placeholder/i.test(u.pathname)) {
      return false;
    }

    return true;
  } catch {
    return false;
  }
}

// FUNZIONI DI SUPPORTO
function label(t) {
  return ({
    official: 'UFFICIALE',
    preorder: 'PREORDINE',
    reprint: 'RISTAMPA',
    release: 'USCITA',
    leak: 'LEAK',
    rumor: 'RUMOR'
  })[t] || 'SEGNALAZIONE';
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function safeUrl(u) {
  try {
    const x = new URL(u);

    return ['http:', 'https:'].includes(x.protocol)
      ? esc(x.href)
      : '#';
  } catch {
    return '#';
  }
}

// RICERCA E ARCHIVIO PERSONAGGI
function createCharacterControls() {
  if ($('#character-controls')) return;

  const section = document.createElement('section');
  section.id = 'character-controls';

  section.style.cssText = `
    display:grid;
    grid-template-columns:1fr;
    gap:10px;
    margin:12px 0;
  `;

  section.innerHTML = `
    <input
      id="character-search"
      type="search"
      placeholder="Cerca per personaggio..."
      aria-label="Cerca per personaggio"
    >

    <select id="character-archive" aria-label="Archivio personaggi">
      <option value="">Archivio personaggi: tutti</option>
    </select>

    <div id="character-count" style="
      color:#aaa;
      font-size:12px;
      padding:0 3px;
    ">Archivio personaggi</div>
  `;

  const filters = document.querySelector('.filters');

  if (filters) {
    filters.insertAdjacentElement('afterend', section);
  }

  $('#character-search').addEventListener('input', () => {
    selectedCharacter = '';
    $('#character-archive').value = '';
    render();
  });

  $('#character-archive').addEventListener('change', e => {
    selectedCharacter = e.target.value;
    $('#character-search').value = '';
    render();
  });
}

function updateCharacterArchive() {
  const select = $('#character-archive');

  if (!select) return;

  const current = select.value;

  const names = [...new Set(
    all.map(getCharacter).filter(Boolean)
  )].sort((a, b) => a.localeCompare(b, 'it'));

  select.innerHTML =
    '<option value="">Archivio personaggi: tutti</option>' +
    names.map(name =>
      `<option value="${esc(name)}">${esc(name)}</option>`
    ).join('');

  if (names.includes(current)) {
    select.value = current;
  }
}

// SCHEDA DETTAGLI
function createDetailsModal() {
  if ($('#figure-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'figure-modal';

  modal.style.cssText = `
    display:none;
    position:fixed;
    inset:0;
    z-index:9999;
    background:rgba(0,0,0,.88);
    padding:18px;
    overflow-y:auto;
    box-sizing:border-box;
  `;

  modal.innerHTML = `
    <div id="figure-modal-content" style="
      max-width:600px;
      margin:20px auto;
      background:#191a1f;
      color:#fff;
      border:1px solid #383941;
      border-radius:14px;
      padding:18px;
      box-sizing:border-box;
    ">
      <button id="figure-modal-close" style="
        float:right;
        background:#a51e2b;
        color:white;
        border:0;
        border-radius:8px;
        padding:9px 13px;
        font-weight:bold;
      ">CHIUDI ✕</button>

      <div id="figure-modal-body" style="padding-top:35px"></div>
    </div>
  `;

  document.body.appendChild(modal);

  $('#figure-modal-close').onclick = closeDetails;

  modal.addEventListener('click', e => {
    if (e.target === modal) closeDetails();
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDetails();
  });
}

function closeDetails() {
  const modal = $('#figure-modal');

  if (modal) modal.style.display = 'none';
}

function detailField(name, value) {
  return `
    <div style="
      background:#24252b;
      padding:11px;
      border-radius:9px;
      min-width:0;
    ">
      <div style="
        color:#999;
        font-size:11px;
        margin-bottom:6px;
      ">${esc(name)}</div>

      <div style="
        font-size:13px;
        font-weight:bold;
        overflow-wrap:anywhere;
      ">${esc(value)}</div>
    </div>
  `;
}

function openDetails(index) {
  const item = all[index];

  if (!item) return;

  createDetailsModal();

  const character = getCharacter(item) || 'Non identificato';
  const producer = getManufacturer(item);
  const line = getLine(item);
  const release = getRelease(item);

  const image = validImage(item.image_url)
    ? `<img src="${safeUrl(item.image_url)}" alt="${esc(item.title)}" style="
        display:block;
        width:100%;
        max-height:360px;
        object-fit:contain;
        border-radius:10px;
        margin:15px 0;
      ">`
    : `<div style="
        padding:35px 10px;
        text-align:center;
        color:#aaa;
        background:#24252b;
        border-radius:10px;
        margin:15px 0;
      ">Anteprima non disponibile</div>`;

  $('#figure-modal-body').innerHTML = `
    <div style="
      color:#d64b57;
      font-size:12px;
      font-weight:bold;
      letter-spacing:2px;
    ">GRAND LINE FIGURES · SCHEDA</div>

    <h2 style="font-size:21px;line-height:1.35;margin:12px 0">
      ${esc(item.title || 'Figure senza titolo')}
    </h2>

    ${image}

    <div style="
      display:grid;
      grid-template-columns:1fr 1fr;
      gap:10px;
      margin:18px 0;
    ">
      ${detailField('Personaggio', character)}
      ${detailField('Produttore', producer)}
      ${detailField('Linea', line)}
      ${detailField('Uscita prevista', release)}
      ${detailField('Dimensioni', 'Non disponibili dalla fonte')}
      ${detailField('Prezzo iniziale', 'Non disponibile dalla fonte')}
      ${detailField('Tipologia', item.kind || 'Non specificata')}
      ${detailField('Stato', label(item.type))}
    </div>

    <h3 style="font-size:15px;margin-top:20px">Descrizione</h3>

    <p style="color:#ccc;line-height:1.5">
      ${esc(item.description || 'Nessuna descrizione disponibile.')}
    </p>

    <div style="color:#aaa;font-size:13px;margin:15px 0">
      Fonte: ${esc(item.source || 'Non indicata')}
    </div>

    <a href="${safeUrl(item.url)}"
       target="_blank"
       rel="noopener"
       style="
         display:block;
         text-align:center;
         padding:13px;
         background:#a51e2b;
         color:white;
         border-radius:9px;
         text-decoration:none;
         font-weight:bold;
       ">
      APRI FONTE ORIGINALE ↗
    </a>
  `;

  $('#figure-modal').style.display = 'block';
}

// CONVERTITORE YEN / EURO
function createPriceCalculator() {
  if ($('#price-calculator')) return;

  const section = document.createElement('section');
  section.id = 'price-calculator';

  section.style.cssText = `
    margin:18px 0;
    padding:16px;
    background:#191a1f;
    color:#fff;
    border:1px solid #383941;
    border-radius:12px;
  `;

  section.innerHTML = `
    <div style="
      color:#d64b57;
      font-size:11px;
      font-weight:bold;
      letter-spacing:2px;
      margin-bottom:7px;
    ">GRAND LINE FIGURES · STRUMENTI</div>

    <h2 style="font-size:19px;margin:5px 0 8px">
      Convertitore JPY → EUR
    </h2>

    <p style="font-size:12px;color:#aaa;line-height:1.5;margin:0 0 15px">
      Calcola quanto ti costa realmente una figure acquistata in Giappone.
    </p>

    <div style="display:grid;gap:12px">

      <label style="display:grid;gap:5px;font-size:13px">
        Prezzo della figure (¥)
        <input id="price-figure" type="number" min="0" step="1"
          inputmode="decimal" placeholder="Es. 15000">
      </label>

      <label style="display:grid;gap:5px;font-size:13px">
        Spedizione (¥)
        <input id="price-shipping" type="number" min="0" step="1"
          inputmode="decimal" placeholder="Es. 2500">
      </label>

      <label style="display:grid;gap:5px;font-size:13px">
        Dogana, IVA e oneri (EUR)
        <input id="price-customs" type="number" min="0" step="0.01"
          inputmode="decimal" placeholder="Inserisci l'importo in euro">
      </label>

      <div style="
        padding:12px;
        background:#24252b;
        border-radius:9px;
      ">
        <div style="font-size:12px;color:#aaa;margin-bottom:7px">
          Cambio di riferimento: 1 JPY in EUR
        </div>

        <div style="display:flex;gap:8px;align-items:center">
          <input id="fx-rate" type="number" min="0" step="0.0000001"
            inputmode="decimal" placeholder="Aggiornamento..."
            style="flex:1;min-width:0">

          <button id="fx-refresh" type="button" style="
            padding:10px;
            border:0;
            border-radius:8px;
            background:#a51e2b;
            color:white;
            font-weight:bold;
          ">AGGIORNA</button>
        </div>

        <div id="fx-status" style="
          font-size:11px;
          color:#aaa;
          margin-top:8px;
        ">Recupero del cambio...</div>
      </div>

      <div style="
        background:#24252b;
        padding:14px;
        border-radius:9px;
      ">
        <div style="font-size:12px;color:#aaa">
          Prezzo + spedizione convertiti
        </div>

        <div id="price-converted" style="
          font-size:17px;
          font-weight:bold;
          margin:4px 0 12px;
        ">—</div>

        <div style="font-size:12px;color:#aaa">
          Totale compresi dogana e oneri
        </div>

        <div id="price-total" style="
          font-size:27px;
          font-weight:bold;
          color:#e35b68;
          margin-top:5px;
        ">—</div>
      </div>

      <button id="price-reset" type="button" style="
        padding:11px;
        border:1px solid #555;
        border-radius:8px;
        background:transparent;
        color:white;
      ">AZZERA CALCOLO</button>

      <p style="
        font-size:11px;
        color:#999;
        line-height:1.5;
        margin:0;
      ">
        Il cambio è un tasso di riferimento e non include eventuali
        commissioni bancarie. Inserisci manualmente dogana, IVA e
        oneri applicati dal corriere: non sono calcolati automaticamente.
        Fonte cambio: Frankfurter.
      </p>
    </div>
  `;

  const controls = $('#character-controls');

  if (controls) {
    controls.insertAdjacentElement('afterend', section);
  } else {
    document.querySelector('main')?.appendChild(section);
  }

  const saved = getSavedPriceSettings();

  $('#price-figure').value = saved.figure || '';
  $('#price-shipping').value = saved.shipping || '';
  $('#price-customs').value = saved.customs || '';

  if (saved.rate) {
    $('#fx-rate').value = saved.rate;
    manualFx = true;
    $('#fx-status').textContent =
      'Cambio salvato in precedenza. Puoi aggiornarlo.';
  }

  ['price-figure', 'price-shipping', 'price-customs'].forEach(id => {
    $('#' + id).addEventListener('input', () => {
      savePriceSettings();
      calculatePrice();
    });
  });

  $('#fx-rate').addEventListener('input', () => {
    manualFx = true;
    savePriceSettings();

    $('#fx-status').textContent =
      'Cambio inserito manualmente.';

    calculatePrice();
  });

  $('#fx-refresh').onclick = () => {
    fetchExchangeRate();
  };

  $('#price-reset').onclick = () => {
    $('#price-figure').value = '';
    $('#price-shipping').value = '';
    $('#price-customs').value = '';

    savePriceSettings();
    calculatePrice();
  };

  calculatePrice();
}

function getSavedPriceSettings() {
  try {
    return JSON.parse(
      localStorage.getItem('glf-price-settings') || '{}'
    );
  } catch {
    return {};
  }
}

function savePriceSettings() {
  const settings = {
    figure: $('#price-figure')?.value || '',
    shipping: $('#price-shipping')?.value || '',
    customs: $('#price-customs')?.value || '',
    rate: $('#fx-rate')?.value || ''
  };

  localStorage.setItem(
    'glf-price-settings',
    JSON.stringify(settings)
  );
}

function calculatePrice() {
  if (!$('#price-total')) return;

  const figure = Math.max(0, Number($('#price-figure').value) || 0);
  const shipping = Math.max(0, Number($('#price-shipping').value) || 0);
  const customs = Math.max(0, Number($('#price-customs').value) || 0);
  const rate = Number($('#fx-rate').value);

  if (!Number.isFinite(rate) || rate <= 0) {
    $('#price-converted').textContent = 'Cambio non disponibile';
    $('#price-total').textContent = '—';
    return;
  }

  const converted = (figure + shipping) * rate;
  const total = converted + customs;

  $('#price-converted').textContent =
    converted.toLocaleString('it-IT', {
      style: 'currency',
      currency: 'EUR'
    });

  $('#price-total').textContent =
    total.toLocaleString('it-IT', {
      style: 'currency',
      currency: 'EUR'
    });
}

async function fetchExchangeRate() {
  const status = $('#fx-status');
  const button = $('#fx-refresh');

  if (!status || !button) return;

  button.disabled = true;
  button.textContent = '...';
  status.textContent = 'Aggiornamento del cambio in corso...';

  try {
    const response = await fetch(
      'https://api.frankfurter.dev/v2/rate/jpy/eur'
    );

    if (!response.ok) {
      throw new Error('Cambio non disponibile');
    }

    const data = await response.json();

    if (!data.rate || !Number.isFinite(Number(data.rate))) {
      throw new Error('Tasso non valido');
    }

    manualFx = false;
    $('#fx-rate').value = Number(data.rate).toFixed(7);

    status.textContent =
      `Cambio aggiornato: ${data.date} · Frankfurter`;

    savePriceSettings();
    calculatePrice();

  } catch (error) {
    status.textContent =
      'Impossibile aggiornare il cambio. Puoi inserirlo manualmente.';

  } finally {
    button.disabled = false;
    button.textContent = 'AGGIORNA';
  }
}

// RENDER DEL FEED
function render() {
  const q = $('#search').value.toLowerCase().trim();
  const kind = $('#kind').value;
  const region = $('#region').value;
  const manufacturer = $('#manufacturer').value;
  const characterQuery = ($('#character-search')?.value || '')
    .toLowerCase().trim();

  const arr = all.filter(x => {
    const leak = x.type === 'leak' || x.type === 'rumor';

    if (tab === 'leaks' && !leak) return false;
    if (tab === 'news' && leak) return false;
    if (tab === 'preorders' && x.type !== 'preorder') return false;
    if (tab === 'favorites' && !favorites.has(x.id)) return false;

    if (kind !== 'all' && x.kind !== kind) return false;
    if (region !== 'all' && x.region !== region) return false;

    if (
      manufacturer !== 'all' &&
      getManufacturer(x) !== manufacturer
    ) return false;

    const character = getCharacter(x);

    if (selectedCharacter && character !== selectedCharacter) {
      return false;
    }

    if (
      characterQuery &&
      !character.toLowerCase().includes(characterQuery)
    ) {
      return false;
    }

    return (
      (x.title || '') + ' ' +
      (x.description || '') + ' ' +
      (x.source || '')
    ).toLowerCase().includes(q);
  });

  // ORDINA PER DATA DI AGGIUNTA ALL'ARCHIVIO
  // Gli annunci più recentemente individuati vengono mostrati prima.
  arr.sort((a, b) => {
    const dateA = Date.parse(a.discovered_at || a.published_at || '') || 0;
    const dateB = Date.parse(b.discovered_at || b.published_at || '') || 0;
    return dateB - dateA;
  });

  $('#count').textContent = arr.length;

  $('#status').textContent =
    archiveStatus +
    ' · Produttore: ' +
    (manufacturer === 'all' ? 'Tutti' : manufacturer) +
    ' · Risultati: ' + arr.length;

  if ($('#character-count')) {
    const recognized = arr.filter(x => getCharacter(x)).length;

    $('#character-count').textContent =
      `Personaggi riconosciuti: ${recognized} · Figure mostrate: ${arr.length}`;
  }

  $('#feed').innerHTML = arr.length
    ? arr.map((x, index) => {
      const producer = getManufacturer(x);
      const character = getCharacter(x);
      const originalIndex = all.indexOf(x);

      return `
      <article class="item">

        <a class="item-image-wrap"
           href="${safeUrl(x.url)}"
           target="_blank"
           rel="noopener"
           aria-label="Apri la fonte originale">

          ${validImage(x.image_url)
            ? `<img class="item-image"
                    src="${safeUrl(x.image_url)}"
                    alt="${esc(x.title)}"
                    loading="eager"
                    onerror="this.style.display='none';this.parentElement.classList.add('image-missing')">`
            : `<span class="image-placeholder">ANTEPRIMA NON DISPONIBILE</span>`
          }

        </a>

        <div class="topline">
          <span class="tag ${x.type === 'official' ? 'official' : (['leak','rumor'].includes(x.type) ? 'leak' : '')}">
            ${label(x.type)}
          </span>

          <span class="tag producer-tag">
            ${esc(producer)}
          </span>

          <span class="tag">${esc(x.kind || 'Da classificare')}</span>
          <span class="tag">${esc(x.region || 'Globale')}</span>
        </div>

        <h3>${esc(x.title)}</h3>

        ${character
          ? `<p style="color:#d65a65;font-weight:bold;font-size:13px">
               Personaggio: ${esc(character)}
             </p>`
          : ''
        }

        <p>${esc(x.description || 'Segnalazione dalla fonte originale.')}</p>

        <div class="meta">
          <span>${esc(x.source || 'Fonte non indicata')}</span>
          <span>${x.published_at ? new Date(x.published_at).toLocaleDateString('it-IT') : ''}</span>
        </div>

        <div class="actions">
          <a href="${safeUrl(x.url)}" target="_blank" rel="noopener">
            Apri fonte originale ↗
          </a>

          <button class="fav" data-fav="${esc(x.id)}">
            ${favorites.has(x.id) ? '♥' : '♡'}
          </button>
        </div>

        <button
          class="detail-button"
          data-detail="${originalIndex}"
          style="
            width:100%;
            margin-top:12px;
            padding:12px;
            border:1px solid #a51e2b;
            border-radius:8px;
            background:#25252b;
            color:white;
            font-weight:bold;
          ">
          SCHEDA COMPLETA
        </button>

      </article>
    `}).join('')
    : '<div class="empty">Nessuna segnalazione in questa sezione.</div>';

  document.querySelectorAll('[data-fav]').forEach(b => {
    b.onclick = () => {
      const id = b.dataset.fav;

      favorites.has(id)
        ? favorites.delete(id)
        : favorites.add(id);

      localStorage.setItem(
        'glf-favs',
        JSON.stringify([...favorites])
      );

      render();
    };
  });

  document.querySelectorAll('[data-detail]').forEach(b => {
    b.onclick = () => openDetails(Number(b.dataset.detail));
  });
}

// CARICAMENTO FEED
async function load() {
  try {
    const r = await fetch('./data/feed.json?' + Date.now());

    if (!r.ok) throw Error();

    const j = await r.json();
    all = j.items || [];

    archiveStatus =
      `Archivio aggiornato: ${
        j.updated_at
          ? new Date(j.updated_at).toLocaleString('it-IT')
          : 'data non disponibile'
      } · ${all.length} segnalazioni`;

  } catch (e) {
    all = [];
    archiveStatus =
      'Archivio non ancora pubblicato: controlla le fonti RSS.';
  }

  updateCharacterArchive();
  render();
}

// NAVIGAZIONE
document.querySelectorAll('.tab').forEach(b => {
  b.onclick = () => {
    document.querySelector('.tab.active')?.classList.remove('active');

    b.classList.add('active');
    tab = b.dataset.tab;

    render();
  };
});

// FILTRI
$('#search').oninput = render;
$('#kind').onchange = render;
$('#region').onchange = render;

$('#manufacturer').addEventListener('change', render);
$('#manufacturer').addEventListener('input', render);

// AVVIO
createCharacterControls();
createDetailsModal();
createPriceCalculator();
load();
fetchExchangeRate();

// SERVICE WORKER
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js');
}

// INSTALLAZIONE PWA
let deferred;

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferred = e;
  $('#install').hidden = false;
});

$('#install').onclick = async () => {
  if (deferred) {
    deferred.prompt();
    deferred = null;
  }
};
