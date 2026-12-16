
const $ = s => document.querySelector(s);

let all = [];
let tab = 'news';
let archiveStatus = 'Caricamento archivio…';

let favorites = new Set(
  JSON.parse(localStorage.getItem('glf-favs') || '[]')
);

async function load() {
  try {
    const r = await fetch('./data/feed.json?' + Date.now());

    if (!r.ok) throw Error();

    const j = await r.json();
    all = j.items || [];

    archiveStatus =
      `Archivio aggiornato: ${j.updated_at ? new Date(j.updated_at).toLocaleString('it-IT') : 'data non disponibile'} · ${all.length} segnalazioni`;

  } catch (e) {
    all = [];
    archiveStatus = 'Archivio non ancora pubblicato: controlla le fonti RSS.';
  }

  render();
}

function getManufacturer(item) {
  const text = [
    item.title || '',
    item.description || '',
    item.source || ''
  ].join(' ').toLowerCase();

  if (/s\.?\s*h\.?\s*figuarts|figuarts|フィギュアーツ/.test(text)) {
    return 'Figuarts';
  }

  if (/banpresto|バンプレスト|バンプレくじ|バンプレ/.test(text)) {
    return 'Banpresto';
  }

  if (
    /megahouse|mega\s*house|メガハウス|portrait[\s.]*of[\s.]*pirates|p\.?\s*o\.?\s*p\.?/.test(text)
  ) {
    return 'MegaHouse';
  }

  if (
    /\bbandai\b|bandai spirits|バンダイ/.test(text)
  ) {
    return 'Bandai';
  }

  return 'Altro';
}

function render() {
  const q = $('#search').value.toLowerCase().trim();
  const kind = $('#kind').value;
  const region = $('#region').value;
  const manufacturer = $('#manufacturer').value;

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

    return (
      (x.title || '') + ' ' +
      (x.description || '') + ' ' +
      (x.source || '')
    ).toLowerCase().includes(q);
  });

  $('#count').textContent = arr.length;

  $('#status').textContent =
    archiveStatus +
    ' · Produttore: ' +
    (manufacturer === 'all' ? 'Tutti' : manufacturer) +
    ' · Risultati: ' + arr.length;

  $('#feed').innerHTML = arr.length
    ? arr.map((x, index) => {
      const producer = getManufacturer(x);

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
                    loading="${index < 6 ? 'eager' : 'lazy'}"
                    decoding="async"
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
}

function validImage(url) {
  try {
    const u = new URL(url);
    return ['http:', 'https:'].includes(u.protocol);
  } catch {
    return false;
  }
}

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

document.querySelectorAll('.tab').forEach(b => {
  b.onclick = () => {
    document.querySelector('.tab.active').classList.remove('active');

    b.classList.add('active');
    tab = b.dataset.tab;

    render();
  };
});

$('#search').oninput = render;
$('#kind').onchange = render;
$('#region').onchange = render;

$('#manufacturer').addEventListener('change', render);
$('#manufacturer').addEventListener('input', render);

load();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js');
}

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
